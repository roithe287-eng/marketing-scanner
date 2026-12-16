import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewEvidence} from '../lib/overviewEvidence';
import {shopOverview} from '../lib/shopOverview';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {IndustryDecisionSchema} from '../lib/industryDecisionSchema';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {MarketingReportSchema} from '../lib/reportSchema';
import {fixture} from './fixtures/report';

const site='https://example.org/';
const input=(title:string,bodyText:string,url=site)=>({url,finalUrl:url,title,bodyText,description:'',h1:[],h2:[],ctaButtons:[] as string[]});
const city=input('City of Example','Property taxes\nBirth certificate\nBuilding permits','https://city.example.gov/');
const apparel=input('Everyday Kids Clothing','Shopping Cart\nSummer Dresses\nWinter Jackets\nChildren’s Shoes');
const industry=[
 ['Semiconductor test equipment','Memory Test\nAnalog Test\nTesting Systems','반도체·디스플레이 장비'],
 ['Electronic Semiconductor Solutions','Microcontrollers\nPower management\nMOSFET','반도체 설계·소자'],
 ['물류 공급망 자동화','컨베이어\n보관 및 회수 시스템','산업기계·설비'],
 ['Global Holdings','Our businesses\nSteel\nFinancial Services','기업집단·복수 사업'],
 ['Online Learning Platform','Courses\nCertificates\nStart learning','온라인 강의·직무교육'],
 ['기업 정보 플랫폼','기업 리뷰\n채용 공고\n이력서 작성','채용·구직 플랫폼'],
 ['International Law Firm','Practice Areas\nOur Lawyers\nArbitration','법무법인·법률 서비스'],
 ['Museum of Natural History','Special Exhibition\nAdmission Fees','박물관·미술관·과학관'],
 ['Truck Tires and SUV Tires','Tire Sizes\nAll-season\nDealer Locator','타이어·산업용 고무'],
 ['Hotel and Resort','Check-in\nBook Direct\nMember Rates','호텔·리조트 숙박'],
 ['Express Shipping','Track a package\nShipping rates\nSchedule a pickup','물류·운송 서비스'],
] as const;
for(const [title,body,label] of industry)test('first-party overview · '+label,()=>{
 const data=input(title,body),decision=overviewEvidence(data);
 assert.ok(decision);
 assert.equal(decision.label,label);
 assert.ok(IndustryDecisionSchema.safeParse(decision).success);
 assert.ok(new Set(decision.evidence.map(v=>v.text)).size>=3);
 assert.ok(decision.evidence.every(v=>v.url===site&&[title,...body.split('\n')].includes(v.text)));
});

