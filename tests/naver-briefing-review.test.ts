import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {briefingQuestions,briefingTarget,briefingNotice,briefingLink,briefCounts,changeTrial,newTrial,trialSummary} from '../lib/naverBriefingReview';
import NaverBriefingPanel from '../components/report/NaverBriefingPanel';
import {buildReportDocument} from '../lib/reportDocument';
import {serviceReviewReport} from './fixtures/service-review-report';
import {answerPage,answerPlan} from './fixtures/answer-content';
import {fixture} from './fixtures/report';

test('query links encode only a visible question on the fixed origin and reject addresses and identifiers',()=>{
  const q='서울 & 부산 #수업 + 가격은?';
  const dest=new URL(briefingLink(q)!);
  assert.equal(dest.origin+dest.pathname,'https://search.naver.com/search.naver');
  assert.deepEqual([...dest.searchParams],[['query',q]]);
  assert.equal(dest.hash,'');
  for(const invalid of ['  ','<b>신청</b>','https://example.com/a','x@example.org','부산 010-1234-5678','/r/private12','a'.repeat(161)])
    assert.equal(briefingLink(invalid),null,invalid);
});

test('only matching own-page evidence is attached to questions, without AI or third-party answer text',()=>{
  const report={...fixture,url:answerPage.url,answerContentPlan:answerPlan()};
  const items=briefingQuestions(report);
  assert.equal(items.length,3);
  assert.match(items[0].excerpt!,/15영업일/);
  assert.equal(items[1].anchor,'answer-questions-2');
  assert.ok(!JSON.stringify(items).includes('접혀 있어도 포함될 전체 답변'));
  report.answerContentPlan.questions[0].evidence.forEach(e=>e.url='https://other.example.com.evil.test/');
  assert.equal(briefingQuestions(report)[0].excerpt,undefined);
  report.answerContentPlan.questions.push(report.answerContentPlan.questions[1]);
  assert.equal(briefingQuestions(report).length,3);
  assert.ok(!briefingQuestions({...report,url:'https://mismatch.test'}).some(q=>q.anchor));
  assert.equal(briefingTarget({...report,url:'https://blog.naver.com/seller/123'}),'blog.naver.com/seller');
  assert.equal(briefingTarget({...report,url:'https://blog.naver.com/'}),'');
});

test('no requests on render, recipient and PDF keep guidance but no personal observations or outbound queries',t=>{
  const net=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')});
  const report=serviceReviewReport(),before=JSON.stringify(report);
  for(const canReview of [false,true]){
    const $=load(renderToStaticMarkup(React.createElement(NaverBriefingPanel,{report,canReview})));
    assert.ok($.text().includes(briefingNotice));
    assert.equal($('.nb-trials').length,Number(canReview));
    assert.equal($('a[href*="search.naver.com"]').length,Number(canReview));
    assert.equal($('.nb-evidence [href="#answer-questions-1"]').length,1);
    assert.doesNotMatch($.text(),/0%|기록 복사|자사 출처 있음/);
  }
  const pdf=buildReportDocument(report);
  assert.ok(pdf.some(row=>row.text===briefingNotice));
  assert.ok(!pdf.some(row=>row.href?.includes('search.naver.com')||row.text.includes('직접 확인 기록')));
  assert.equal(JSON.stringify(report),before);
  assert.equal(net.mock.callCount(),0);
});

test('a missing, failed or pending briefing never counts as a negative finding',()=>{
  const now=new Date('2026-12-28T15:20:00.000Z');
  const first=changeTrial(newTrial(),'display','shown',now);
  const mention=changeTrial(first,'brand','yes',now);
  const own=changeTrial(first,'source','yes',now);
  const other=changeTrial(mention,'source','no',now);
  const absent=changeTrial(other,'display','absent',now);
  const failed=changeTrial(own,'display','failed',now);
  assert.deepEqual(briefCounts([absent,failed,newTrial()]),{shown:0,brand:'미확인',source:'미확인',absent:1,failed:1});
  assert.deepEqual(briefCounts([other,own,absent]),{shown:2,brand:'1 / 1회',source:'1 / 2회',absent:1,failed:0});
  assert.equal(changeTrial(absent,'source','yes',now).source,'unknown');
  assert.deepEqual(changeTrial(other,'display','pending',now),newTrial());
  const copied=trialSummary('고객 질문','example.com',[other,absent,newTrial()]);
  assert.match(copied,/2026-12-29 00:20/);
  assert.match(copied,/브랜드 언급 있음 · 자사 출처 없음/);
  assert.doesNotMatch(copied,/3회|%/);
});
