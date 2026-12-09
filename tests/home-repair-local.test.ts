import test from 'node:test';
import assert from 'node:assert/strict';
import {captureLocalPlaceEvidence} from '../lib/localPlaceEvidence';
import {buildCompetitionScope,competitionMismatch,CompetitionScopeSchema} from '../lib/competitionScope';
import {captureRepairContext,repairQueries} from '../lib/homeRepair';
import {LocalPlaceEvidenceSchema} from '../lib/localPlaceSchema';
import {captureCompetitorPage} from '../lib/competitorAnalysis';
import {captureSiteDiagnosticSeed} from '../lib/siteDiagnostics';
import {buildLocalPlaceReview} from '../lib/localPlaceReview';
import {buildLocalPlaceDocument} from '../lib/localPlaceDocument';
import {hospitalPlaceReport} from './fixtures/hospital-place-report';

const url='https://service.example.com/';
function page(title:string,body:string,description=''){
  return '<title>'+title+'</title><meta name="description" content="'+description+'"><main><h1>'+title+'</h1>'+body+'<a href="/contact">출장 견적 문의</a></main>';
}
function repair(title:string,body='',description=''){
  return LocalPlaceEvidenceSchema.parse(captureLocalPlaceEvidence(page(title,body,description),url)).repair!;
}
test('a head office address does not replace a declared area or a different city’s shared district name',()=>{
  const r=repair('누수탐지 전문 업체','<address>서울특별시 강서구 공항대로 120</address><p>출장 가능 지역: 부산광역시 강서구, 해운대구 좌동</p><p>울산 출장 불가</p><section><h2>시공 사례</h2><p>출장 지역: 광주광역시 북구</p></section>');
  assert.deepEqual(r.areas.map(a=>[a.area,a.district,a.town,a.source]),[['부산','강서구',undefined,'출장 안내'],['부산','해운대구','좌동','출장 안내']]);
  assert.ok(repairQueries(r).includes('부산 해운대구 좌동 누수탐지'));
});
test('scope stays with the service page and the verified trade',()=>{
  const html=page('해운대구 하수구막힘 출장 업체','<p>하수구 막힘은 접수 후 비용을 안내합니다.</p><footer>출장 지역: 서울, 인천</footer>','해운대구 하수구 막힘 출장 서비스를 제공합니다.');
  const item=captureCompetitorPage(html,url+'haeundae/drain/');
  assert.equal(item.verifiedOffering,true);
  assert.deepEqual(item.scope?.repair?.services,['하수구 막힘']);
  assert.deepEqual(item.scope?.repair&&repairQueries(item.scope.repair),['부산 해운대구 하수구 막힘','부산 하수구 막힘']);
});
test('service-area declarations are paired with their own work',()=>{
  const r=repair('누수탐지 · 옥상 방수','<p>누수탐지 출장 지역: 울산 남구</p><p>옥상 방수 출장 지역: 부산 수영구</p>');
  const queries=repairQueries(r);
  assert.ok(queries.includes('울산 남구 누수탐지')&&queries.includes('부산 수영구 옥상 방수'));
  assert.ok(!queries.includes('부산 수영구 누수탐지')&&!queries.includes('울산 남구 옥상 방수'));
});
test('address-only evidence remains labeled, missing or ambiguous areas remain unassigned',()=>{
  const r=repair('배관 수리 전문','<address>경기도 수원시 영통구 영통로 20</address>');
  assert.deepEqual(r.areas,[{area:'경기 수원',district:'영통구',source:'사업장 주소'}]);
  for(const text of ['출장 지역: 강서구','출장 지역: 광주시','출장 지역: 고성군','울산 출장 불가'])assert.deepEqual(repair('배관 교체 전문','<p>'+text+'</p>').areas,[]);
  assert.deepEqual(repair('부산 하수구 막힘').areas,[{area:'부산',source:'페이지 제목'}]);
  assert.equal(repairQueries(repair('부산해운대구누수탐지'))[0],'부산 해운대구 누수탐지');
  assert.equal(repairQueries(repair('부산진구누수탐지'))[0],'부산 부산진구 누수탐지');
  assert.deepEqual(repair('수원옥상방수').areas,[{area:'경기 수원',source:'페이지 제목'}]);
});
test('current service structured data supplies the area while an unrelated service cannot',()=>{
  const target=url+'service/';
  const data=(location:string,path:string)=>JSON.stringify({'@type':'Service',url:path,name:'누수탐지',areaServed:{'@type':'Place',name:location}});
  const html=page('누수탐지 전문','<script type="application/ld+json">['+data('서울 강남구',url+'other/')+','+data('울산 남구',target)+']</script>');
  const r=captureLocalPlaceEvidence(html,target)?.repair!;
  assert.deepEqual(r.areas,[{area:'울산',district:'남구',source:'구조화 데이터'}]);
});
test('different cities, different districts and unrelated repair trades are excluded from local competitors',()=>{
  function scope(title:string,lines:string[]){
    const place=captureLocalPlaceEvidence(page(title,lines.map(t=>'<p>'+t+'</p>').join('')),url);
    return CompetitionScopeSchema.parse(buildCompetitionScope({url,title,h1:[title],bodyText:lines.join('\n'),localPlaceEvidence:place}));
  }
  const own=scope('누수탐지 전문',['출장 가능 지역: 부산 해운대구, 울산 남구']);
  assert.equal(competitionMismatch(own,scope('누수탐지 전문',['출장 지역: 울산 남구'])),undefined);
  for(const candidate of [scope('누수탐지 전문',['출장 지역: 서울 강남구']),scope('누수탐지 전문',['출장 지역: 부산 사하구']),scope('보일러 수리 전문',['출장 지역: 울산 남구']),scope('누수탐지 전문',[])])assert.ok(competitionMismatch(own,candidate));
});
test('page and export carry the same suggested searches and their geographical evidence',()=>{
  const html=page('누수탐지 출장 업체','<p>출장 가능 지역: 부산 해운대구 좌동</p>');
  const report=hospitalPlaceReport();
  report.siteDiagnostics!.targetUrl=url;
  report.siteDiagnostics!.pages=[captureSiteDiagnosticSeed(html,url).page];
  const review=buildLocalPlaceReview(report.siteDiagnostics)!;
  assert.equal(review.regional[0],'부산 해운대구 좌동 누수탐지');
  assert.ok(JSON.stringify(buildLocalPlaceDocument(report)).includes(review.regional[0]));
  const e=report.siteDiagnostics!.pages[0].localPlaceEvidence!;
  delete e.repair;
  assert.doesNotThrow(()=>buildLocalPlaceDocument(report));
});
test('specialist equipment and unoffered work do not become home repair specialties',()=>{
  assert.equal(captureRepairContext({headings:['누수탐지 장비 판매 전문'],description:'',lines:[],address:''}),undefined);
  const r=repair('배관 청소 전문','<p>고압세척 미제공</p>');
  assert.deepEqual(r.services,['배관 청소']);
});
