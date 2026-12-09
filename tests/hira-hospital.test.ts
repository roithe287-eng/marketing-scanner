import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readHospitalRegistry,collectHospitalRegistry} from '../lib/hiraHospital';
import {commercialSearchSnapshot} from '../lib/naverReportPolicy';
import {buildLocalPlaceReview} from '../lib/localPlaceReview';
import {buildLocalPlaceDocument} from '../lib/localPlaceDocument';
import {buildReportSummaryPage} from '../lib/reportSummaryPdf';
import LocalPlacePanel from '../components/report/LocalPlacePanel';
import {hospitalPlaceReport} from './fixtures/hospital-place-report';
import {MarketingReportSchema} from '../lib/reportSchema';
import {HIRA_SOURCE,HIRA_LICENSE,HIRA_ATTRIBUTION} from '../lib/localSourceRows';

const item='<item><yadmNm>다온의원</yadmNm><addr>부산광역시 서구 구덕로 179</addr><telno>051-123-4567</telno><hospUrl>https://clinic.example.com/</hospUrl><ykiho>omitted</ykiho></item>';
const response=(items:string,total=1)=>'<response><header><resultCode>00</resultCode></header><body><items>'+items+'</items><totalCount>'+total+'</totalCount></body></response>';
const clinic={name:'다온의원-메인',address:'부산광역시 서구 구덕로 179'};

test('registry data requires independent facility corroboration and a complete, unique result',()=>{
  const home='https://clinic.example.com/';
  const result=readHospitalRegistry(response(item),clinic,home);
  assert.equal(result.status,'matched');
  assert.ok(!JSON.stringify(result).includes('omitted'));
  assert.equal(readHospitalRegistry(response(item),{...clinic,address:'부산광역시 서구 구덕로 1790'},home).status,'unconfirmed');
  assert.equal(readHospitalRegistry(response(item),{...clinic,address:''},'https://other.example').status,'unconfirmed');
  assert.equal(readHospitalRegistry(response(item),{...clinic,address:'인천광역시 서구 구덕로 179'},home).status,'unconfirmed');
  assert.equal(readHospitalRegistry(response(item+item,2),clinic,home).status,'unconfirmed');
  assert.equal(readHospitalRegistry(response(item,101),clinic,home).status,'unconfirmed');
  assert.equal(readHospitalRegistry('<OpenAPI_ServiceResponse><cmmMsgHeader/></OpenAPI_ServiceResponse>',clinic,home).status,'unavailable');
});

test('screen and PDF attribute the same fields and discard legacy Place observations even with approval enabled',async t=>{
  const report=hospitalPlaceReport(),d=report.siteDiagnostics!;
  d.hospitalRegistry=readHospitalRegistry(response(item),clinic,'https://clinic.example.com/');
  d.localPlaceLookup={status:'observed',observedAt:d.observedAt,queries:['legacy-query'],items:[],note:'legacy-payload'};
  const saved=process.env.NAVER_REPORT_SEARCH_AUTHORIZED;process.env.NAVER_REPORT_SEARCH_AUTHORIZED='true';
  t.after(()=>{if(saved===undefined)delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;else process.env.NAVER_REPORT_SEARCH_AUTHORIZED=saved;});
  assert.equal(commercialSearchSnapshot(report).siteDiagnostics?.localPlaceLookup,undefined);
  const review=buildLocalPlaceReview(d)!;
  const html=renderToStaticMarkup(createElement(LocalPlacePanel,{review}));
  const blocks=buildLocalPlaceDocument(report);
  for(const value of [HIRA_ATTRIBUTION,HIRA_SOURCE,HIRA_LICENSE,'051-123-4567','병원 공식 홈페이지','원문 열기']){
    assert.ok(html.includes(value),value);assert.ok(JSON.stringify(blocks).includes(value),value);
  }
  const e=d.pages[0].localPlaceEvidence!;
  assert.equal(await collectHospitalRegistry({...e,sector:'veterinary'},report.url),undefined);
  assert.equal(await collectHospitalRegistry(e,report.url,true),undefined);
  assert.ok(!html.includes('legacy-payload'));assert.ok(!JSON.stringify(blocks).includes('legacy-payload'));
});

