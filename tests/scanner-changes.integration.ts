import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { startRedisBridge } from './helpers/redisBridge';
import { db, key } from '../lib/saas/store';
import { SESSION_COOKIE } from '../lib/saas/auth';
import { digest } from '../lib/security/request';
import { reportKey } from '../lib/reportRetentionStore';
import { getPublicSharedReport, getSharedReport, saveSharedReport } from '../lib/shareStore';
import { POST } from '../app/api/report-changes/route';
import { compareSnapshot, pageIdentity, type PreviousSnapshot } from '../lib/reportChanges';
import { serviceReviewReport } from './fixtures/service-review-report';
import type { Account, Principal } from '../lib/saas/types';

let bridge:Awaited<ReturnType<typeof startRedisBridge>>;
const day=86400000, example=serviceReviewReport();
const now=Date.now();
const old={...example, diagnosisMethod:'same',pageEvidence:{...example.pageEvidence!,title:'이전 제목',capturedAt:new Date(now-day).toISOString()}};
const current={...old,pageEvidence:{...old.pageEvidence,title:'지금 제목',capturedAt:new Date(now).toISOString()}};
const page=pageIdentity(current)!;
const owner:Account={id:'00000000-0000-4000-8000-000000000001',role:'customer',name:'test',email:'test@example.org',
  company:'test',version:1,features:{reports:true,competitor:false,deepdive:false},monthlyLimit:20,plan:'monthly',
  status:'approved',passwordHash:'test',createdAt:now,expiresAt:now+day};
const principal:Principal={kind:'account',account:owner};
const origin='https://scanner.example';
const session='x'.repeat(43);

function submit(body:object, token=session, from=origin) {
  return POST(new NextRequest(origin+'/api/report-changes',{method:'POST',headers:{
    'content-type':'application/json',origin:from,cookie:SESSION_COOKIE+'='+token,
    'x-vercel-forwarded-for':'203.0.113.10',
  },body:JSON.stringify(body)}));
}
async function signIn(account:Account) {
  await db().set(key('session:'+digest(session)),{userId:account.id,version:account.version});
  await db().set(key('account:'+account.id),account);
  if (account.role==='admin') await db().set(key('admin-initialized'),account.id);
}

before(async()=>{
  bridge=await startRedisBridge();
  process.env.UPSTASH_REDIS_REST_URL=bridge.url;
  process.env.UPSTASH_REDIS_REST_TOKEN='local-test-token';
  process.env.VERCEL_ENV='preview';process.env.VERCEL='1';
  delete process.env.ALLOWED_IPS;delete process.env.LOGIN_FREE_IP_HASHES;
});
after(async()=>bridge?.close());
beforeEach(async()=>{await bridge.command(['FLUSHDB']);await signIn(owner);});

test('anonymous, cross-site, disabled, one-off and suspended sessions cannot read or store comparison data',async()=>{
  const body={action:'list',page};
  assert.equal((await submit(body,'')).status,401);
  assert.equal((await submit(body,session,'https://elsewhere.example')).status,403);
  for(const plan of ['single','single-pdf'] as const){
    await signIn({...owner,plan});
    assert.equal((await submit(body)).status,403);
    assert.equal((await submit({action:'save',report:old})).status,403);
  }
  await signIn({...owner,features:{...owner.features,reports:false}});
  assert.equal((await submit(body)).status,403);
  await signIn({...owner,status:'suspended'});
  assert.equal((await submit(body)).status,401);
});
test('saving for comparison issues no public link, no extra scan and no history in exported data',async()=>{
  const answer=await submit({action:'save',report:old});
  assert.equal(answer.status,200);
  assert.match(answer.headers.get('cache-control')!,/no-store/);
  const receipt=await answer.json();
  assert.deepEqual(Object.keys(receipt),['expiresAt']);
  assert.ok(receipt.expiresAt<=Date.now()+7*day);
  const {choices}=await (await submit({action:'list',page})).json();
  assert.equal(choices.length,1);
  const [{id}]=choices;
  assert.deepEqual(Object.keys(choices[0]).sort(),['capturedAt','expiresAt','id']);
  assert.equal(await getPublicSharedReport(id),null);
  const kept=await getSharedReport(id,principal);
  assert.equal(kept?.pageEvidence?.title,'이전 제목');
  const response=await submit({action:'compare',page,id});
  assert.equal(response.status,200);
  const snapshot:PreviousSnapshot=await response.json();
  assert.deepEqual(snapshot.fields['검색 제목'],'이전 제목');
  assert.equal(Object.hasOwn(snapshot,'report'),false);
  assert.ok(snapshot.baseline.checks.every(item=>item.evidence===''));
  const changed=compareSnapshot(current,snapshot);
  assert.equal(changed?.fields.find(f=>f.label==='검색 제목')?.state,'문구 변경');
  const shared=await saveSharedReport(current,principal);
  assert.ok(shared);
  assert.equal(JSON.stringify(await getPublicSharedReport(shared)).includes('이전 제목'),false);
  assert.equal((await submit({action:'save',report:kept})).status,409);
  const usageKeys=await bridge.command(['KEYS',key('usage:*')]);
  assert.deepEqual(usageKeys,[]);
});
test('same read rules for a guessed public ID, different account, admin and the network archive',async()=>{
  const id=await saveSharedReport(old,principal);
  assert.ok(id);
  const internalId=await saveSharedReport(old,{kind:'internal'});
  assert.ok(internalId);
  assert.equal((await submit({action:'compare',page,id:internalId})).status,410);
  for(const role of ['customer','admin'] as const){
    await signIn({...owner,id:'00000000-0000-4000-8000-000000000002',role});
    assert.deepEqual(await (await submit({action:'list',page})).json(),{choices:[]});
    const denied=await submit({action:'compare',page,id});
    assert.equal(denied.status,410);
    assert.equal((await denied.text()).includes('이전 제목'),false);
  }
});
test('ignore later, duplicated or expired scans and changes in path, parameters and redirect target',async()=>{
  for(let i=0;i<2;i++) assert.ok(await saveSharedReport(old,principal,'private'));
  assert.ok(await saveSharedReport(current,principal));
  const {choices}=await (await submit({action:'list',page})).json();
  assert.equal(choices.length,1);
  const [{id}]=choices;
  for(const different of [{...page,url:page.url+'?item=2'},{...page,url:page.url+'offers'},{...page,finalUrl:page.finalUrl+'m/'},pageIdentity(old)]) {
    assert.deepEqual(await (await submit({action:'list',page:different})).json(),{choices:[]});
    assert.equal((await submit({action:'compare',page:different,id})).status,410);
  }
  await db().pexpire(reportKey(id),1);
  await new Promise(resolve=>setTimeout(resolve,25));
  assert.equal((await submit({action:'compare',page,id})).status,410);
  assert.equal((await submit({action:'compare',page,id:'/?'})).status,400);
});
