import assert from 'node:assert/strict';
import test from 'node:test';
import {load} from 'cheerio';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fixture} from './fixtures/report';
import {MarketingReportSchema,type LlmCitationQuestionResult as Row,type MarketingReport} from '../lib/reportSchema';
import {industryLanguage} from '../lib/industryLanguage';
import {reviewIndustry} from '../lib/industryClassifier';
import {peerEvidence,reviseIndustry} from '../lib/industryRevision';
import {aggregateCitation} from '../lib/citationMeasurement';
import {competitorGaps,factConflicts,verifiedAnswers} from '../lib/citationReview';
import {verifyHeadline} from '../lib/reportChanges';
import {offerPhrases} from '../lib/offerFacts';
import {citationCounts,observedCount,repeatedScreens} from '../lib/observationChecks';
import {auditProductOffer} from '../lib/productOfferAudit';
import {compareLabel,singleAmount} from '../lib/productLabel';
import {captureCompetitorPage} from '../lib/competitorAnalysis';
import {GapReview} from '../components/report/CitationReview';
import LlmCitationCard from '../components/LlmCitationCard';

const url='https://example.com/shop',other='https://peer.example.org/order',date='2026-12-25T16:30:00Z';
const row:Row={engine:'chatgpt',question:'의자 최소 주문 수량은 몇 개인가요?',questionType:'service',branded:false,
  searchUsed:true,citationVerified:true,cited:false,status:'ok',brandMentioned:false,measuredAt:date,
  responseText:'원목 의자의 최소 주문 수량은 20개입니다.',sources:[{url:other,ownership:'external',title:'제작 조건'}]};
const company={link:other,finalUrl:other,rank:1,title:'외부 가구',domain:'peer.example.org',description:'광고 검색 문구',
  metaTitle:'원목 가구 제작',relevance:'keyword_match' as const,relevanceBasis:'page_content' as const,
  offerPhrases:offerPhrases('최소 주문 수량 20개\n납기 7일\n배송비 5,000원\n영업시간 09:00~18:00\n반품 기간 7일')};
function sample(results:Row[]=[row]):MarketingReport{
  return MarketingReportSchema.parse({...fixture,url,
    pageEvidence:{version:1,requestedUrl:url,finalUrl:url,capturedAt:date,title:'해솔가구',description:'원목 의자',bodyText:'직접 제작하는 가구입니다.',bodyTruncated:false,h1:['원목 의자'],h2:[],ctaButtons:[]},
    competitorAnalysis:{searchKeyword:'가구',competitors:[company]},
    llmCitationTest:{...fixture.llmCitationTest,measurementVersion:2,brandName:'해솔가구',targetUrl:url,...aggregateCitation(results),results}});
}

test('recipient names cannot turn furniture manufacturers into restaurants or clinics',()=>{
  for(const recipient of ['식당','카페','학교','병원','호텔']){
    const title=recipient+'용 테이블 및 의자 제조';
    const page={url,finalUrl:url,title,description:title,h1:[title],h2:[],
      bodyText:'가구를 식당에 납품합니다. 원목 테이블과 의자를 제작합니다. 주문 제작과 설치 견적 문의',ctaButtons:['견적 문의']};
    const decision=reviewIndustry({...page,url:'https://example.com/',finalUrl:'https://example.com/'});
    assert.equal(reviewIndustry(page).status,'review','A shop route alone cannot establish the manufacturer');
    assert.equal(decision.status,'matched',title);
    assert.ok(decision.status==='matched'&&decision.category==='manufacturing',title);
    assert.ok(!industryLanguage(title).includes(recipient));
  }
  assert.match(industryLanguage('병원 진료 안내 및 예약'),/병원/);
  assert.match(industryLanguage('식당 메뉴와 예약'),/식당/);
});

test('new criteria select first-party descriptions and generate three fresh questions without touching original measurements',()=>{
  const report=sample(),original=JSON.stringify(report),peers=peerEvidence(report);
  const plan=reviseIndustry('가구·공간 제품',['조건','치수','비용'],true,/가구/,peers);
  assert.deepEqual(plan.urls,[other]);assert.equal(new Set(plan.questions).size,3);
  for(const q of plan.questions){assert.ok(q.length<=250&&q.length>=5);assert.match(q,/가구/);}
  const clinic=reviseIndustry('치과',['진료','예약','비용'],false,/치과/,peers);
  assert.deepEqual(clinic.urls,[]);assert.doesNotMatch(clinic.questions.join(' '),/가구/);
  assert.equal(JSON.stringify(report),original);
});

