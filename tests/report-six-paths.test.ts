import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {serviceReviewReport} from './fixtures/service-review-report';
import {readingFocus,reportSiteLabel} from '../lib/reportReadingFocus';
import {buildSourceLibrary,buildContentFacets,type SourceLibrary} from '../lib/reportContent';
import {nextUnvisited} from '../lib/reportReadingMap';
import {buildExecutionPlan} from '../lib/reportExecution';
import {reportForPresentation} from '../lib/reportPresentation';
import {guideTopic} from '../lib/siteGuidebook';
import {MANUAL_SEO_TOPICS,legacyIconStep,OFFICIAL_SEO_VERSION} from '../lib/officialSeoKnowledge';
import SiteContentOverview from '../components/report/SiteContentOverview';
import DiagnosisChecklist from '../components/DiagnosisChecklist';
import type {MarketingReport} from '../lib/reportSchema';

function capture(title:string,description:string,lines:[string,string][]){
 const report:MarketingReport=serviceReviewReport();
 const p=report.pageEvidence!;
 report.industryDecision={status:'review',reason:'insufficient',sourceUrl:report.url,evidence:[]};
 report.sitePurpose=undefined;
 report.meta!.siteName=new URL(report.url).hostname;
 p.title=title;p.description=description;p.h1=[];p.h2=[];p.bodyText=lines.map(v=>v[1]).join('\n');
 const library:SourceLibrary={...buildSourceLibrary(report),links:[],rawCount:lines.length,groups:lines.map(([heading,text],i)=>({
    id:'S'+(i+1),heading,text,chrome:false,truncated:false,linkIds:[],sourceUrl:report.url,kinds:['text'],occurrences:1
 }))};
 return {report,library};
}

test('product prices can guide the review without fabricating an industry or promoting payment notices',()=>{
 const {report,library}=capture('작은원두집','로스팅 안내',[
  ['결제','본 결제 창은 결제완료 후 자동으로 닫히며 결제 진행 중에 닫지 마세요.'],
  ['봄 원두','필터 원두 200g 제조일 2026.11.28 17,000원'],
  ['가을 원두','다크 로스팅 200g 제조일 2026.12.10 21,000원'],
 ]);
 const before=JSON.stringify(report),focus=readingFocus(report,library);
 assert.equal(reportSiteLabel(report),'작은원두집');assert.equal(focus,'shop');
 const facets=buildContentFacets(library,focus);
 assert.equal(facets.find(f=>f.id==='process')?.count,0);
 assert.equal(facets[0].count,2);
 const prices=facets.find(f=>f.id==='conditions')!;
 for(const e of prices.evidence){assert.ok(e.why.includes(e.term)&&e.text.includes(e.term));assert.match(e.term,/원/);}
 assert.equal(report.industryDecision?.status,'review');assert.equal(JSON.stringify(report),before);
 library.groups.splice(2,1);assert.equal(readingFocus(report,library),'general');
});

test('product details lead and reviews stay traceable under the reviews facet',()=>{
 const {report,library}=capture('샘플 문구','노트와 필기구',[
  ['상품후기','귀여운 상품이네요. 노트를 써보니 마음에 들어요.'],
  ['노트','판매가 12,000원 세트 구성품 3종'],
  ['펜','판매가 11,000원 구성품 2종'],['미니노트','판매가 3,000원 1개'],
  ['대형노트','판매가 7,000원 2개'],
 ]);
 const facets=buildContentFacets(library,readingFocus(report,library));
 assert.equal(facets[0].count,4);assert.equal(facets[0].evidence.length,3);
 assert.ok(facets[0].evidence.every(e=>e.id!=='S1'));
 assert.equal(facets.find(f=>f.id==='proof')!.evidence[0].id,'S1');
 const $=load(renderToStaticMarkup(React.createElement(SiteContentOverview,{report,sources:library})));
 assert.equal($('.source-route [data-page-model]').length,3);
 assert.match($('.content-evidence-heading').text(),/관련 문구 4개 중 대표 근거 3개/);
 assert.equal($('.source-facet-caption button').length,3);
 assert.equal($('.content-evidence-quotes a').attr('href'),'#report-source-'+facets[0].evidence[0].id);
 assert.equal($('.content-evidence-quotes p').text(),facets[0].evidence[0].text);
});

test('mixed checkout uses order and shipping, without falling back to a consultation example',()=>{
 const {report,library}=capture('생활몰','생활용품',[['이용안내','제품 배송과 교환 절차 안내'],['제품','구성품을 확인하세요.']]);
 report.industryDecision=undefined;
 const purpose=serviceReviewReport().sitePurpose!;
 report.sitePurpose={...purpose,kind:'mixed',goal:{...purpose.goal,key:'purchase'}};
 assert.equal(readingFocus(report,library),'shop');
 const $=load(renderToStaticMarkup(React.createElement(SiteContentOverview,{report,sources:library})));
 assert.match($.text(),/배송·교환/);assert.doesNotMatch($.text(),/이용·신청 흐름|서비스·주제|상품·서비스 소개/);
});

