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

test('private status history is owner-only, bounded by the original expiry and excluded from public data',async()=>{
  const saved=await (await submit({action:'save',report:old,receipt:true})).json();
  const id=saved.id;
  assert.ok(id);
  const req={action:'journal',id};
  assert.deepEqual(await (await submit(req)).json(),{events:[]});
  for(const entry of [{gate:6,state:3},{gate:0,state:4},{gate:0,state:0,note:'never stored'}]){
    assert.equal((await submit({...req,entry})).status,400);
  }
  for(const state of [1,2,3,0]){
    const result=await submit({...req,entry:{gate:0,state}});
    assert.equal(result.status,200);
    const data=await result.json();
    assert.equal(data.events[0].state,state);
    assert.deepEqual(Object.keys(data.events[0]).sort(),['at','gate','state']);
  }
  const events=(await (await submit({action:'compare',page,id})).json()).events;
  assert.deepEqual(events.map((e:{state:number})=>e.state),[0,3,2,1]);
  assert.equal(await getPublicSharedReport(id),null);
  assert.ok(!JSON.stringify(await getSharedReport(id,principal)).includes('"events"'));
  const until=await db().pttl(key('journal:'+id));
  assert.ok(until>0&&until<=saved.expiresAt-Date.now()+300);
  await signIn({...owner,id:'00000000-0000-4000-8000-000000000002'});
  assert.equal((await submit(req)).status,410);
  await signIn(owner);
  await db().del(reportKey(id));
  assert.equal((await submit({...req,entry:{gate:2,state:2}})).status,410);
});

test('pin suggestions require login, explicit consent and a valid image, and never return a screenshot',async t=>{
 const pins=(await import('../app/api/report-pins/route')).POST;
 const {getOpenAI}=await import('../lib/openaiClient');
 const sharp=(await import('sharp')).default;
 const data=await sharp({create:{width:220,height:230,channels:3,background:'#eaf1fa'}}).jpeg().toBuffer();
 const image='data:image/jpeg;base64,'+data.toString('base64');
 const call=(body:object,token=session,from=origin)=>pins(new NextRequest(origin+'/api/report-pins',{method:'POST',
  headers:{origin:from,cookie:SESSION_COOKIE+'='+token,'content-type':'application/json'},body:JSON.stringify(body)}));
 const good={image,consent:true};
 assert.equal((await call(good,'')).status,401);
 assert.equal((await call(good,session,'https://other.example')).status,403);
 assert.equal((await call({image,consent:false})).status,400);
 assert.equal((await call({...good,image:'data:image/jpeg;base64,AAAA'})).status,400);
 const key=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY='test-pins';
 t.after(()=>{if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;});
 const model=t.mock.method(getOpenAI().chat.completions,'create',async(params:any)=>{
   assert.equal(params.store,false);
   assert.equal(params.response_format.json_schema.strict,true);
   return {choices:[{finish_reason:'stop',message:{content:JSON.stringify({points:[
    {target:'hero',x:40,y:23,certain:true},{target:'media',x:-3,y:20,certain:true},{target:'cta',x:33,y:50,certain:false}
   ]})}}]};
 });
 const response=await call(good);
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{points:{hero:{x:40,y:23}}});
 assert.match(response.headers.get('cache-control')!,/no-store/);
 assert.equal(model.mock.callCount(),1);
});
