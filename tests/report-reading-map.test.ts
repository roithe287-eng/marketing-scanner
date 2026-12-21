import {visibleReturnAnchor} from '../lib/reportReadingMap';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {activeRow,companyTerms,visitKey} from '../lib/reportReadingMap';
import {buildExecutionPlan} from '../lib/reportExecution';
import {reportForPresentation} from '../lib/reportPresentation';
import {MANUAL_SEO_TOPICS,OFFICIAL_SEO_VERSION} from '../lib/officialSeoKnowledge';
import {TodayWork} from '../components/report/ExecutionWorkflow';
import {reportTextChanged} from '../components/report/ReportNameAccent';
import AnswerContentPanel from '../components/report/AnswerContentPanel';
import {answerPlan} from './fixtures/answer-content';
import {serviceReviewReport} from './fixtures/service-review-report';

test('row selection follows scroll and preserves the clicked column',()=>{
  const rows=[{id:'a',top:20},{id:'b',top:21},{id:'c',top:150}];
  assert.equal(activeRow(rows,19),undefined);
  assert.equal(activeRow(rows,118,'b'),'b');
  assert.equal(activeRow(rows,118,'c'),'a');
  assert.equal(activeRow(rows,166,'b'),'c');
});
test('business names include the location-free variant and per-scan storage is opaque',()=>{
  assert.deepEqual(companyTerms(['남천 예시한방병원','남천 예시한방병원','병원',undefined]),['남천 예시한방병원','예시한방병원']);
  assert.notEqual(visitKey('clinic.example.org|one'),visitKey('clinic.example.org|two'));
  assert.ok(!visitKey('clinic.example.org|one').includes('clinic.example.org'));
});
test('PDF progress skips company name rescans while concurrent report edits still refresh highlights',()=>{
  const $=load('<div class="report-toolbar"><div class="report-download"><p role="status"></p></div></div><nav class="reader-dock"><b></b></nav><article><h2></h2></article>');
  const element=(selector:string)=>({nodeType:1,closest:(rule:string)=>$(selector).closest(rule).get(0)}) as unknown as Element;
  const text=(selector:string)=>({target:{nodeType:3,parentElement:element(selector)} as Text});
  const progress=[{target:element('.report-download')},text('[role=status]'),text('.reader-dock b')];
  assert.equal(reportTextChanged(progress),false);
  assert.equal(reportTextChanged([...progress,text('article h2')]),true);
  assert.equal(reportTextChanged([{target:element('article')}]),true);
});
test('the first selected citation contains its own text, named source and link, or an explicit gap',()=>{
  const plan=answerPlan(),q=plan.questions[0];
  const render=()=>load(renderToStaticMarkup(React.createElement(AnswerContentPanel,{plan})))('#answer-questions-1');
  const panel=render();
  assert.equal(panel.find('.briefing-excerpt blockquote').text(),q.evidence[0].text);
  assert.equal(panel.find('.briefing-source-picker button').length,q.evidence.length);
  assert.ok(panel.find('.briefing-origin').text().includes(q.evidence[0].location));
  assert.equal(panel.find('.briefing-review-link li').length,q.missingFacts.length);
  q.draft='';q.evidence=[];
  assert.match(render().find('.briefing-gap').text(),/수집 원문이 없습니다/);
});
test('older generic H1 steps are corrected while original observations and custom instructions survive',()=>{
  const report=serviceReviewReport(),generic=MANUAL_SEO_TOPICS.find(t=>t.topic==='metadata')!;
  report.discoverability=undefined;report.criticalIssues=[];report.checklist=[];report.naverOptimization=undefined;
  report.officialSeoAudit={mode:'diagnosis',version:1,catalogVersion:OFFICIAL_SEO_VERSION,targetUrl:report.url,checks:[
    {id:'naver-h1',title:'네이버 H1 구조',engines:['naver'],topic:'metadata',status:'action',evidence:'H1 3개',interpretation:'제목 대조',steps:generic.steps,completion:generic.completion}
  ]};
  const before=JSON.stringify(report);
  const presented=reportForPresentation(report);
  const check=presented.officialSeoAudit!.checks[0];
  assert.equal(check.evidence,'H1 3개');assert.match(check.steps[0],/H1/);assert.doesNotMatch(check.steps[0],/description/);
  assert.equal(JSON.stringify(report),before);
  const plan=buildExecutionPlan(presented);
  const $=load(renderToStaticMarkup(React.createElement(TodayWork,{plan})));
  assert.match($('.priority-proof').text(),/H1 3개/);
  assert.ok($('.priority-proof a[href="#report-official-check-naver-h1"]').length);
  report.officialSeoAudit.checks[0].steps=['사용자 정의 작업'];
  assert.deepEqual(reportForPresentation(report).officialSeoAudit!.checks[0].steps,['사용자 정의 작업']);
});

test('the return banner preserves the exact visible source and ignores stale destinations',()=>{
  const box=(top:number,height=200)=>(id:string)=>id==='report-source-S23'?{top,height}:undefined;
  const hash='#report-source-S23';
  assert.equal(visibleReturnAnchor(hash,box(173),770),'report-source-S23');
  assert.equal(visibleReturnAnchor(hash,box(-8),770),undefined);
  assert.equal(visibleReturnAnchor(hash,box(800),770),undefined);
  assert.equal(visibleReturnAnchor(hash,box(100,0),770),undefined);
  assert.equal(visibleReturnAnchor('#report-source-S24',box(173),770),undefined);
  assert.equal(visibleReturnAnchor('#report-%fe',box(173),770),undefined);
});