test('API observation provenance, failed attempts and duplicates preserve null denominators',()=>{
  for(const status of ['error','timeout','unavailable'] as const){
    const failed={...row,status,brandMentioned:false};
    assert.equal(aggregateCitation([failed]).mentionRate,null);
    assert.equal(aggregateCitation([failed]).ownedCitationRate,null);
  }
  assert.equal(aggregateCitation([row,row]).ownedCitationRate,null);
  const text=renderToStaticMarkup(React.createElement(LlmCitationCard,{citation:sample().llmCitationTest}));
  assert.match(text,/OpenAI API/);assert.match(text,/검색 지역 미지정/);assert.match(text,/웹 검색 사용/);
});

test('capture only explicit bounded values from the competitor page',()=>{
  assert.equal(company.offerPhrases.length,5);
  assert.deepEqual(offerPhrases('납기 3일\n납기 4일\n할인 전 배송비 2,000원\n연락처 010-1234-5678'),[]);
  const captured=captureCompetitorPage('<html><title>가구 전문</title><body><main><h1>원목 가구 주문 제작</h1><p>제작 기간 10일</p></main></body></html>',other);
  assert.deepEqual(captured.offerPhrases,['제작 기간 10일']);
  assert.equal(captureCompetitorPage('<meta name="robots" content="noindex"><p>배송비 무료</p>',other).offerPhrases,undefined);
});

const subjects=[
  ['기본 배송비가 얼마인가요?','배송비','배송비 2,000원'],
  ['납기가 얼마나 걸리나요?','제작·납품 기간','제작 기간 4일'],
  ['최소 주문 수량은 몇 개인가요?','최소 주문 수량','최소 주문 10개'],
  ['매장 영업시간을 알려 주세요','영업시간','운영 시간 10:00~18:00'],
  ['반품 기한이 언제인가요?','교환·반품 기한','반품 기간 14일'],
];
for(const [question,topic,existing] of subjects){
  const observed={...row,question,responseText:'제작사의 안내 · '+company.offerPhrases.join(', ')};
  const cases:[string,()=>MarketingReport,boolean][]=[
    ['exact source',()=>sample([observed]),true],
    ['own evidence',()=>{const r=sample([observed]);r.pageEvidence!.bodyText=existing;return r;},false],
    ['branded',()=>sample([{...observed,question:'해솔가구의 '+question}]),false],
    ['different path',()=>sample([{...observed,sources:[{url:other+'/else',ownership:'external',title:'다른 페이지'}]}]),false],
    ['failed retrieval',()=>{const r=sample([observed]);r.competitorAnalysis!.competitors[0].fetchError='timeout';return r;},false],
    ['duplicate observation',()=>sample([observed,observed]),false],
  ];
  for(const [name,setup,allowed] of cases)test(topic+' / '+name,()=>{
    const report=setup(),before=JSON.stringify(report);
    const result=competitorGaps(report);
    assert.equal(result.length,allowed?1:0);
    if(allowed){assert.equal(result[0].topic,topic);assert.equal(result[0].target,url);assert.equal(result[0].url,other);}
    assert.equal(JSON.stringify(report),before);
  });
}

test('ownership, search state and official site confirmation gate all assignments',()=>{
  for(const extra of [{branded:true},{searchUsed:false},{status:'error' as const},{responseText:''},{cited:true},{citationVerified:false},
    {sources:[...row.sources!,{url,ownership:'own' as const,title:'자사'}]}]){
    assert.deepEqual(competitorGaps(sample([{...row,...extra}])),[]);
  }
  const html=renderToStaticMarkup(React.createElement(GapReview,{report:sample()}));
  assert.match(html,/공식 페이지임을 확인/);assert.doesNotMatch(html,/수정 요청 복사/);
  const report=sample();report.llmCitationTest!.targetUrl=url+'/different';
  assert.deepEqual(verifiedAnswers(report),[]);
});

