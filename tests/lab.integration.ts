import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { startRedisBridge } from './helpers/redisBridge';
import { websiteHttp } from '../lib/security/safeFetch';
import { budgetSignal } from '../lib/runtime/budget';
import { defaults } from '../lib/lab';
import { GET, POST } from '../app/api/lab/route';
import { POST as recall } from '../app/api/lab/recall/route';
import { key, db, token, createSession, deleteAccount, usage } from '../lib/saas/store';
import { DEFAULT_FEATURES, type Account } from '../lib/saas/types';
import { SESSION_COOKIE } from '../lib/saas/auth';
import { digest } from '../lib/security/request';
import { getOpenAI } from '../lib/openaiClient';
import { labLead, labApproval, referralTicket, attributeReferral } from '../lib/saas/lab';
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
test('compare full HTML on three sites, issue tasks, refund incomplete extractions and check ad conditions', async (t) => {
  const urls = ['https://one.example/', 'https://two.example/', 'https://three.example/'];
  t.mock.method(websiteHttp, 'fetch', async (input: string | URL) => {
    const u = new URL(input);
    const html =
      '<html lang="ko"><head><title>온결 수분 크림</title><meta name="description" content="온결 공식 스토어"></head><body><main><h1>수분 크림</h1><p>처음 구매하는 분을 위한 온결 브랜드 쇼핑몰입니다.</p><p>5만 원 이상 무료배송</p><p>첫 구매 회원에게 적립금을 지급합니다.</p>' +
      (u.hostname === 'one.example' ? '' : '<h2>주문 방법</h2><a href="/cart">구매하기</a>') +
      '</main></body></html>';
    const robots = u.pathname === '/robots.txt';
    const res = new Response(
      robots ? 'User-agent: *\nAllow: /' : u.hostname === 'empty.example' ? '<title>empty</title>' : html,
      { headers: { 'content-type': robots ? 'text/plain' : 'text/html; charset=utf-8' } }
    );
    Object.defineProperty(res, 'url', { value: u.href });
    return res;
  });
  const call = await POST(req({ action: 'compare', urls }, customer));
  assert.equal(call.status, 200);
  const data = await call.json();
  assert.equal(data.sites.length, 3);
  assert.ok(data.tasks.length);
  assert.ok(data.sites[0].total < data.sites[1].total);
  assert.equal(Number((await usage(account.id, account)).competitor), 1);
  const bad = await POST(req({ action: 'compare', urls: [urls[0], 'https://empty.example'] }, customer));
  assert.equal(bad.status, 422);
  assert.match((await bad.json()).message, /^경쟁사 A의 공개 본문/);
  assert.equal(Number((await usage(account.id, account)).competitor), 1);
  const ad = await POST(
    req({ action: 'match', url: urls[0], claims: ['무료배송', '수분 크림', '당일 발송'] }, customer)
  );
  assert.equal(ad.status, 200);
  const m = await ad.json();
  assert.deepEqual(
    m.rows.map((r: { status: string }) => r.status),
    ['review', 'found', 'missing']
  );
  assert.equal(m.score, 33);
  assert.ok(m.proposals.length >= 3);
});
test('compare names only unfinished sites, refunds a timeout and accepts a slow subsequent comparison', async (t) => {
  const urls = ['https://home.example/', 'https://first.example/', 'https://slow.example/?private=1'];
  const used = async () => Number((await usage(account.id, account)).competitor ?? 0);
  const before = await used();
  const stages = [0, 1].map(() => ({
    started: Promise.withResolvers<AbortSignal>(),
    release: Promise.withResolvers<void>(),
  }));
  let attempts = 0;
  t.mock.method(websiteHttp, 'fetch', async (input: string | URL) => {
    const url = new URL(input);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /');
    if (url.hostname === 'slow.example') {
      const stage = stages[attempts++];
      const signal = budgetSignal()!;
      stage.started.resolve(signal);
      signal.addEventListener('abort', () => stage.release.reject(signal.reason), { once: true });
      await stage.release.promise;
    }
    return new Response(
      '<html><head><title>침구</title></head><body><main>소재와 크기별로 이불을 고르세요. 색상, 구성품, 세탁 방법과 배송 일정은 상품 상세에서 확인할 수 있습니다.</main></body></html>',
      { headers: { 'content-type': 'text/html; charset=utf-8' } }
    );
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const submit = () => POST(req({ action: 'compare', urls }, customer));
  const first = submit();
  const stalled = await stages[0].started.promise;
  // Let the other two pages finish parsing before moving the deadline.
  await new Promise<void>((resolve) => setImmediate(resolve));
  t.mock.timers.tick(32_001);
  assert.equal(stalled.aborted, true);
  const failure = await first;
  assert.equal(failure.status, 504);
  const { message } = await failure.json();
  assert.match(message, /^경쟁사 B의 응답 시간이 초과/);
  assert.doesNotMatch(message, /우리 사이트|경쟁사 A|slow\.example|private/);
  assert.equal(await used(), before);

  const retry = submit();
  const delayed = await stages[1].started.promise;
  t.mock.timers.tick(23_000);
  assert.equal(delayed.aborted, false);
  stages[1].release.resolve();
  const result = await retry;
  assert.equal(result.status, 200);
  assert.equal((await result.json()).sites.length, 3);
  assert.equal(await used(), before + 1);
  assert.equal(attempts, 2);
});
test('image transcription requires consent and uses a metered, isolated provider response', async (t) => {
  const oldKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'local-lab-test';
  try {
    const bytes = await sharp({ create: { width: 400, height: 210, channels: 3, background: '#ffffff' } })
      .jpeg()
      .toBuffer();
    const body = {
      action: 'read',
      image: 'data:image/jpeg;base64,' + bytes.toString('base64'),
      consent: true,
    };
    const provider = t.mock.method(getOpenAI().chat.completions, 'create', async () => ({
      choices: [{ message: { content: '첫 구매 30% 할인\n회원 전용' } }],
      usage: { prompt_tokens: 100, completion_tokens: 7 },
    }));
    assert.equal((await POST(req({ ...body, consent: false }, customer))).status, 400);
    assert.equal(provider.mock.callCount(), 0);
    const result = await POST(req(body, customer));
    assert.equal(result.status, 200);
    assert.deepEqual((await result.json()).lines, ['첫 구매 30% 할인', '회원 전용']);
    assert.equal(provider.mock.callCount(), 1);
    const stats = await (await GET(req(undefined, owner))).json();
    assert.equal(stats.days[0].counts['ocr:in'], 100);
    assert.equal(stats.days[0].counts['ocr:out'], 7);
    const check=async (purpose:string,content:string)=>{
      provider.mock.mockImplementation(async()=>({choices:[{message:{content}}],usage:{prompt_tokens:100,completion_tokens:7}}));
      return POST(req({...body,purpose},owner));
    };
    assert.equal((await POST(req({...body,purpose:'headline',consent:false},owner))).status,400);
    assert.equal((await POST(req({...body,purpose:'product'},limited))).status,403);
    assert.equal((await check('headline','제목 1\n제목 2')).status,422);
    assert.equal((await check('headline','NONE')).status,422);
    assert.deepEqual((await (await check('headline','상담 신청')).json()).lines,['상담 신청']);
    const all=['토너 200 ml',...Array(9).fill('12,000원'),'9,500원'];
    assert.deepEqual((await (await check('product',all.join('\n'))).json()).lines,all);
    assert.equal((await check('product','가'.repeat(161))).status,422);
  } finally {
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
  }
});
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
  assert.equal(
    (await POST(req({ action: 'compare', urls: ['acme.com', 'other.com'] }, customer))).status,
    403
  );
  assert.equal(
    (await POST(req({ action: 'compare', urls: ['acme.com', 'www.acme.com'] }, customer))).status,
    400
  );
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
  const preview = { ...result, action: 'preview' };
  assert.equal((await recall(req({ ...preview, owner: token() }))).status, 410);
  const { images } = await (await recall(req(preview))).json();
  assert.equal(images.length, 1);
  assert.equal((await (await recall(req(result))).json()).started, 0);
  const start = await recall(req({ ...entry, action: 'start' }));
  assert.deepEqual(await start.json(), { image: images[0] });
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
  assert.equal((await recall(req(preview))).status, 410);
});
test('two creatives are assigned once per visitor, scored in separate groups, and deleted together', async () => {
  const image = async (background: string) =>
    'data:image/jpeg;base64,' +
    (
      await sharp({ create: { width: 320, height: 460, channels: 3, background } })
        .jpeg()
        .toBuffer()
    ).toString('base64');
  const first = await image('#032553'),
    second = await image('#22ac89');
  const create = {
    action: 'create',
    keys: ['온결', '크림', '할인', '구매'],
    image: first,
    after: second,
    consent: true,
  };
  assert.equal((await recall(req({ ...create, after: first }))).status, 400);
  const created = await recall(req(create));
  assert.equal(created.status, 200);
  const { id, owner: manage, paired } = await created.json();
  assert.equal(paired, true);
  const storage = key('recall:v1:' + digest(id)),
    seen = [];
  for (const who of ['c', 'd']) {
    const visitor = who.repeat(32),
      entry = { action: 'start', visitor, id };
    const start = await (await recall(req(entry))).json();
    seen.push(start.image);
    assert.deepEqual(Object.keys(start), ['image']);
    assert.deepEqual(await (await recall(req(entry))).json(), start);
    await db().hset(storage, { ['v:' + digest(id + visitor)]: String(Date.now() - 5300) });
    const body = {
      ...entry,
      action: 'answer',
      cohort: 2,
      answers: [who === 'c' ? '온결' : '테스트', '크림', '', '구매'],
    };
    assert.equal((await recall(req(body))).status, 200);
    assert.equal((await recall(req(body))).status, 409);
  }
  assert.notEqual(seen[0], seen[1]);
  const preview = { action: 'preview', id, owner: manage };
  assert.equal((await recall(req({ ...preview, owner: token() }))).status, 410);
  const { images } = await (await recall(req(preview))).json();
  assert.deepEqual([...images].sort(), [...seen].sort());
  const stats = await (await recall(req({ action: 'results', id, owner: manage }))).json();
  assert.equal(stats.started, 2);
  assert.equal(stats.groups[2].n, 2);
  assert.equal(stats.versions[0][2].n, 1);
  assert.equal(stats.versions[1][2].n, 1);
  assert.equal(stats.versions[0][2].hits[0] + stats.versions[1][2].hits[0], 1);
  assert.ok(!JSON.stringify(stats).includes('image/jpeg'));
  assert.equal((await recall(req({ action: 'delete', id, owner: manage }))).status, 200);
  assert.equal(await db().exists(storage), 0);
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
  const { badgeById } = await import('../lib/saas/labBadge');
  const { GET: svg } = await import('../app/api/lab/badge/[id]/route');
  const [r] = await rows(customer);
  const make = { action: 'issue', group: r.group, at: r.at, consent: true };
  assert.equal((await POST(req(make, owner))).status, 410);
  assert.equal((await POST(req({ ...make, consent: false }, customer))).status, 400);
  assert.equal((await POST(req({ ...make, host: 'forged.example' }, customer))).status, 400);
  const first = await POST(req(make, customer));
  assert.equal(first.status, 200);
  const b = (await first.json()).badges[0];
  assert.equal(b.host, 'example.com');
  assert.equal((await badgeById(b.id))?.at, r.at);
  const context = { params: Promise.resolve({ id: b.id }) };
  assert.match(await (await svg(req(), context)).text(), /image|진단 기록/);
  assert.equal((await (await POST(req(make, customer))).json()).badges.length, 1);
  assert.equal((await POST(req({ action: 'revoke', id: b.id }, owner))).status, 404);
  assert.equal((await POST(req({ action: 'revoke', id: b.id }, customer))).status, 200);
  assert.equal(await badgeById(b.id), null);
  assert.match(await (await svg(req(), context)).text(), /공개 종료/);
  const next = (await (await POST(req(make, customer))).json()).badges[0];
  await deleteAccount(account.id, 1, 'test');
  assert.equal(await badgeById(next.id), null);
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
  assert.equal(data.days[0].counts['match:leadPaid'], 1);
  assert.ok(!JSON.stringify(data).includes(id));
});

test('shared test referrals need a server ticket and count only once per event', async () => {
  const value = await referralTicket();
  assert.ok(value);
  const h = new Headers({ 'x-recall-path': value });
  await attributeReferral(new Headers({ 'x-recall-path': token() }), 'scan');
  await Promise.all([
    attributeReferral(h, 'scan'),
    attributeReferral(h, 'newTest'),
    attributeReferral(h, 'scan'),
  ]);
  const stats = await (await GET(req(undefined, owner))).json();
  assert.equal(stats.days[0].counts['recall:scan'], 1);
  assert.equal(stats.days[0].counts['recall:newTest'], 1);
  assert.ok(!JSON.stringify(stats).includes(value));
});
