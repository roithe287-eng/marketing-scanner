import assert from 'node:assert/strict';
import {test,before,after} from 'node:test';
import {randomBytes} from 'node:crypto';
import {NextRequest} from 'next/server';
import {startRedisBridge} from './helpers/redisBridge';
import {POST as track} from '../app/api/sample-funnel/route';
import {POST as click} from '../app/api/sample-click/route';
import {POST as lead} from '../app/api/lead/route';
import {db,key,listInquiries} from '../lib/saas/store';
import {digest} from '../lib/security/request';
import {recordFunnel,funnelSnapshot} from '../lib/saas/sampleFunnel';
import {activityDay} from '../lib/saas/activity';

let bridge:Awaited<ReturnType<typeof startRedisBridge>>;
const random=()=>randomBytes(16).toString('hex');
const req=(body:unknown,extra:Record<string,string>={})=>new NextRequest('https://scanner.example/api/test',{
  method:'POST',headers:{'content-type':'application/json',origin:'https://scanner.example','x-vercel-forwarded-for':'203.0.113.11',...extra},
  body:JSON.stringify(body),
});

before(async()=>{
  bridge=await startRedisBridge();
  process.env.UPSTASH_REDIS_REST_URL=bridge.url;
  process.env.UPSTASH_REDIS_REST_TOKEN='local-test-token';
  process.env.VERCEL='1';process.env.VERCEL_ENV='preview';
});
after(async()=>{await bridge.close();});

test('anonymous endpoint only accepts known visits, views and pricing confirmations',async()=>{
  const data={journey:random(),site:'clinic',kind:'visit'};
  assert.equal((await track(req(data,{origin:'https://other.example'}))).status,403);
  for(const invalid of [{site:'all'},{kind:'lead'},{kind:'click'},{kind:'pricing'},{extra:1},{journey:'bad'}]){
    assert.equal((await track(req({...data,...invalid}))).status,400);
  }
  assert.deepEqual((await funnelSnapshot()).totals,{});
});

test('one tab across sectors, retries and navigation races yields one verified completion',async()=>{
  const journey=random(),ticket=random(),site='clinic';
  const post=(kind:string,extra:Record<string,string>={})=>track(req({journey,site,kind,...extra}));
  const all=async()=>(await funnelSnapshot()).totals.all;
  await Promise.all(Array.from({length:4},()=>post('visit')));
  assert.deepEqual(await all(),[1,0,0,0,0]);
  await post('view');await post('view');
  await post('pricing',{ticket});
  assert.deepEqual(await all(),[1,1,0,0,0]);
  await post('visit',{site:'food'});await post('view',{site:'food'});
  const event={journey,code:'clinic:source:check',eventId:ticket};
  assert.equal((await click(req(event))).status,200);
  assert.equal((await click(req(event))).status,200);
  assert.deepEqual(await all(),[1,1,1,1,0]);
  const headers={'x-sample-path':[journey,site,ticket].join('.')};
  const body={name:'테스트',email:'test@example.com',contact:'010-0000-0000',consent:true,planId:'single'};
  assert.equal((await lead(req({...body,consent:false},headers))).status,400);
  assert.deepEqual(await all(),[1,1,1,1,0]);
  assert.equal((await lead(req(body,{'x-sample-path':journey+'.clinic.'+random()}))).status,200);
  assert.deepEqual(await all(),[1,1,1,1,0]);
  for(let i=0;i<2;i++)assert.equal((await lead(req(body,headers))).status,200);
  const result=await funnelSnapshot();
  assert.deepEqual(result.totals,{all:[1,1,1,1,1],clinic:[1,1,1,1,1],food:[1,1,0,0,0]});
  const payload=JSON.stringify(result);
  for(const v of [journey,ticket,body.email,body.contact,digest(journey)])assert.ok(!payload.includes(v));
  assert.ok(!JSON.stringify(await listInquiries()).includes(journey));
  const id=key('sample-funnel:v1:session:'+digest(journey));
  const ttl=await db().ttl(id);
  assert.ok(ttl>0&&ttl<=1800);
  await db().del(id);
  await recordFunnel(journey,site,{kind:'lead',ticket});
  assert.equal(await db().exists(id),0);
});

test('midnight does not split steps, direct and mismatched tickets cannot skip the click',async()=>{
  const now=Date.now(),at=Date.parse(activityDay(now)+'T00:00:00+09:00');
  const id=random(),site='beauty',ticket=random();
  await recordFunnel(id,site,{kind:'visit'},at-5000);
  await recordFunnel(id,site,{kind:'pricing',ticket:random()},at);
  await recordFunnel(id,site,{kind:'click',ticket},at+3000);
  assert.deepEqual((await funnelSnapshot()).totals.beauty,[1,1,1,0,0]);
  await recordFunnel(id,site,{kind:'pricing',ticket},at+5000);
  await recordFunnel(id,site,{kind:'lead',ticket},at+8000);
  const result=await funnelSnapshot();
  assert.deepEqual(result.days.at(-2)?.counts.beauty,[1,1,1,1,1]);
  assert.equal(result.days.at(-1)?.counts.beauty,undefined);
});
