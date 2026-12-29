import test,{type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {serviceReviewReport} from './fixtures/service-review-report';
import {briefingSummary,planQuestions,questionResult} from '../lib/naverBriefingReview';
import {interpretBriefing,measureBriefing,verifiedBriefing} from '../lib/naverBriefingProvider';
import {MarketingReportSchema} from '../lib/reportSchema';
import {buildReportDocument} from '../lib/reportDocument';
import NaverBriefingPanel from '../components/report/NaverBriefingPanel';

const url='https://education.example.org/',brand='가상유학';
const page={url,finalUrl:url,ogSiteName:brand,title:brand,description:brand+'의 유학 상담',imageAlts:[],bodyText:brand+'에서 상담을 신청하세요.',
  industryDecision:{status:'matched' as const,category:'education' as const,label:'교육',sourceUrl:url,evidence:[]}};
const settings={
  NAVER_BRIEFING_PROVIDER_AUTHORIZED:'true',
  NAVER_BRIEFING_CLIENT_REPORTS_AUTHORIZED:'true',
  NAVER_BRIEFING_RIGHTS_UNTIL:'2099-05-01T00:00:00Z',
  NAVER_BRIEFING_APIFY_TOKEN:'test-provider-key',
  NAVER_BRIEFING_REPORT_SECRET:'test-example-for-signed-reports-only',
};
function setup(t:TestContext){
  const prev=Object.keys(settings).map(k=>[k,process.env[k]] as const);
  Object.assign(process.env,settings);
  t.after(()=>{for(const [key,value] of prev)if(value===undefined)delete process.env[key];else process.env[key]=value;});
}
const item=(query:string,mentioned=true,source='https://www.education.example.org/info')=>({
  query,checkedAt:new Date().toISOString(),hasBriefing:true,
  brandMentions:[{brand,mentioned,recommended:true,citedSources:1}],
  citations:[{url:source,title:'UNWANTED_TITLE'}],
});
test('each grant, a valid term and server credentials are required even with ordinary search permission',async t=>{
  setup(t);
  const previous=process.env.NAVER_REPORT_SEARCH_AUTHORIZED;process.env.NAVER_REPORT_SEARCH_AUTHORIZED='true';
  t.after(()=>{if(previous===undefined)delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;else process.env.NAVER_REPORT_SEARCH_AUTHORIZED=previous;});
  const {answerContentPlan:plan}=serviceReviewReport();
  const net=t.mock.method(globalThis,'fetch',async()=>{throw Error('network not permitted')});
  for(const key of Object.keys(settings)){
    delete process.env[key];assert.equal(await measureBriefing(page,plan),undefined);Object.assign(process.env,settings);
  }
  for(const date of ['2001-12-31T01:00:00Z','2099-02-31T00:00:00Z','invalid']){
    process.env.NAVER_BRIEFING_RIGHTS_UNTIL=date;assert.equal(await measureBriefing(page,plan),undefined);
  }
  Object.assign(process.env,settings);
  assert.equal(await measureBriefing({...page,collectionNotice:'불완전'},plan),undefined);
  assert.equal(await measureBriefing({...page,industryDecision:undefined},plan),undefined);
  assert.equal(await measureBriefing(page,{...plan,mode:'limited'}),undefined);
  assert.equal(await measureBriefing(page,{...plan,targetUrl:'https://foreign.example.com/'}),undefined);
  const sensitive=['제 계좌번호는 무엇인가요?','가상학교 010-1111-2222','https://other.test/private','people@example.com'];
  assert.equal(await measureBriefing(page,{...plan,questions:sensitive.map(question=>({...plan.questions[0],question}))}),undefined);
  assert.equal(net.mock.callCount(),0);
});

test('answer mention and cited site are independent, with no ad, ordinary result, URL text or recommendation credit',()=>{
  const now=Date.now(),q='학교 선택 기준은?',site='education.example.org';
  function read(v:unknown,target=site){return interpretBriefing(Array.isArray(v)?v:[v],[q],brand,target,now,Date.now())[0];}
  const current=item(q,false);
  assert.equal(read(current).mention,false);assert.equal(read(current).citation,true);
  const bait={...item(q,true,'https://education.example.org.evil.test/education.example.org'),adsInBriefing:[{advertiser:brand,url}],organic:[{url}]};
  assert.equal(read(bait).citation,false);assert.equal(read(bait).mention,true);
  for(const source of ['https://evil.test/?url='+url,'https://education.example.org@evil.test','https://blog.education.example.org/','https://naver.me/x','javascript:void(0)','not a URL']){
    assert.equal(read(item(q,false,source)).citation,null,source);
  }
  assert.equal(read(item(q,true,'https://m.blog.naver.com/owner/123'),'blog.naver.com/owner').citation,true);
  assert.equal(read(item(q,false,'https://blog.naver.com/other/123'),'blog.naver.com/owner').citation,false);
  for(const citations of [undefined,[],[{title:'education.example.org'}]])assert.equal(read({...current,citations}).citation,null);
  for(const brandMentions of [undefined,[],[{mentioned:true,brand:'타사'}],[{recommended:true}],[{mentioned:'yes'}]]){
    assert.equal(read({...current,brandMentions}).mention,null);
  }
  for(const invalid of [[current,current],{...current,query:'미요청 질문'},{...current,checkedAt:'2020-09-01T10:00:00Z'},{...current,error:'timeout'},{...current,hasBriefing:1},null]){
    const row=read(invalid);assert.equal(row.state,'unknown');assert.equal(row.mention,null);assert.equal(row.citation,null);
  }
  assert.equal(questionResult(read({...current,hasBriefing:false})),'브리핑 미표시');
});

test('one bounded opt-in request, exact question matching, signed result, separate denominators, no original content in output or PDF',async t=>{
  setup(t);
  const report=serviceReviewReport(),plan=report.answerContentPlan;
  const queries=planQuestions(plan).map(q=>q.question);
  assert.equal(queries.length,7);
  const rows=[
    item(queries[0],true,'https://sample.example.org'),item(queries[1],false),
    {...item(queries[2]),hasBriefing:false},{...item(queries[3]),error:'PRIVATE_ERROR'},
    {...item(queries[4]),citations:[]},{...item(queries[5]),brandMentions:[]},
  ].reverse().map(r=>({...r,answerText:'PRIVATE_ANSWER',quickAnswer:'PRIVATE_QUICK'}));
  const net=t.mock.method(globalThis,'fetch',async()=>Response.json(rows));
  const snapshot=await measureBriefing(page,plan);
  assert.ok(snapshot);
  assert.equal(net.mock.callCount(),1);
  const [input,options]=net.mock.calls[0].arguments as unknown as [URL,RequestInit];
  assert.equal(input.origin,'https://api.apify.com');
  assert.equal(input.pathname,'/v2/acts/leoworks~naver-ai-briefing-monitor/run-sync-get-dataset-items');
  assert.equal(input.searchParams.get('fields'),'query,hasBriefing,brandMentions,citations,checkedAt,error');
  assert.equal(Number(input.searchParams.get('maxTotalChargeUsd')),0.105);
  assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
  const data=JSON.parse(String(options.body));
  assert.deepEqual(data.queries,queries);assert.deepEqual(data.brandNames,[brand]);assert.equal(data.includeAds,false);
  assert.equal(data.residentialFallback,false);assert.equal(data.proxyConfiguration.useApifyProxy,false);
  assert.doesNotMatch(input.href+String(options.body),/test-provider-key|education\.example|PRIVATE_/);
  const next=MarketingReportSchema.parse({...report,naverBriefing:snapshot});
  const verified=verifiedBriefing(next);
  assert.ok(verified.naverBriefing);
  assert.equal(verified.overallScore,report.overallScore);
  const summary=briefingSummary(verified)!;
  assert.equal(summary.mention,'2 / 3개');assert.equal(summary.citation,'2 / 3개');
  assert.equal(summary.coverage,'브리핑 표시 4개 · 미표시 1개 · 확인 불가 2개');
  assert.equal(summary.rows[0].question,queries[0]);assert.equal(summary.rows[6].state,'unknown');
  const $=load(renderToStaticMarkup(React.createElement(NaverBriefingPanel,{report:verified})));
  assert.match($('.nb-outcome').text(),/브랜드 언급 있음 · 자사 홈페이지 인용 없음/);
  assert.equal($('.nb-counts dd').length,2);
  const pdf=buildReportDocument(verified).map(b=>b.text).join('\n');
  assert.match(pdf,/브랜드 언급 2 \/ 3개 · 자사 홈페이지 인용 2 \/ 3개/);
  assert.doesNotMatch(pdf,/실제 네이버 노출 미측정/);
  assert.doesNotMatch(pdf+$.text()+JSON.stringify(snapshot),/PRIVATE_|UNWANTED_TITLE|test-provider-key|sample\.example\.org/);
  const changed=structuredClone(verified);changed.naverBriefing!.data.rows[0].citation=true;
  assert.equal(verifiedBriefing(changed).naverBriefing,undefined);
  assert.equal(verifiedBriefing({...verified,url:'https://other.example.org'}).naverBriefing,undefined);
  delete process.env.NAVER_BRIEFING_CLIENT_REPORTS_AUTHORIZED;
  assert.equal(verifiedBriefing(verified).naverBriefing,undefined);
  assert.equal(net.mock.callCount(),1);
});

test('provider failure never yields a measured zero or a retried search',async t=>{
  setup(t);
  const report=serviceReviewReport();
  const net=t.mock.method(globalThis,'fetch',async()=>{throw Error('private error')});
  const naverBriefing=await measureBriefing(page,report.answerContentPlan);
  const summary=briefingSummary({...report,naverBriefing});
  assert.equal(summary?.mention,'미확인');assert.equal(summary?.citation,'미확인');
  assert.equal(summary?.rows.every(r=>r.state==='unknown'),true);assert.equal(net.mock.callCount(),1);
});