test('quarterly backup matches the registered address and attributes its own dataset and reporting date',async t=>{
  const original=process.env.HIRA_SERVICE_KEY;delete process.env.HIRA_SERVICE_KEY;
  t.after(()=>{if(original!==undefined)process.env.HIRA_SERVICE_KEY=original;});
  const report=hospitalPlaceReport(),d=report.siteDiagnostics!;
  const evidence=d.pages[0].localPlaceEvidence!;
  d.hospitalRegistry=await collectHospitalRegistry({...evidence,name:'부산대학교병원-메인',address:'부산광역시 서구 구덕로 179'},'https://www.pnuh.or.kr/pnuh/index.do');
  assert.equal(d.hospitalRegistry?.status,'matched');
  if(d.hospitalRegistry?.status!=='matched')throw Error('공표본 매칭 실패');
  assert.ok(d.hospitalRegistry.quarter);
  assert.equal(d.hospitalRegistry.record.name,'부산대학교병원');
  assert.equal(d.hospitalRegistry.record.url,'');
  assert.ok(MarketingReportSchema.safeParse(report).success);
  const recordWithInvalidUrl={...d.hospitalRegistry,record:{...d.hospitalRegistry.record,url:'invalid URL'}};
  assert.equal(MarketingReportSchema.safeParse({...report,siteDiagnostics:{...d,hospitalRegistry:recordWithInvalidUrl}}).success,false);
  const review=buildLocalPlaceReview(d)!,blocks=buildLocalPlaceDocument(report);
  const summary=buildReportSummaryPage(report,(text,style)=>Array.from(text).length*style.size);
  const creditLine=summary.lines.find(line=>line.href===HIRA_LICENSE);
  assert.ok(creditLine&&creditLine.text.includes('공공누리 제1유형'),JSON.stringify(summary.lines.filter(line=>line.y>=907&&line.y<982).map(line=>line.text)));
  assert.ok(creditLine.y>900&&creditLine.y+creditLine.lineHeight<982);

  assert.ok(review.basic.every(row=>row.url===review.credit.url&&row.source.includes('월 기준')));
  assert.ok(blocks.some(row=>row.href?.includes('/15051059/')));
  assert.ok(!blocks.some(row=>row.href===HIRA_SOURCE));
  const mismatch=await collectHospitalRegistry({...evidence,name:'부산대학교병원',address:'서울특별시 중구 세종대로 110'},'https://other.example');
  assert.notEqual(mismatch?.status,'matched');
});

test('hospital registry sends the documented query and accepts only a corroborated live response',async t=>{
  const saved=process.env.HIRA_SERVICE_KEY;
  process.env.HIRA_SERVICE_KEY='local-test-only';
  t.after(()=>{if(saved===undefined)delete process.env.HIRA_SERVICE_KEY;else process.env.HIRA_SERVICE_KEY=saved;});
  let query:URL|undefined;
  t.mock.method(globalThis,'fetch',async(input:URL,init:RequestInit)=>{
    query=new URL(input);
    assert.equal(new Headers(init.headers).get('accept'),'*/*');
    return new Response(response(item),{headers:{'Content-Type':'application/xml'}});
  });
  const evidence=hospitalPlaceReport().siteDiagnostics!.pages[0].localPlaceEvidence!;
  const result=await collectHospitalRegistry({...evidence,...clinic},'https://clinic.example.com/');
  assert.equal(query?.searchParams.get('ServiceKey'),'local-test-only');
  assert.equal(query?.searchParams.get('yadmNm'),'다온의원');
  assert.equal(query?.searchParams.get('numOfRows'),'10');
  assert.equal(result?.status,'matched');
  if(result?.status==='matched')assert.equal(result.quarter,undefined);
});

test('a partial first page is expanded before trusting a hospital match',async t=>{
  const saved=process.env.HIRA_SERVICE_KEY;
  process.env.HIRA_SERVICE_KEY='local-test-only';
  t.after(()=>{if(saved===undefined)delete process.env.HIRA_SERVICE_KEY;else process.env.HIRA_SERVICE_KEY=saved;});
  const rows:string[]=[];
  const other=item.replace('다온의원','다온의원 분원');
  t.mock.method(globalThis,'fetch',async(input:URL)=>{
    const size=new URL(input).searchParams.get('numOfRows')!;
    rows.push(size);
    return new Response(response(other.repeat(10)+(size==='100'?item:''),11));
  });
  const evidence=hospitalPlaceReport().siteDiagnostics!.pages[0].localPlaceEvidence!;
  const result=await collectHospitalRegistry({...evidence,...clinic},'https://clinic.example.com/');
  assert.deepEqual(rows,['10','100']);
  assert.equal(result?.status,'matched');
  if(result?.status==='matched')assert.equal(result.quarter,undefined);
});

test('a transient gateway error can recover within the same hospital diagnosis',async t=>{
  const saved=process.env.HIRA_SERVICE_KEY;
  process.env.HIRA_SERVICE_KEY='local-test-only';
  t.after(()=>{if(saved===undefined)delete process.env.HIRA_SERVICE_KEY;else process.env.HIRA_SERVICE_KEY=saved;});
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>new Response(++calls===1
    ?'<response><header><resultCode>99</resultCode><resultMsg>APPLICATION ERROR</resultMsg></header></response>'
    :response(item)));
  const evidence=hospitalPlaceReport().siteDiagnostics!.pages[0].localPlaceEvidence!;
  const result=await collectHospitalRegistry({...evidence,...clinic},'https://clinic.example.com/');
  assert.equal(calls,2);
  assert.equal(result?.status,'matched');
  if(result?.status==='matched')assert.equal(result.quarter,undefined);
});
