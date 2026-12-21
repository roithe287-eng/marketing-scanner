import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { POST } from '../app/api/lab/route';
import { POST as recall } from '../app/api/lab/recall/route';
import { POST as lead } from '../app/api/lead/route';
import { history } from '../app/lab/examples';
import { digest } from '../lib/security/request';
import { SESSION_COOKIE } from '../lib/saas/auth';
import { activityDay } from '../lib/saas/activity';
import { referralTicket } from '../lib/saas/lab';
import { captureReading } from '../lib/saas/labHistory';
import { createSession, db, key, listInquiries, usage } from '../lib/saas/store';
import { DEFAULT_FEATURES, type Account } from '../lib/saas/types';
import { startRedisBridge } from './helpers/redisBridge';

const review: Account = {
  id: randomUUID(), role: 'customer', email: 'review@example.org', name: 'QA', company: '',
  status: 'approved', plan: 'monthly', internalReview: true, paid: false, monthlyLimit: 6,
  expiresAt: Date.now() + 86400000, createdAt: Date.now(), version: 1,
  passwordHash: 'test-only', features: DEFAULT_FEATURES,
};
const customer = { ...review, id: randomUUID(), email: 'customer@example.org', internalReview: false, paid: true };
let bridge: Awaited<ReturnType<typeof startRedisBridge>>, qa: string, real: string;
before(async () => {
  bridge = await startRedisBridge();
  process.env.UPSTASH_REDIS_REST_URL = bridge.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = 'local-test-token';
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'preview';
  process.env.LOGIN_FREE_IP_HASHES = '';
  for (const account of [review, customer]) await db().set(key('account:' + account.id), account);
  qa = await createSession(review);
  real = await createSession(customer);
});
after(async () => bridge?.close());
const request = (body: object, session = '', ticket = '') =>
  new NextRequest('https://scanner.example/api/lab', {
    method: 'POST',
    headers: {
      origin: 'https://scanner.example', 'content-type': 'application/json',
      cookie: SESSION_COOKIE + '=' + session, 'x-recall-path': ticket,
    },
    body: JSON.stringify(body),
  });
const counts = async () => (await db().hgetall(key('lab:v1:day:' + activityDay()))) || {};

test('review history, views and badges stay private while paid usage remains measurable', async () => {
  const ticket = await referralTicket();
  assert.ok(ticket);
  const site = 'https://review.example/';
  const report = {
    url: site, diagnosisMethod: 'live', diagnosis: history[0].scores,
    overallScore: 63, industryBenchmark: history[0].bench,
    pageEvidence: { requestedUrl: site, finalUrl: site, capturedAt: new Date().toISOString() },
  } as Parameters<typeof captureReading>[1];
  const historyRequest = (session: string, tool = 'health') => POST(request({ action: 'history', tool }, session));
  const before = await usage(review.id, review);
  await captureReading({ kind: 'account', account: review }, report);
  const { rows } = await (await historyRequest(qa)).json();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].total, 63);
  assert.deepEqual(rows[0].scores, report.diagnosis);
  assert.equal((await (await historyRequest(qa, 'bench')).json()).rows[0].bench.sampleSize, 124);
  assert.deepEqual((await (await historyRequest(real)).json()).rows, []);
  assert.equal((await historyRequest('')).status, 401);
  const issue = { action: 'issue', group: rows[0].group, at: rows[0].at, consent: true };
  const { badges } = await (await POST(request(issue, qa))).json();
  assert.equal((await POST(request({ action: 'revoke', id: badges[0].id }, qa))).status, 200);
  const view = { action: 'view', tool: 'health', fromShare: true };
  assert.equal((await POST(request(view, qa, ticket))).status, 200);
  assert.equal((await POST(request({ action: 'growth', event: 'card' }, qa))).status, 200);
  assert.equal(await db().exists(key('lab:v1:last:' + digest(review.id))), 0);
  assert.deepEqual(await usage(review.id, review), before);
  assert.deepEqual(await counts(), {});
  await captureReading({ kind: 'account', account: customer }, report);
  assert.equal((await historyRequest(real)).status, 200);
  assert.equal((await POST(request(view, real, ticket))).status, 200);
  assert.deepEqual(await counts(), { diagnosis: 1, 'health:run': 1, 'health:view': 1, 'recall:referred': 1 });
});

test('anonymous replies on a review link inform the owner without public counts or referral tickets', async () => {
  const before = await counts();
  const jpeg = await sharp({ create: { width: 300, height: 320, channels: 3, background: '#fff' } }).jpeg().toBuffer();
  const keys = ['브랜드', '상품', '할인', '구매'];
  const create = { action: 'create', keys, consent: true, image: 'data:image/jpeg;base64,' + jpeg.toString('base64') };
  const created = await recall(request(create, qa, await referralTicket()));
  assert.equal(created.status, 200);
  const { id, owner } = await created.json();
  const visitor = 'e'.repeat(32);
  const entry = { id, visitor };
  assert.equal((await recall(request({ action: 'start', ...entry }))).status, 200);
  await db().hset(key('recall:v1:' + digest(id)), { ['v:' + digest(id + visitor)]: Date.now() - 5400 });
  const answer = await recall(request({ ...entry, action: 'answer', answers: keys, cohort: 1 }));
  assert.deepEqual(await answer.json(), { ok: true });
  const stats = await (await recall(request({ action: 'results', id, owner }))).json();
  assert.equal(stats.started, 1);
  assert.equal(stats.groups[0].n, 1);
  assert.deepEqual(stats.groups[0].hits, [1, 1, 1, 1]);
  assert.equal(await db().exists(key('rate:recall-total:' + activityDay())), 0);
  assert.deepEqual(await counts(), before);
});

test('a review inquiry is received without counting a new lab lead', async () => {
  const before = await counts();
  const req = request({ name: 'QA', email: review.email, contact: 'test', consent: true }, qa);
  req.headers.set('x-scanner-tool', 'match');
  assert.equal((await lead(req)).status, 200);
  const [record] = await listInquiries();
  assert.equal(record.email, review.email);
  assert.equal(await db().exists(key('lab:v1:lead:' + digest(record.id))), 0);
  assert.deepEqual(await counts(), before);
});
