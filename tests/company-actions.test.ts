import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {companyDecision} from '../lib/companyEvidence';
import {companyFields} from '../lib/companyFields';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {buildCompetitionScope} from '../lib/competitionScope';
import {pageActions} from '../lib/pageActions';
import {MarketingReportSchema} from '../lib/reportSchema';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {captureBusinessLinks} from '../lib/businessResearch';
import ReportIndustryEvidence from '../components/report/ReportIndustryEvidence';
import {fixture} from './fixtures/report';
const url='https://example.org/';
const capturedAt='2026-12-15T14:00:00.000Z';
const base={url,finalUrl:url,title:'미래산업',description:'',h1:[],h2:[],bodyText:'회사소개\n제품소개\n',ctaButtons:['채용 문의','IR 문의','투자자 문의','제품 문의']};
const steel={...base,title:'대한스틸',h1:['철강의 미래를 만듭니다'],description:'열연강판과 냉연강판을 생산하는 철강 전문기업입니다.',bodyText:base.bodyText+'열연\n냉연\n후판'};
const list=[
 [steel,'철강·금속 가공'],
 [{...base,title:'한빛건설',bodyText:base.bodyText+'토목사업\n도로·교량\n건축사업'},'건설·토목'],
 [{...base,title:'바다제약',description:'전문의약품과 일반의약품을 생산하는 제약회사입니다.',bodyText:base.bodyText+'신약 연구개발\n전문의약품'},'제약·바이오'],
 [{...base,title:'광통신 부품 전문기업',bodyText:base.bodyText+'광모듈\nOptical transceiver'},'광학·통신 부품'],
 [{...base,title:'디지털 장비',description:'의료기기 제조 전문기업입니다.',bodyText:base.bodyText+'영상진단 장비\n의료기기 안내'},'의료기기·진단 장비'],
] as const;
for(const [input,label] of list)test('corporate offering and goal · '+label,()=>{
 const industryDecision=reviewIndustry(input);
 assert.equal(industryDecision.status,'matched');
 assert.equal(industryDecision.label,label);
 assert.ok(industryDecision.evidence.length>=2);
 assert.ok(industryDecision.evidence.every(e=>e.url===url));
 const data={...input,industryDecision},purpose=analyzeWebsitePurpose(data);
 assert.equal(purpose.kind,'organization');
 assert.equal(purpose.label,label);
 assert.deepEqual(purpose.goal.evidence.map(e=>e.text),['제품 문의']);
 assert.equal(buildCompetitionScope(data).label,label);
 assert.equal(analyzeWebsitePurpose({...data,ctaButtons:['IR 문의','입사 문의']}).goal.observed,false);
});
test('no evidence from a domain, client list, denied page, repeated tag, unrelated source or editorial',()=>{
 const example={...base,title:'광통신 부품',bodyText:'광통신 부품'};
 for(const page of [
   {...base,url:'https://steel.org/',finalUrl:'https://steel.org/'},
   {...base,bodyText:'회사소개\n고객사\n철강 생산 전문기업\n스테인리스 강판\n열연'},
   {...steel,collectionNotice:'수집 제한'},
   {...steel,finalUrl:'https://elsewhere.org/'},
   {...steel,finalUrl:url+'blog/story'},
   {...steel,title:'철강 전문기업 가이드',bodyText:'장바구니 담기'},
   {...base,description:'의료기기 제조를 하지 않습니다.'}, example,
 ])assert.equal(companyDecision(page),undefined);
 assert.equal(new Set(companyFields.map(c=>c.id)).size,companyFields.length);
 assert.deepEqual(captureBusinessLinks('<a href="/p">주요 제품</a><a href="/about">기업 개요</a><a href="/login">주요 제품</a>',url),[url+'p',url+'about']);
});
test('four distinct groups, actionable findings, safe reuse of archived evidence',()=>{
 const prior=MarketingReportSchema.parse({...fixture,url,sitePurpose:undefined,siteDiagnostics:undefined,industryDecision:{status:'review',reason:'insufficient',sourceUrl:url,evidence:[]},
  pageEvidence:{...steel,version:1,requestedUrl:url,capturedAt,bodyTruncated:false,ctaButtons:['더 보기','제품 문의']}});
 const view=reconcileStoredIndustry(prior);
 assert.equal(view.industryDecision?.status,'matched');assert.equal(view.sitePurpose?.kind,'organization');
 assert.equal(view.overallScore,prior.overallScore);assert.equal(view.sitePurpose.capturedAt,capturedAt);
 assert.equal(view,reconcileStoredIndustry(view));MarketingReportSchema.parse(view);
 const original=JSON.stringify(view),rows=pageActions(view);
 assert.equal(rows.length,20);assert.equal(new Set(rows.map(x=>x.id)).size,20);
 const groups=new Set(rows.map(r=>r.group));assert.equal(groups.size,4);
 for(const group of groups)assert.equal(rows.filter(x=>x.group===group).length,5);
 assert.equal(rows.find(x=>x.id==='labels')?.state,'check');
 assert.equal(rows.find(x=>x.id==='index')?.state,'manual');
 assert.equal(JSON.stringify(view),original);
 assert.deepEqual(pageActions({...view,url:'https://unrelated.net/'}),[]);
 assert.deepEqual(pageActions({...view,industryDecision:{status:'review',sourceUrl:url,evidence:[],reason:'restricted'}}),[]);
 assert.match(renderToStaticMarkup(createElement(ReportIndustryEvidence,{report:view})),/페이지 개선 체크리스트/);
});

test('an equipment supplier is not a research client, and a founding year is not a startup offer',()=>{
 const supplier={...base,description:'혁신적인 의료장비를 제조, 판매하는 회사로서 국내 제약회사와 협력합니다.',bodyText:base.bodyText+'신약개발 연구소와 공동 연구를 진행합니다.\n의료장비\n영상진단'};
 const decision=reviewIndustry(supplier);
 assert.equal(decision.status,'matched');assert.equal(decision.label,'의료기기·진단 장비');
 const archive={...base,title:'한빛제약',description:'1983년 창업 이래 전문의약품과 일반의약품을 생산하는 제약회사입니다.',bodyText:base.bodyText+'창업회장 인사말\n창업정신\n일반의약품'};
 assert.notEqual(analyzeWebsitePurpose(archive).sector?.id,'startup');
 const result=reviewIndustry(archive);
 assert.equal(result.status,'matched');assert.equal(result.label,'제약·바이오');
});
