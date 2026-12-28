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
import {serviceQuestions,recheckServiceEvidence} from '../lib/serviceQuestionEvidence';
import {buildAnswerContentPlan} from '../lib/answerContent';
import {reportForPresentation} from '../lib/reportPresentation';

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

test('consultation audience, topic scope and further validation are not operational evidence for unrelated questions',()=>{
  const audience='광고를 맡길 기업 담당자와 운영팀이 상담할 수 있습니다.';
  const more='현재 자료와 추가 검증할 내용을 구분합니다.';
  const scope='고객과 협의한 업무 범위에 포함됩니다.';
  const process='상담 신청 후 자료를 검토하고 일정을 확정합니다.';
  const change='계약 해지와 일정 변경은 전날까지 신청하세요.';
  const proof='마지막 수정일과 담당 부서를 각 사례에 표시합니다.';
  const comparison='운영 매체와 소재 수량에 따라 수수료가 달라집니다.';
  const title='브랜드 마케팅 광고대행';
  const data={...answerPage,title,description:title+'의 서비스 안내',h1:[title],h2:[],bodyText:[audience,more,scope,process,change,proof,comparison].join('\n')};
  const plan=buildAnswerContentPlan(data);
  for(const [intent,expected] of Object.entries({process,care:change,proof,choice:comparison})){
    const row=plan.questions.find(q=>q.intent===intent)!;
    assert.ok(row, intent);
    assert.ok(row.evidence.some(e=>e.text===expected),intent+' '+row.draft);
    assert.ok(row.evidence.every(e=>![audience,more,scope].includes(e.text)));
  }
  assert.equal(serviceQuestions.care.match.test('추가 제작비와 문의 전화는 별개입니다.'),false);
  assert.equal(serviceQuestions.process.match.test('상담 전문가와 기업 담당자'),false);
});
test('an archived change-policy question with only an incidental match falls back to missing fields in the report and export',()=>{
  const report=serviceReviewReport();
  const q=report.answerContentPlan.questions.find(q=>q.intent==='care')!;
  const incidental='기존 자료와 추가 검증이 필요한 내용을 구분합니다.';
  q.evidence=[{kind:'body',text:incidental,location:'본문',id:'p311'}];
  q.draft=incidental;q.status='partial';
  const before=JSON.stringify(report);
  const updated=reportForPresentation(report);
  const row=updated.answerContentPlan!.questions.find(r=>r.id===q.id)!;
  assert.equal(row.status,'review');assert.equal(row.draft,'');assert.deepEqual(row.evidence,[]);
  assert.ok(!briefingQuestions(updated).some(r=>r.excerpt===incidental));
  assert.ok(!buildReportDocument(report).some(b=>b.text.includes(incidental)));
  assert.equal(JSON.stringify(report),before);
  assert.equal(recheckServiceEvidence(updated.answerContentPlan!),updated.answerContentPlan);
});
