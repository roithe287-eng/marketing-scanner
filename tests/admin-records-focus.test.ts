import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeRecord} from '../lib/verificationRecord';
import {retailFocus} from '../lib/retailFocus';
import {reviewWithBasis} from '../lib/industryClassifier';
import {IndustryDecisionSchema} from '../lib/industryDecisionSchema';

const url='https://shop.example/';
const cases=[
 ['생활해충 케어 브랜드','침구 해충 케어','버그크리너 피레트린 300ml','생활해충 관리용품 판매'],
 ['반려견 전문 브랜드','영양제','한우 롱츄 우피껌','반려동물 식품·용품 판매'],
 ['오래 먹는 간식','강아지 유산균','덴탈츄 부스터 덴탈껌 치약 세트','반려동물 식품·용품 판매'],
 ['일상제품','화분 옆 고체형 탈취제','고체형 탈취제 1개','생활·탈취용품 판매'],
 ['고체 실내 탈취제','신발장 탈취제','프리미엄 스테인리스 링 수세미','생활·주방용품 판매'],
 ['밀가루 없는 쌀국수','가벼운 국수','한끼든든 컵쌀국수 8개입','식품·면류 판매']
];
for(const [title,description,name,expected] of cases)test('상품 우선 · '+name,()=>{
 const d:any={title,description,url,finalUrl:url,h1:[],h2:[],bodyText:[name,'판매가 15,000원','장바구니','구매하기','배송비','판매가','주문하기'].join('\n'),productContext:{sources:[{url:url+'product',description:'',categories:[],name,kind:'catalog_product'}],status:'observed',commerce:true}};
 const {decision}=reviewWithBasis(d);
 assert(IndustryDecisionSchema.safeParse(decision).success);
 assert(decision.status==='matched'&&decision.label===expected);
 for(const reason of ['restricted','redirected','conflicting','multiple_offers'] as const){
  const prior={status:'review' as const,reason,sourceUrl:url,evidence:[]};
  assert.equal(retailFocus(d,prior),prior);
 }
});
test('광고대행, 쇼핑 플랫폼, 다른 웹사이트와 후기만으로 전환하지 않음',()=>{
 const prior={status:'matched' as const,category:'ecommerce' as const,label:'기존 분류',sourceUrl:url,evidence:[]};
 for(const title of ['탈취제 광고대행','오픈 마켓','패션']){
  const d:any={title,h1:[],bodyText:'상품리뷰\n탈취제 2개 2,000원\n탈취제 1개',productContext:{sources:[{name:'탈취제',url:'https://other.example/p'}]}};
  assert.equal(retailFocus(d,prior),prior);
 }
});
const report:any={url:url+'?s=private',overallScore:65,diagnosis:{firstView:60,cta:70,copywriting:60,trust:70,conversionFlow:60,adLanding:70,mobileUx:60,seo:70},industryDecision:{status:'matched',label:'식품',evidence:[]},analysisWarnings:[{key:'discoverability',status:'timeout'}],answerContentPlan:{mode:'basic',questions:[{question:'배송 방법은?',missingFacts:[],steps:[]}]},llmCitationTest:{totalTests:3,validTests:2,citationValidTests:1,totalCited:0,mentionRate:0,results:[]},industryBenchmark:{categoryLabel:'식품',sampleSize:5,hasSufficientSample:false},keywordRankTracking:{totalKeywords:1,validCount:1,visibleCount:0,keywords:[{keyword:'간편식',observationStatus:'not_found'}]}};
test('네이버 미승인, 응답 일부, 표본 부족, 기본안, 시간 초과 분리',()=>{
 const result=makeRecord(report,'test',false);
 assert.equal(result.scores.length,8);
 assert.deepEqual(result.stages.map(s=>s.state),['시간 초과','부분 완료','보류','보류','부분 완료']);
 assert.equal(result.url,url);
 assert(!JSON.stringify(result).includes('간편식'));
 assert.equal(makeRecord(report,'test',true).stages[2].state,'성공');
});
test('근거 부족은 보류, 데이터 없음은 0점으로 변환하지 않음',()=>{
 const entry=makeRecord({url,overallScore:65,diagnosis:report.diagnosis,industryDecision:{status:'review',reason:'insufficient',evidence:[]}} as any,'test',true);
 assert(entry.stages.every(t=>t.state==='보류'));
});