test('a service title is separated from a corroborated brand and an embedded business syllable is not an offer',()=>{
 const {report,library}=capture('통합 업무 솔루션 | 새이름','새이름은 근태관리와 전자결재를 돕습니다.',[
  ['고객사례','인사업무에 필요한 제품이라 생각합니다.'],
  ['제품 소개','근태관리와 전자결재를 연결합니다.'],
 ]);
 report.meta!.siteName='통합 업무 솔루션';
 assert.equal(reportSiteLabel(report),'새이름');
 assert.equal(readingFocus(report,library),'solution');
 const facets=buildContentFacets(library,'solution');assert.equal(facets[0].evidence[0].id,'S2');
 assert.ok(facets.find(f=>f.id==='proof')!.evidence.some(e=>e.id==='S1'));
 assert.notEqual(buildContentFacets(library)[0].evidence[0]?.id,'S1');
 report.pageEvidence!.finalUrl='https://unrelated.invalid/';
 assert.equal(reportSiteLabel(report),'통합 업무 솔루션');assert.equal(readingFocus(report,library),'general');
});

test('press reports about one donation cannot serve as instructions to donate',()=>{
 const {report,library}=capture('예시재단','참여와 나눔',[['공지사항','[보도자료] 3년간 2천만 원 기부']]);
 assert.equal(readingFocus(report,library),'general');
 library.groups.push({...library.groups[0],id:'S2',heading:'참여 방법',text:'지역 교육 지원사업에 정기 기부하기'});
 assert.equal(readingFocus(report,library),'giving');
 for(const facet of buildContentFacets(library,'giving'))assert.ok(facet.evidence.every(e=>e.id!=='S1'));
 assert.equal(buildContentFacets(library,'giving').find(f=>f.id==='process')!.evidence[0].id,'S2');
});

test('a course separates the applicant and tuition from product checkout',()=>{
 const {report,library}=capture('예시 교육','전문 과정',[['과정 소개','수강 대상은 실무 입문자입니다.'],['교육비','교육비는 130,000원입니다.']]);
 report.industryDecision=undefined;report.sitePurpose={...serviceReviewReport().sitePurpose!,kind:'education'};
 const focus=readingFocus(report,library);
 assert.equal(focus,'course');
 const facets=buildContentFacets(library,focus);
 assert.equal(facets.find(f=>f.id==='conditions')?.label,'일정·비용');
 assert.equal(facets.find(f=>f.id==='audience')?.count,1);
 assert.equal(facets.find(f=>f.id==='process')?.count,0);
});

test('task links point to the original row even when the checklist is sorted or non-applicable items exist',()=>{
 const report:MarketingReport=serviceReviewReport();
 const base=report.checklist![0];
 report.checklist=[{...base,id:'a',label:'일반',status:'pass'},{...base,id:'b',label:'이미지 확인',status:'fail'}];
 const plan=buildExecutionPlan(report);
 const target=plan.tasks.find(t=>t.title==='이미지 확인')!.evidenceAnchor;
 assert.equal(target,'report-check-row-2');
 const $=load(renderToStaticMarkup(React.createElement(DiagnosisChecklist,{checklist:report.checklist})));
 assert.equal($('#'+target+' h4').text(),'이미지 확인');
 assert.equal(guideTopic('이미지 ALT 누락으로 인한 접근성 문제'),'image');
 assert.equal(guideTopic('네이버 파비콘 명시 주소'),'favicon');
});

test('a saved icon count survives a manual recheck without retaining superseded absolute-address guidance',()=>{
 const report:MarketingReport=serviceReviewReport();
 const original=MANUAL_SEO_TOPICS.find(t=>t.topic==='images')!;
 const steps=[...original.steps.slice(0,2),legacyIconStep];
 report.officialSeoAudit={mode:'diagnosis',version:1,catalogVersion:OFFICIAL_SEO_VERSION,targetUrl:report.url,checks:[
   {id:'naver-favicon',title:'네이버 파비콘 명시 주소',engines:['naver'],topic:'images',status:'action',evidence:'head 파비콘 1개 · 절대 HTTP(S) 주소 아님 1개',interpretation:'네이버 가이드의 절대 href 요건을 확인합니다.',steps,completion:original.completion}]};
 const fresh=reportForPresentation(report).officialSeoAudit!.checks[0];
 assert.equal(fresh.status,'manual');assert.equal(fresh.evidence,report.officialSeoAudit.checks[0].evidence);
 assert.match(fresh.steps[0],/파비콘/);assert.doesNotMatch(fresh.steps.join(''),/절대 href/);
 assert.equal(report.officialSeoAudit.checks[0].status,'action');
});

test('continue reading wraps to skipped sections, ignoring already visited sections',()=>{
 assert.equal(nextUnvisited(['a','b','c'],'c',['a','c']),'b');
 assert.equal(nextUnvisited(['a','b','c'],'a',['a','c']),'b');
 assert.equal(nextUnvisited(['a','b'],'report-top',[]),'a');
 assert.equal(nextUnvisited(['a','b'],'b',['a','b']),undefined);
});
