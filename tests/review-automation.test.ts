import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {auditProductOffer} from '../lib/productOfferAudit';
import {compareLabel} from '../lib/productLabel';
import {missingPageHome} from '../lib/observeRobots';
import {staticHomeDestination} from '../lib/extractWebsite';
import {reviewDefaults,measurementBrand,seoulDay,suggestScreen} from '../lib/reviewDefaults';
import {readTrafficTable} from '../lib/trafficImport';
import {verifyHeadline} from '../lib/reportChanges';
import {factConflicts} from '../lib/citationReview';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import type {MarketingReport,LlmCitationQuestionResult as Row} from '../lib/reportSchema';

const url='https://example.com/';
const robots={url:url+'robots.txt',observedAt:'2026-12-28T00:00:00Z',status:'ok' as const,text:'User-agent: *\nDisallow: /private/'};
const shell='<html><head><title>ABC</title><script>location.href="/main/main.asp"</script></head><body></body></html>';
test('only unambiguous public homepage navigation is eligible',()=>{
  assert.equal(staticHomeDestination(shell,url,robots),url+'main/main.asp');
  for(const path of ['//elsewhere.com/','/logout','/main?next=x','/../main','/main/main.asp#x','/login','/shop/1']){
    assert.equal(staticHomeDestination(shell.replace('/main/main.asp',path),url,robots),undefined);
  }
  for(const html of [shell.replace('<body>','<body>실제 본문'),shell.replace('location','if(x)location'),shell.replace('location','alert(1);location'),shell.replace('</head>','<script></script></head>')]){
    assert.equal(staticHomeDestination(html,url,robots),undefined);
  }
  for(const policy of [{...robots,text:'User-agent: *\nDisallow: /main/'},{...robots,status:'missing' as const,httpStatus:403},{...robots,status:'unavailable' as const}]){
    assert.equal(staticHomeDestination(shell,url,policy),undefined);
  }
});
test('a keyword-rich field cannot hide a verified Korean domain',()=>{
  const title='지역 키워드 치과 | 해솔치과';
  assert.equal(measurementBrand('https://해솔치과.com/',title,title,''),'해솔치과');
  assert.notEqual(measurementBrand(url,title,title,''),'해솔치과');
});
test('agency consultation buttons are recognised and recruitment is ignored',()=>{
  const purpose=(ctaButtons:string[])=>analyzeWebsitePurpose({url,finalUrl:url,title:'해솔',h1:[],h2:[],description:'',bodyText:'광고대행 서비스',
    ctaButtons,industryDecision:{status:'matched',label:'광고·마케팅 서비스',category:'consulting',sourceUrl:url,evidence:[]}});
  const ad=purpose(['광고대행 상담↗','서비스 상담 문의 ↗','광고 운영 채용']);
  assert.equal(ad.kind,'service');assert.equal(ad.goal.key,'contact');assert.equal(ad.goal.evidence.length,2);
  assert.notEqual(purpose(['채용 상담','투자 문의']).goal.key,'contact');
});
test('product detail ignores hidden suffix and requires a declared canonical path',()=>{
  const product='맑은 토너 200ml',item=url+'product/22',offered=item+'/';
  const object={'@type':'Product',name:product,offers:{'@type':'Offer',url:offered,price:11900,priceCurrency:'KRW'}};
  const html='<div class="infoArea"><div class="product_title">'+product+'<span class="displaynone">해외 배송</span></div><b id="span_product_price_text">11,900원</b></div>';
  const audit=(page:string,extra='',link=offered)=>auditProductOffer(load('<link rel="canonical" href="'+link+'">'+html+extra),[object],page)!;
  assert.equal(audit(item).visibleProduct,product);
  assert.ok(compareLabel(audit(item),'200 mL 11,900원')?.every(v=>v.match));
  assert.equal(compareLabel(audit(item),'회원 할인 200 mL 11,900원'),undefined);
  for(const sample of [audit(item,'',url),audit(item+'?variant=a'),audit(url+'product/2'),audit(item,'<select name="option"></select>')])assert.equal(sample.visibleProduct,undefined);
});
test('paste suggests evidence, never lack of evidence',()=>{
  assert.equal(suggestScreen('출처 https://example.com/service',url,'해솔'),'cited');
  assert.equal(suggestScreen('해솔은 상담 가능',url,'해솔'),'mentioned');
  assert.equal(suggestScreen('https://example.com.invalid/',url,'해솔'),'empty');
  assert.equal(suggestScreen('',url,'해솔'),'empty');
});
test('local day and unambiguous defaults stay scoped to the scanned page',()=>{
  assert.equal(seoulDay(Date.parse('2026-12-27T15:01Z')),'2026-12-28');
  const report=(bodyText:string,requestedUrl=url)=>({url,pageEvidence:{title:'해솔',description:'',bodyText,requestedUrl,finalUrl:url}} as MarketingReport);
  assert.deepEqual(reviewDefaults(report('매주 일요일 휴진. 납기는 3영업일입니다. 출장 가능 지역: 해운대구')).values,
    {휴무일:'일요일',납기:'3','서비스 지역':'해운대구'});
  for(const sample of [report('매주 월요일 휴무. 매주 화요일 휴무.'),report('매주 월요일 휴무 예정.'),report('매주 월요일 휴무',url+'else')])
    assert.equal(reviewDefaults(sample).values.휴무일,'');
});
test('no missing baseline is called a change',()=>{
  assert.equal(verifyHeadline('','오늘 예약','오늘 예약',true),'현재 제안과 일치 · 이전 상태 미확인');
  assert.equal(verifyHeadline('','오늘 예약','',true),'판정 보류');
});
test('branchless comparison is opt-in, independent from holidays or other branches',()=>{
  const profile={type:'휴무일' as const,branch:'',brand:'해솔치과',value:'월요일',since:'2026-12-28'};
  const check=(responseText:string,singleSite=true)=>factConflicts([{brandMentioned:true,responseText,measuredAt:'2026-12-28T01:02Z'} as Row],{...profile,singleSite});
  const text='해솔치과는 월요일에도 정상 진료합니다.';
  assert.equal(check(text).length,1);assert.equal(check(text,false).length,0);
  for(const sentence of ['해솔치과 부산점은 월요일에도 정상 진료합니다.','해솔치과는 월요일에 진료하지 않습니다.','해솔치과는 월요일 공휴일에도 진료합니다.'])assert.equal(check(sentence).length,0);
});
const header='URL,시작일,종료일,Google AI 클릭,AI 추천 방문\n';
const line=url+',2026-12-27,2026-12-28,0,"1,013"';
test('only the current exact URL is imported and missing values are never zeroed',()=>{
  assert.deepEqual(readTrafficTable('\uFEFF'+header+line+'\n'+line.replace(url,url+'other'),url),{start:'2026-12-27',end:'2026-12-28',google:'0',ai:'1013'});
  assert.deepEqual(readTrafficTable('URL\tAI 추천 방문\n'+url+'\t15',url,{start:'2026.12.01',end:'20261227'}),{start:'2026-12-01',end:'2026-12-27',ai:'15',google:undefined});
});
for(const [why,table] of Object.entries({duplicate:header+line+'\n'+line,other:header+line.replace(url,url+'?q=1'),plain:'URL,클릭수\n'+url+',5',day:header+line.replace('12-27','02-30'),period:header+line.replace('12-27','12-29'),negative:header+line.replace(',0,',',-5,'),missingDates:'URL\tAI 추천 방문\n'+url+'\t15',columns:header+line+',3',missing:header+url+',20261227,20261228,,',over:' '.repeat(1000001)})){
  test('traffic import refuses '+why,()=>assert.throws(()=>readTrafficTable(table,url)));
}

test('a missing-file HTML response only confirms the exact home link and remains non-text',()=>{
  const html='<html><body>요청하신 페이지를 찾을 수 없습니다.<a href="/main/main.asp">첫 화면으로 이동</a></body></html>';
  const policy={url:robots.url,observedAt:robots.observedAt,status:'non_text' as const,httpStatus:200,missingPageHome:missingPageHome(html)};
  assert.equal(staticHomeDestination(shell,url,policy),url+'main/main.asp');
  assert.equal(staticHomeDestination(shell.replace('<script>','<script type="application/json">'),url,policy),undefined);
  for(const invalid of [html.replace('/main/main.asp','/home'),html.replace('첫 화면','상담'),html.replace('페이지를 찾을 수 없습니다','접근 제한'),html+'Disallow: /main/',html+'<form></form>',html.replace('/main/main.asp','https://other.example/home')]){
    assert.equal(staticHomeDestination(shell,url,{...policy,missingPageHome:missingPageHome(invalid)}),undefined);
  }
  assert.equal(staticHomeDestination(shell,url,{...policy,httpStatus:403}),undefined);
});