test('government domain and services jointly establish an administrative purpose',()=>{
 const industryDecision=reviewIndustry(city);
 assert.equal(industryDecision.status,'matched');
 assert.equal(industryDecision.label,'행정·민원 서비스');
 const purpose=analyzeWebsitePurpose({...city,industryDecision});
 assert.equal(purpose.kind,'public_service');
 assert.equal(purpose.goal.observed,false);
 assert.equal(overviewEvidence({...city,url:site,finalUrl:site}),undefined);
 assert.equal(overviewEvidence({...city,bodyText:'Birth Certificate\nBirth Certificate\nAbout Us'}),undefined);
 assert.equal(overviewEvidence({...city,bodyText:'Home\nOur activities\nLatest news'}),undefined);
});
test('an editorial page, exclusions or client portfolio cannot establish a provider',()=>{
 const data=input('Online Courses','Lessons\nStart learning\nCourse catalog');
 for(const extra of [
   {description:'We do not provide courses. Formerly offered.'},{url:site+'news/education',finalUrl:site+'news/education'},
   {bodyText:'Our clients\nTeachers\nLessons\nStart learning\nCourse catalog'},
   {finalUrl:'https://another.example.net/'},{collectionNotice:'제한됨'},{schemaTypes:['NewsArticle']},
   {bodyText:'Course catalog\nCourse Catalog\nCourse Catalog!'},
   {description:'온라인 교육을 제공하지 않습니다.'},{description:'Web design for clients'},
 ])assert.equal(overviewEvidence({...data,...extra}),undefined);
 assert.equal(overviewEvidence(input('Example Group','About us\nOur businesses\nPress\nEnergy\nMedia')),undefined);
});
test('retail needs independent product families and buying evidence',()=>{
 for(const body of ['Dresses\nCoats','Cart\nDresses\nDresses','Cart\nSpring Dresses\nSummer Dresses','Cart\nOur clients\nDresses\nCoats']){
   assert.equal(shopOverview({...apparel,bodyText:body}),undefined);
 }
 assert.equal(shopOverview({...apparel,finalUrl:'https://other.example.net/'}),undefined);
 assert.equal(shopOverview({...apparel,description:'clothing manufacturer'}),undefined);
 assert.equal(shopOverview({...apparel,collectionNotice:'blocked'}),undefined);
 assert.equal(shopOverview(input('Online Store','Shopping cart\nDresses\nJackets\nPants\nCleansers\nSerums\nMoisturizers')),undefined);
});
test('shopping evidence selects purchase without claiming a checkout event',()=>{
 for(const store of [apparel,input('의류 쇼핑몰','쇼핑백 (0)\n아우터\n팬츠\n스웨트셔츠\nWomen\nBeauty\nHome')]){
   const data={...store,ctaButtons:['방문 예약','자료 다운로드']};
   const industryDecision=reviewIndustry(data);
   assert.equal(industryDecision.status,'matched');
   assert.equal(industryDecision.label,'패션·의류 판매');
   const purpose=analyzeWebsitePurpose({...data,industryDecision});
   assert.equal(purpose.kind,'commerce');
   assert.equal(purpose.goal.key,'purchase');
   assert.equal(purpose.goal.observed,false);
   assert.equal(analyzeWebsitePurpose({...data,industryDecision,ctaButtons:['구매하기']}).goal.observed,true);
 }
});
test('a department store needs breadth across different departments',()=>{
 const d=shopOverview(input('종합 쇼핑몰','쇼핑카트\n가전\n뷰티\n식품\n여성패션'));
 assert.equal(d?.label,'종합 쇼핑몰');
 assert.equal(shopOverview(input('종합 쇼핑몰','쇼핑카트\n식품\n식품\n신선식품')),undefined);
});
for(const data of [city,apparel])test('stored source reuse preserves score, timestamp and restrictions · '+data.title,()=>{
 const capturedAt='2026-12-15T14:00:00.000Z';
 const report=MarketingReportSchema.parse({...fixture,url:data.url,siteDiagnostics:undefined,sitePurpose:undefined,productContext:undefined,
   industryDecision:{status:'review',reason:'insufficient',sourceUrl:data.url,evidence:[]},
   pageEvidence:{...data,version:1,requestedUrl:data.url,capturedAt,bodyTruncated:false}});
 const updated=reconcileStoredIndustry(report);
 assert.equal(updated.industryDecision?.status,'matched');
 const live=reviewIndustry(data);assert.equal(live.status,'matched');assert.equal(updated.industryDecision.label,live.label);
 assert.equal(updated.overallScore,report.overallScore);
 assert.equal(updated.pageEvidence?.capturedAt,capturedAt);
 assert.equal(updated.sitePurpose?.capturedAt,capturedAt);
 assert.ok(MarketingReportSchema.safeParse(updated).success);
 assert.equal(reconcileStoredIndustry(updated).industryDecision?.status,'matched');
 const blocked={...report,industryDecision:{status:'review' as const,reason:'restricted' as const,sourceUrl:data.url,evidence:[]}};
 assert.equal(reconcileStoredIndustry(blocked).industryDecision?.status,'review');
});
test('a product plus delivery needs explicit cosmetics categories and a separate shop control',()=>{
 const beauty=input('Makeup, Skincare & Fragrance','Shop Now\nFree Shipping\nKorean Sunscreen');
 assert.equal(shopOverview(beauty)?.label,'화장품·뷰티용품 판매');
 assert.equal(shopOverview({...beauty,title:'Beauty'}),undefined);
 assert.equal(shopOverview({...beauty,bodyText:'Free Shipping\nKorean Sunscreen'}),undefined);
});
test('a first-party law firm must show distinct practice areas outside client copy',()=>{
 const data={...input('International Law Firm','Expertise\nAntitrust\nLitigation & Dispute Resolution'),description:'Advice for our clients.'};
 const decision=reviewIndustry(data);
 assert.equal(decision.status,'matched');
 assert.equal(decision.label,'법무법인·법률 서비스');
 assert.ok(decision.evidence.length>=3&&decision.evidence.every(row=>row.field!=='description'));
 assert.equal(overviewEvidence({...data,title:'Web design for a law firm'}),undefined);
 assert.equal(overviewEvidence({...data,bodyText:'Our clients\nAntitrust\nLitigation'}),undefined);
});
test('external credit ratings are not the issuer’s service',()=>{
 const data=input('한빛금융그룹','그룹 소개\n기업 지배구조\n신용등급\n한국신용정보\n한국기업평가');
 const decision=reviewIndustry(data);
 assert.equal(decision.status,'matched');
 assert.equal(decision.label,'기업집단·복수 사업');
 assert.ok(decision.evidence.every(row=>!/신용|평가/.test(row.text)));
 assert.equal(overviewEvidence({...data,bodyText:'신용등급\n주주구성\n한국기업평가'}),undefined);
});
test('diversified industrial manufacturers are not construction contractors',()=>{
 const data=input('Industrial Group','Product segments\nMining\nEarthmoving\nAerospace\nTower cranes');
 assert.equal(overviewEvidence(data)?.label,'기업집단·복수 사업');
 assert.equal(overviewEvidence({...data,bodyText:'Product segments\nMining\nEarthmoving'}),undefined);
});
test('grocery departments with fulfillment identify food retail',()=>{
 const data=input('Shop Groceries','Grocery Pickup & Delivery\nFresh Produce\nMeat & Seafood\nDairy & Eggs');
 const decision=reviewIndustry(data);
 assert.equal(decision.status,'matched');
 assert.equal(decision.label,'식품·음료 판매');
 assert.equal(analyzeWebsitePurpose({...data,industryDecision:decision}).goal.key,'purchase');
 assert.equal(shopOverview({...data,bodyText:'Fresh Produce\nMeat & Seafood\nDairy & Eggs'}),undefined);
});
test('legal service menus exclude promotional claims and client progress feeds',()=>{
 const data=input('가온 법률사무소','빠른 상담\n개인회생 · 파산\n실시간 상담 접수 현황\n고객님이 상담을 신청했습니다.');
 const d=overviewEvidence(data);
 assert.equal(d?.label,'법무법인·법률 서비스');
 assert.ok(d?.evidence.every(v=>!v.text.includes('고객님')));
 assert.equal(overviewEvidence({...data,bodyText:'실시간 상담 접수 현황\n고객님이 상담을 신청했습니다.'}),undefined);
});
test('a group subsidiary names its own products, not its customers’ sectors',()=>{
 const data={...input('새빛전자','기업정보\n사업분야\nTechnology\nAerospace\n네트워크 장비용 PCB\n항공산업용 PCB'),description:'새빛그룹 계열사, 전자(PCB) 제조업체'};
 assert.equal(overviewEvidence(data)?.label,'전자부품·회로기판');
 assert.equal(overviewEvidence({...data,bodyText:'기업정보\n사업분야\nTechnology\nAerospace'}),undefined);
});
test('a copied description cannot become its own corroborating source',async()=>{
 const {companyDecision}=await import('../lib/companyEvidence');
 const data={...input('Example','About us'),description:'We develop semiconductor technology and supply semiconductor solutions for industrial applications.'};
 const single=companyDecision(data);
 assert.ok(!single||new Set(single.evidence.map(row=>row.text)).size>=2);
 const result=reviewIndustry({...data,bodyText:'Products\nSensors\nRegulators'});
 assert.equal(result.status,'matched');
 assert.equal(result.label,'반도체 설계·소자');
 assert.ok(new Set(result.evidence.map(row=>row.text)).size>=2);
});