for(const term of ['가구 제작','상담 예약','원목 의자']){
  const original=term+' 안내',proposal=term+' 조건';
  for(const [result,state] of [[proposal,'제안대로 변경'],[original,'미변경'],[term,'다른 문구로 변경'],['','판정 보류']]){
    test('H1 '+term+' '+state,()=>assert.equal(verifyHeadline(original,proposal,result,true),state));
  }
  assert.equal(verifyHeadline(original,proposal,proposal,false),'판정 보류');
  assert.equal(verifyHeadline(original,proposal,term+'\n'+proposal,true),'판정 보류');
}

test('flag only explicit disagreements for a confirmed branch on and after the effective date',()=>{
  const fact={type:'휴무일' as const,value:'월요일',branch:'부산점',since:'2026-12-26',brand:'해솔가구'};
  const rows=(responseText:string)=>verifiedAnswers(sample([{...row,responseText,brandMentioned:true}]));
  const hours='해솔가구 부산점은 월요일에도 정상 영업합니다.';
  assert.equal(factConflicts(rows(hours),fact).length,1);
  for(const text of ['해솔가구 서울점은 월요일에도 정상 영업합니다.', '해솔가구 부산점은 월요일에 휴무입니다.', '해솔가구 부산점은 공휴일인 월요일에 정상 영업합니다.','해솔가구 부산점은 월요일에 영업하지 않습니다.']){
    assert.deepEqual(factConflicts(rows(text),fact),[]);
  }
  assert.equal(factConflicts(rows(hours),{...fact,since:'2026-12-27'}).length,0);
  const lead={...fact,type:'납기' as const,value:'3'};
  assert.equal(factConflicts(rows('해솔가구 부산점의 납기는 4영업일입니다.'),lead).length,1);
  assert.equal(factConflicts(rows('해솔가구 부산점의 납기는 3영업일입니다.'),lead).length,0);
  assert.equal(factConflicts(rows('해솔가구 부산점은 해운대구 배송 불가입니다.'),{...fact,type:'서비스 지역',value:'해운대구'}).length,1);
});

test('screen observations never merge with API results or count failures as absence',()=>{
  assert.equal(repeatedScreens(['failed','hidden','empty']).rate,null);
  assert.equal(repeatedScreens(['hidden','failed','absent']).rate,0);
  assert.equal(repeatedScreens(['mentioned','cited','cited']).rate,67);
  assert.equal(repeatedScreens(['absent','cited','hidden']).changed,null);
  assert.equal(repeatedScreens(['cited','cited','cited']).changed,false);
});

test('only verified same-URL citations in the date range count, including the correct KST day',()=>{
  const report=sample([{...row,cited:true,sources:[{url:url+'#id',ownership:'own',title:'원목'}]}]);
  assert.deepEqual(citationCounts(report,url,'2026-12-26','2026-12-26'),{total:1,cited:1});
  assert.deepEqual(citationCounts(report,url+'?a=b','2026-12-26','2026-12-26'),{total:1,cited:0});
  assert.equal(citationCounts(report,url,'2026-12-25','2026-12-25'),null);
  assert.equal(observedCount(''),'미연결');assert.equal(observedCount('0'),'0건');
  assert.equal(observedCount('2,000'),'2,000건');assert.equal(observedCount('-1'),'정수 확인 필요');
});

test('compare only a single eligible product with compatible metric units and an unambiguous KRW price',()=>{
  const html='<h1>생수 500ml</h1><span class="product-price">1,000원</span>';
  const product={'@type':'Product',name:'생수 0.5L',offers:{price:1000,priceCurrency:'KRW'}};
  const audit=auditProductOffer(load(html),[product],url)!;
  assert.deepEqual(compareLabel(audit,'500ml 1,000원')?.map(r=>r.match),[true,true]);
  assert.deepEqual(compareLabel(audit,'450ml 1,000원')?.map(r=>r.match),[false,true]);
  assert.deepEqual(compareLabel(audit,'0.5L 900원')?.map(r=>r.match),[true,false]);
  for(const label of ['500ml 2개 1,000원','500g 1,000원','500ml 1,000원 쿠폰','500ml 1,000원 500원','1L 500ml 1,000원'])assert.equal(compareLabel(audit,label),undefined);
  assert.equal(singleAmount('100ml x 2'),undefined);
  assert.equal(auditProductOffer(load(html+'<select name="options"></select>'),[product],url)?.visibleProduct,undefined);
  assert.equal(auditProductOffer(load(html),[{...product,offers:[product.offers,product.offers]}],url)?.visibleProduct,undefined);
});
