import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {keywordWindow} from '../lib/textWindow';
import {reviewIndustry} from '../lib/industryClassifier';
import {catalogIdentity} from '../lib/catalogIdentity';
import {industryOptions} from '../lib/industryOptions';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {MarketingReportSchema} from '../lib/reportSchema';
import {launchReview} from '../lib/launchReview';
import {pageActions} from '../lib/pageActions';
import {interfaceActions} from '../lib/interfaceActions';
import {captureInterfaceFacts} from '../lib/interfaceFacts';
import {buildExecutionPlan,buildPageEdits} from '../lib/reportExecution';
import {reportBriefs} from '../lib/scannerBrief';
import {previousSnapshot,compareSnapshot} from '../lib/reportChanges';
import {serviceReviewReport} from './fixtures/service-review-report';
import {fixture} from './fixtures/report';

test('keyword excerpts keep both cut edges valid when hydrated',()=>{
 for(const glyph of ['🥳','👨‍👩‍👧','👍🏽','é']){
   const sample='가'.repeat(25)+glyph+'다'.repeat(86-glyph.length)+'핵심'+'라'.repeat(330);
   assert.ok(keywordWindow(sample,'핵심').startsWith('…'+glyph));
   assert.ok(keywordWindow('가'.repeat(299)+glyph+'더','가').endsWith(glyph+'…'));
 }
 assert.equal(keywordWindow('원문\udc00🥳\ud800','원문'),'원문🥳');
});
const url='https://example.org/',capturedAt='2026-12-15T14:00:00.000Z';
const base={url,finalUrl:url,title:'한빛',h1:[],h2:[],description:'',ctaButtons:['제품 문의'],bodyText:'회사소개\n제품소개\n'};
const cases=[
 ['발전용 보일러 생산','HRSG\n발전 플랜트 기자재','발전·플랜트 기자재','냉난방·공조 설비'],
 ['보일러 제조','관류보일러\n진공온수보일러','산업용 보일러·열원 설비','냉난방·공조 설비'],
 ['줄자 생산 전문기업','줄자\n측정공구','측정공구·수공구 제조','기계 부품·구동 장치'],
 ['화장품과 생활화학 OEM','코스메틱\n생활화학','화장품·생활화학 위탁생산','화장품·뷰티 제품'],
] as const;
for(const [description,body,label,old] of cases)test('live and archived product evidence · '+label,()=>{
 const data={...base,description,bodyText:base.bodyText+body};
 const decision=reviewIndustry(data);
 assert.equal(decision.status,'matched');assert.equal(decision.label,label);
 assert.ok(decision.evidence.length>=3);
 const stored=MarketingReportSchema.parse({...fixture,url,siteDiagnostics:undefined,sitePurpose:undefined,
   industryDecision:{...decision,label:old},pageEvidence:{...data,version:1,requestedUrl:url,capturedAt,bodyTruncated:false}});
 const updated=reconcileStoredIndustry(stored);
 assert.equal(updated.industryDecision?.status,'matched');assert.equal(updated.industryDecision.label,label);
 assert.equal(updated.overallScore,stored.overallScore);assert.equal(updated.pageEvidence?.capturedAt,capturedAt);
 assert.equal(reconcileStoredIndustry(updated),updated);MarketingReportSchema.parse(updated);
 assert.equal(catalogIdentity({...data,finalUrl:'https://other.example.net/'}),undefined);
 assert.equal(catalogIdentity({...data,title:'고객사 제작사례'}),undefined);
 const weak=catalogIdentity({...data,bodyText:base.bodyText+body.split('\n')[0]});
 assert.ok(weak?.status!=='matched'||weak.label!==label);
});
test('outsourcing platform is not classified by clients’ catalogue items',()=>{
 const decision=reviewIndustry({...base,title:'IT 프로젝트 플랫폼',bodyText:'프로젝트 등록\n파트너스 찾기\n프로젝트 찾기\n의류 브랜드 회사소개\n패션 브랜드 제작'});
 assert.equal(decision.status,'matched');assert.equal(decision.label,'IT 외주·전문가 매칭');
});
const original=serviceReviewReport();
const report={...original,industryDecision:{status:'review' as const,reason:'insufficient' as const,sourceUrl:original.url,evidence:[]}};
test('suggestions never mutate the report or cross domains',()=>{
 const p={...report.pageEvidence!,title:'산업용보일러 전문업체',description:'',h1:[],h2:[],bodyText:''};
 const r={...report,pageEvidence:p,industryDecision:{status:'review',reason:'insufficient',sourceUrl:p.finalUrl,evidence:[]} as const};
 const copy={...r,industryDecision:{...r.industryDecision,evidence:[]}};
 assert.equal(industryOptions(copy)[0]?.label,'산업용 보일러·열원 설비');
 assert.equal(copy.industryDecision.status,'review');
 assert.deepEqual(industryOptions({...copy,url:'https://unrelated.example.net/'}),[]);
 assert.deepEqual(industryOptions({...copy,industryDecision:{...copy.industryDecision,reason:'restricted'}}),[]);
});
test('advertising checklist points to the exact editable task and owner',()=>{
 const rows=[...pageActions(report),...interfaceActions(report)];
 const stages=launchReview(rows),items=reportBriefs(buildExecutionPlan(report),buildPageEdits(report),rows);
 assert.equal(stages.length,3);
 for(const stage of stages){
   if(!stage.item)continue;
   const brief=items.find(v=>v.id==='page-'+stage.item!.id);
   assert.ok(brief);assert.equal(brief.role,stage.owner);assert.equal(brief.verify,stage.item.state==='manual');
 }
 assert.deepEqual(launchReview([]),[]);
});
test('interface comparison needs the same method, observation and unexpired capture',()=>{
 const page=report.pageEvidence!;
 const capture=(html:string)=>({...page,siteEditing:{...page.siteEditing!,interfaceFacts:captureInterfaceFacts(load(html),report.url)}});
 const old={...report,diagnosisMethod:'method',pageEvidence:{...capture('<h1>이전</h1>'),capturedAt:'2026-10-04T12:00:00.000Z'},
   sharedRetention:{reportId:'oldA123',createdAt:9000,expiresAt:15000}};
 const next={...old,sharedRetention:undefined,pageEvidence:{...capture('<meta name="viewport" content="width=device-width,user-scalable=no">'),capturedAt:'2026-10-06T12:00:00.000Z'}};
 const prior=previousSnapshot(old);
 assert.ok(prior.interfaceChecks.every(v=>Object.keys(v).length===2));
 const delta=compareSnapshot(next,prior,10000);
 assert.equal(delta?.screen.find(r=>r.id==='screen')?.group,'resolved');
 assert.equal(delta?.screen.find(r=>r.id==='zoom')?.group,'new');
 assert.deepEqual(compareSnapshot(next,{...prior,interfaceChecks:[]},10000)?.screen,[]);
 assert.equal(compareSnapshot(next,prior,15000),null);
 assert.equal(compareSnapshot({...next,diagnosisMethod:'changed'},prior,10000)?.screen.length??0,0);
});
test('an institution, group or product line is not a subsidiary or a client',()=>{
 const cases=[
  ['한빛그룹','그룹소개\n사업영역\n식품사업\n화학사업','기업집단·복수 사업'],
  ['Light Group','Business Highlights\nAffiliates\nInsurance','기업집단·복수 사업'],
  ['승용차 타이어','승용차\n타이어 찾기\n자전거\n로드바이크','타이어·산업용 고무'],
  ['브랜딩 전략','종합 마케팅 네트워크\n기업 홍보 캠페인','광고·마케팅 서비스'],
 ];
 for(const [title,bodyText,label] of cases){
   const d=reviewIndustry({...base,title,bodyText});
   assert.equal(d.status,'matched');assert.equal(d.label,label);
 }
 const publicUrl='https://example.go.kr/';
 assert.equal(reviewIndustry({...base,url:publicUrl,finalUrl:publicUrl,title:'지역정책 종합정보시스템',bodyText:'정책 사업\n관련 연구자료\n데이터 분석'}).status,'page_type');
 assert.equal(catalogIdentity({...base,title:'그룹 소개',bodyText:'주요제품\n식품사업'}),undefined);
});
