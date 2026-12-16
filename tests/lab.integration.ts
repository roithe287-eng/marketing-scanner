import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { startRedisBridge } from './helpers/redisBridge';
import { defaults } from '../lib/lab';
import { GET, POST } from '../app/api/lab/route';
import { POST as recall } from '../app/api/lab/recall/route';
import { key, db, token, createSession, deleteAccount } from '../lib/saas/store';
import { DEFAULT_FEATURES, type Account } from '../lib/saas/types';
import { SESSION_COOKIE } from '../lib/saas/auth';
import { digest } from '../lib/security/request';
import { labLead, labApproval } from '../lib/saas/lab';
import { captureReading } from '../lib/saas/labHistory';
import { history } from '../app/lab/examples';

let bridge: Awaited<ReturnType<typeof startRedisBridge>>, owner: string, customer: string, limited: string;
const account: Account = {
  id: randomUUID(),
  role: 'customer',
  email: 'lab@example.com',
  company: '',
  name: 'example',
  status: 'approved',
  expiresAt: Date.now() + 86400000,
  monthlyLimit: 15,
  features: DEFAULT_FEATURES,
  passwordHash: 'test-only',
  version: 1,
  createdAt: Date.now(),
};
const req = (body?: object, session = '', origin = 'https://scanner.example') =>
  new NextRequest('https://scanner.example/api/lab?admin=1', {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      origin,
      'x-vercel-forwarded-for': '203.0.113.45',
      cookie: SESSION_COOKIE + '=' + session,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
before(async () => {
  bridge = await startRedisBridge();
  process.env.UPSTASH_REDIS_REST_URL = bridge.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = 'local-test-token';
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'preview';
  process.env.ALLOWED_IPS = '';
  process.env.LOGIN_FREE_IP_HASHES = '';
  const admin: Account = { ...account, id: randomUUID(), role: 'admin' },
    one: Account = { ...account, id: randomUUID(), plan: 'single' };
  await db().set(key('admin-initialized'), admin.id);
  for (const a of [account, admin, one]) await db().set(key('account:' + a.id), a);
  owner = await createSession(admin);
  customer = await createSession(account);
  limited = await createSession(one);
});
after(async () => bridge?.close());
test('real tools require the correct grant, admin is closed, daily cap changes have a version guard', async () => {
  const query = { action: 'history', tool: 'bench' };
  assert.equal((await POST(req(query))).status, 401);
  assert.equal((await POST(req(query, limited))).status, 403);
  assert.equal((await POST(req(query, customer, 'https://other.example'))).status, 403);
  assert.equal((await GET(req(undefined, customer))).status, 403);
  assert.equal((await GET(req(undefined, owner))).status, 200);
  const change = { action: 'settings', before: defaults, settings: { ...defaults, compare: 0 } };
  assert.equal((await POST(req(change, customer))).status, 403);
  assert.equal((await POST(req(change, owner))).status, 200);
  assert.equal((await POST(req(change, owner))).status, 409);
  assert.equal((await POST(req({ action: 'compare', urls: ['acme.com', 'other.com'] }, customer))).status, 403);
  assert.equal((await POST(req({ action: 'compare', urls: ['acme.com', 'www.acme.com'] }, customer))).status, 400);
});
test('5 second test starts, prevents duplicate votes, counts cohorts, hides answers, expires and supports removal', async () => {
  const jpeg = await sharp({ create: { width: 420, height: 610, channels: 3, background: '#1745d1' } })
    .jpeg()
    .toBuffer();
  const keys = ['온결', '크림,보습', '30%', '구매'];
  const payload = {
    action: 'create',
    keys,
    consent: true,
    image: 'data:image/jpeg;base64,' + jpeg.toString('base64'),
  };
  assert.equal((await recall(req({ ...payload, consent: false }))).status, 400);
  assert.equal((await recall(req({ ...payload, image: 'incorrect' }))).status, 400);
  const created = await recall(req(payload));
  assert.equal(created.status, 200);
  const { id, owner: manage } = await created.json(),
    visitor = 'a'.repeat(32);
  const entry = { id, visitor },
    result = { action: 'results', id, owner: manage },
    storage = key('recall:v1:' + digest(id));
  assert.ok((await db().ttl(storage)) <= 604800);
  assert.ok((await db().ttl(storage)) > 604700);
  assert.equal((await recall(req({ ...result, owner: token() }))).status, 410);
  const start = await recall(req({ ...entry, action: 'start' }));
  assert.deepEqual(Object.keys(await start.json()), ['image']);
  await recall(req({ ...entry, action: 'start' }));
  const answer = { ...entry, action: 'answer', cohort: 2, answers: ['온결', '보습 크림', 'SECRET', ''] };
  assert.equal((await recall(req(answer))).status, 409);
  await db().hset(storage, { ['v:' + digest(id + visitor)]: String(Date.now() - 5400) });
  const res = await Promise.all([recall(req(answer)), recall(req(answer))]);
  assert.deepEqual(res.map((a) => a.status).sort(), [200, 409]);
  const stats = await (await recall(req(result))).json();
  assert.equal(stats.started, 1);
  assert.equal(stats.groups[0].n, 1);
  assert.deepEqual(stats.groups[2].hits, [1, 1, 0, 0]);
  assert.equal(stats.groups[1].n, 0);
  assert.ok(!JSON.stringify(await db().hgetall(storage)).includes('SECRET'));
  assert.equal((await recall(req({ ...result, action: 'delete' }))).status, 200);
  assert.equal((await recall(req(result))).status, 410);
});
test('customer scores stay isolated and disappear on account deletion', async () => {
  const url = 'https://example.com/';
  const report = {
    url,
    diagnosisMethod: 'v1',
    diagnosis: history[0].scores,
    overallScore: 64,
    industryBenchmark: history[0].bench,
    pageEvidence: { requestedUrl: url, finalUrl: url, capturedAt: new Date().toISOString() },
  } as Parameters<typeof captureReading>[1];
  await captureReading({ kind: 'account', account }, report);
  const rows = async (session: string, tool = 'health') =>
    (await (await POST(req({ action: 'history', tool }, session))).json()).rows;
  assert.equal((await rows(owner)).length, 0);
  assert.equal((await rows(customer)).length, 1);
  assert.ok(!(await rows(customer))[0].bench);
  assert.equal((await rows(customer, 'bench'))[0].bench.sampleSize, 124);
  await deleteAccount(account.id, 1, 'test');
  assert.equal((await POST(req({ action: 'history', tool: 'health' }, customer))).status, 401);
  assert.equal(await db().exists(key('lab:v1:last:' + digest(account.id))), 0);
});
test('paid approvals deduplicate and admin shows aggregate counts only', async () => {
  const id = randomUUID();
  await labLead(id, new Headers({ 'x-scanner-tool': 'match' }));
  await labApproval(id, true);
  await labApproval(id, true);
  const data = await (await GET(req(undefined, owner))).json();
  assert.equal(data.days[0].counts['match:lead'], 1);
  assert.equal(data.days[0].counts['match:paid'], 1);
  assert.ok(!JSON.stringify(data).includes(id));
});
