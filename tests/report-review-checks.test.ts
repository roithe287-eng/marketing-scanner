import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {visitKey} from '../lib/reportReadingMap';
import {reportReviewChecks,readReviewed} from '../lib/reportReviewChecks';
import {buildReportInsights} from '../lib/reportInsights';
import {buildExecutionPlan,buildPageEdits} from '../lib/reportExecution';
import {reportForPresentation} from '../lib/reportPresentation';
import ReportLayout from '../components/report/ReportLayout';
import ReportReviewChecks from '../components/report/ReportReviewChecks';
import {serviceReviewReport} from './fixtures/service-review-report';
import {fixture} from './fixtures/report';

test('each manual review link opens a real section, including when some scan data is absent',t=>{
  const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
  for(const stored of [serviceReviewReport(),fixture]){
    const report=reportForPresentation(stored);
    const data=buildReportInsights(report);
    const checks=reportReviewChecks(report,data,buildExecutionPlan(report,data).first.length,buildPageEdits(report));
    const $=load(renderToStaticMarkup(React.createElement(ReportLayout,{report})));
    const panel=load(renderToStaticMarkup(React.createElement(ReportReviewChecks,{
      checks,current:checks[0].panel,open:true,storageKey:'test',onToggle:()=>{},toggleRef:React.createRef<HTMLButtonElement>()
    })));
    assert.ok(checks.length<=6&&checks.length>=2);
    assert.equal(panel('input[type=checkbox]').length,checks.length);
    assert.equal(panel('input[checked]').length,0);
    assert.equal(panel('a[aria-current=location]').length,1);
    for(const {panel:id} of checks){
      assert.equal(panel('a[href="#'+id+'"]').length,1);
      assert.equal($('#'+id+'[data-report-panel]').length,1);
    }
    assert.equal(checks.some(c=>c.panel.endsWith('competition-pages')),data.competitorCount>0);
    assert.ok(!reportReviewChecks(report,data,1,[],true).some(c=>c.panel.endsWith('competition-pages')));
  }
});

test('unverifiable or repeated AI results do not count as uncited answers',()=>{
  const report=structuredClone(fixture);
  const rows=report.llmCitationTest!.results;
  rows.push({...rows[0],question:'제외할 질문',status:'timeout'});
  const value=()=>reportReviewChecks(report,buildReportInsights(report),0,[]).find(c=>c.panel.endsWith('geo-observations'))?.detail;
  assert.equal(value(),'자사 인용 0/1건');
  rows[0].cited=true;
  assert.equal(value(),'자사 인용 1/1건');
  rows.push({...rows[0]});
  assert.equal(value(),'인용 판정 불가');
});

test('review state is independent from visits and restores only distinct, available sections',()=>{
  const id='test.example|scan-1';
  assert.notEqual(visitKey(id,'reviewed'),visitKey(id));
  assert.notEqual(visitKey(id,'reviewed'),visitKey('test.example|scan-2','reviewed'));
  assert.ok(!visitKey(id,'reviewed').includes('test.example'));
  const checks=reportReviewChecks(fixture,buildReportInsights(fixture),0,[]);
  const key=checks[0].panel;
  assert.deepEqual(readReviewed(JSON.stringify([key,'other',key]),checks),[key]);
  for(const raw of [null,'{','"text"','{}','[null]'])assert.deepEqual(readReviewed(raw,checks),[]);
});
