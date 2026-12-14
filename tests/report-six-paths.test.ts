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
import {reportForPresentation,spaceTopicCaption} from '../lib/reportPresentation';
import {guideTopic} from '../lib/siteGuidebook';
import {MANUAL_SEO_TOPICS,legacyIconStep,OFFICIAL_SEO_VERSION} from '../lib/officialSeoKnowledge';
import SiteContentOverview from '../components/report/SiteContentOverview';
import {TodayWork} from '../components/report/ExecutionWorkflow';
import WebsitePurposePanel from '../components/report/WebsitePurposePanel';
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
 for(const e of facets[0].evidence){assert.equal(e.highlights.length,2);assert.ok(e.highlights.every(value=>e.text.includes(value)&&e.why.includes(value)));}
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

test('starred and pseudonymous delivery reviews never substantiate shipping or payment policy',()=>{
 const {library}=capture('생활몰','생활용품',[
  ['이용자 이야기','정기배송으로 할인된 가격이에요 ★★★★★ 정기배송 4회차 김*리님'],
  ['소감','주문하기 좋아요 정기배송 12회차 이*희님'],
  ['구독 소개','매달 필요한 정기배송 용품을 소개합니다.'],
  ['수령일','정기 배송 주기는 다음 회차부터 변경할 수 있습니다.'],
  ['신청','정기배송 신청 후 옵션을 선택하세요.']
 ]);
 const facets=buildContentFacets(library,'shop');
 assert.deepEqual(facets.find(f=>f.id==='support')!.evidence.map(e=>e.id),['S4']);
 assert.deepEqual(facets.find(f=>f.id==='process')!.evidence.map(e=>e.id),['S5']);
 assert.equal(facets.find(f=>f.id==='conditions')!.count,0);
 assert.equal(facets.find(f=>f.id==='proof')!.count,2);
});
test('pricing excludes operational periods and course outcomes exclude curriculum copy',()=>{
 const {library}=capture('교육 관련 서비스','대표 문구',[
  ['센터 운영','고객의 문의가 많은 기간에 맞춰 상담사 일정을 조정합니다.'],
  ['체험 안내','결제 수단 등록 없이 14일 무료체험이 가능합니다.'],
  ['교육 과정','실습 프로젝트로 문제를 해결하고 선생님의 피드백을 받습니다.'],
  ['수료 작품','수강생 프로젝트 발표에 초대합니다.'],
 ]);
 const price=buildContentFacets(library,'solution').find(f=>f.id==='conditions')!;
 assert.equal(price.count,1);assert.equal(price.evidence[0].id,'S2');
 const alumni=buildContentFacets(library,'course').find(f=>f.id==='proof')!;
 assert.equal(alumni.count,1);assert.equal(alumni.evidence[0].id,'S4');
});
test('an internal action link is scoped to its label, donor events and external routes are excluded',()=>{
 const {report,library}=capture('나눔재단','기부자와 함께하는 모금회',[
  ['행사','기부자 초청행사에 참석해주신 분들께 감사드립니다.'],
  ['상단 메뉴','정기 기부하기'],['상단 메뉴','일시 기부하기'],['안내문','기부금 영수증 발급 안내']
 ]);
 for(const i of [1,2]){const item=library.groups[i];item.kinds=['cta'];item.chrome=true;item.linkIds=['L'+i];
   library.links.push({id:'L'+i,url:i===1?new URL('/support',report.url).href:'https://unrelated.invalid/donate',labels:[item.text],category:i===1?'action':'external',occurrences:1});}
 assert.equal(readingFocus(report,library),'giving');
 const result=buildContentFacets(library,'giving'),step=result.find(f=>f.id==='process')!;
 assert.equal(step.count,1);assert.equal(step.evidence[0].id,'S2');
 assert.equal(step.evidence[0].routeOnly,true);assert.match(step.why,/링크.*작동 여부/);
 assert.ok(result.every(f=>f.id==='process'||!f.evidence.some(e=>e.routeOnly)));
 assert.equal(result.find(f=>f.id==='support')!.evidence[0].id,'S4');
});

test('a selection criterion keeps compound roast names intact and ignores generic recommendations',()=>{
 const {library}=capture('브랜드','상품 모음',[
  ['식품','브랜드가 추천하는 상품을 만나보세요.'],
  ['상품','드립백 세트 [중강배전] 15,000원'],
  ['상품','첫 구매를 위한 중약배전 블렌드 18,000원']
 ]);
 const options=buildContentFacets(library,'shop').find(f=>f.id==='audience')!;
 assert.equal(options.count,2);
 assert.deepEqual(options.evidence.map(e=>e.term).sort(),['중강배전','중약배전']);
});

test('English category and Korean description have a space without editing cited wording',()=>{
 const raw='NOTEBOOK가벼운 휴대용 노트',term='NOTEBOOK 가벼운 휴대용 노트';
 assert.equal(spaceTopicCaption(raw),term);
 assert.equal(spaceTopicCaption('PETHROOM페스룸'), 'PETHROOM페스룸');
 assert.equal(spaceTopicCaption('AI개발자 과정'), 'AI개발자 과정');
 const report:MarketingReport=serviceReviewReport(),plan=report.answerContentPlan!;
 const q=plan.questions[0];q.question=raw+' 선택 기준은 무엇인가요?';q.template=raw+' 설명';q.draft=raw;
 plan.primaryKeyword!.term=raw;
 const shown=reportForPresentation(report).answerContentPlan!;
 assert.equal(shown.primaryKeyword!.term,term);assert.equal(shown.questions[0].question,term+' 선택 기준은 무엇인가요?');
 assert.equal(shown.questions[0].draft,raw);assert.equal(plan.primaryKeyword!.term,raw);
 assert.deepEqual(shown.primaryKeyword!.evidence,plan.primaryKeyword!.evidence);
});

test('missing direct evidence links to the criterion and labels related text as a comparison',()=>{
 const report:MarketingReport=serviceReviewReport(),purpose=report.sitePurpose!;
 purpose.checks=[{id:'audience',label:'대상과 제공 가치',status:'review',guide:'대상을 대조하세요.',evidence:[]}];
 const plan=buildExecutionPlan(report),entry=plan.tasks.find(t=>t.id==='purpose-audience')!;
 assert.equal(entry.criteriaOnly,true);
 const $=load(renderToStaticMarkup(React.createElement(TodayWork,{plan:{...plan,first:[{...entry,related:[{title:entry.title,anchor:entry.anchor}]}]}})));
 assert.equal($('.priority-proof a').attr('href'),'#report-purpose-check-1');
 assert.match($('.priority-proof a').text(),/확인 기준 보기/);
 const section=(count:number)=>load(renderToStaticMarkup(React.createElement(WebsitePurposePanel,{purpose,facets:[{id:'offer',label:'교육 과정',count}]})));
 assert.equal(section(0)('.purpose-compare a').length,0);
 assert.equal(section(2)('.purpose-compare a').attr('href'),'#report-facet-offer');
 const view=load(renderToStaticMarkup(React.createElement(SiteContentOverview,{report})));
 assert.equal(view('#report-facet-offer[data-report-tab=true]').length,1);
});
