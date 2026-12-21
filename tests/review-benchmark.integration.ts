import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {startRedisBridge} from './helpers/redisBridge';
import {db,key} from '../lib/saas/store';
import {saveBenchmarkSample,getBenchmarkStats} from '../lib/benchmarkStore';
import {analyzeBenchmark} from '../lib/analyzeBenchmark';
import {migrateReportRetention,reportKey} from '../lib/reportRetentionStore';
import {activityDay} from '../lib/saas/activity';
import type {ExtractedWebsiteData} from '../lib/extractWebsite';
let bridge:Awaited<ReturnType<typeof startRedisBridge>>;
before(async()=>{
  bridge=await startRedisBridge();
  process.env.UPSTASH_REDIS_REST_URL=bridge.url;
  process.env.UPSTASH_REDIS_REST_TOKEN='local-test-token';
  process.env.VERCEL_ENV='preview';
});
after(async()=>bridge?.close());
const scores={firstView:80,cta:70,copywriting:75,trust:60,conversionFlow:85,adLanding:50,mobileUx:60,seo:70};
test('exclude only corroborated internal measurements and preserve scores from later customers',async()=>{
  const category='education',method='mobile-v1',at=Date.now()-60000;
  const bench={methodVersion:2,category,scoringMethod:method};
  const stats=()=>getBenchmarkStats(category,'https://peer.example',method);
  for (const [i,owner] of ['review','customer','overwritten','unsigned','mismatch'].entries()){
    const finalUrl='https://'+owner+'.example';
    const report={diagnosis:scores,industryBenchmark:bench,pageEvidence:{capturedAt:new Date(at).toISOString(),finalUrl}};
    await db().set(key('account:'+owner),{internalReview:owner!=='customer'});
    await db().set(reportKey('retained'+i),{ownerId:owner,version:2,createdAt:at+30000,report},{ex:600});
    if(owner!=='unsigned')await db().lpush(key('lab:v1:score:'+owner+':'+activityDay(at)),JSON.stringify({at,scores,bench}));
    await saveBenchmarkSample(category,owner==='mismatch'?{...scores,seo:94}:scores,finalUrl,method,at+500);
    if(owner==='overwritten')await saveBenchmarkSample(category,scores,finalUrl,method,at+40000);
  }
  assert.equal((await stats())?.sampleSize,5);
  const first=await migrateReportRetention();
  assert.equal(first.reviewSamplesExcluded,1);
  assert.equal((await stats())?.sampleSize,4);
  assert.equal((await migrateReportRetention()).reviewSamplesExcluded,0);
  assert.ok(await db().get(reportKey('retained0')));
  const data={url:'https://review.example'} as ExtractedWebsiteData;
  assert.equal((await analyzeBenchmark(data,scores,category,method,{internalReview:true}))?.sampleSize,4);
  assert.equal((await stats())?.sampleSize,4);
  await analyzeBenchmark(data,scores,category,method);
  assert.equal((await stats())?.sampleSize,5);
  assert.equal((await migrateReportRetention()).reviewSamplesExcluded,0);
});
