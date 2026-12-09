import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {reportForPresentation} from '../lib/reportPresentation';
import {richReport} from './fixtures/rich-report';
import ReportEvidenceGuide from '../components/report/ReportEvidenceGuide';

test('repeated observations share an explanation and destination while distinct reasons and unlinked fields remain visible',async()=>{
  const report={...await richReport(),integrity:{version:1 as const,checkedAt:new Date().toISOString(),note:'',warnings:[
    {field:'criticalIssues.0',message:'같은 사유'},
    {field:'criticalIssues.0.badExample',message:'같은 사유'},
    {field:'criticalIssues.0',message:'다른 사유'},
    {field:'productContext',message:'같은 사유'},
    {field:'olderField',message:'같은 사유'},
  ]}};
  const $=load(renderToStaticMarkup(React.createElement(ReportEvidenceGuide,{report})));
  assert.equal($('summary').text(),'원문 재확인 · 5개');
  assert.deepEqual($('.evidence-reason>p').map((_,e)=>$(e).text()).get(),['같은 사유','다른 사유']);
  assert.equal($('.evidence-reason').first().find('li').length,3);
  assert.equal($('.evidence-reason').first().find('a[href="#report-issue-0"] small').text(),'2건');
  assert.match($('.evidence-reason').first().text(),/상품·구매 화면의 수집 범위/);
  assert.equal($('.evidence-reason').last().find('a[href="#report-issue-0"]').length,1);
});

test('saved action labels remove the repeated review suffix without changing observed copy or the saved record',async()=>{
  const report=await richReport();
  const item={title:'CTA 문구·연결 확인 확인',steps:['원문 확인'],beforeExample:'원문 확인 확인',afterExample:'버튼 확인'};
  const saved={...report,quickWinsDetailed:[item]};
  const display=reportForPresentation(saved);
  assert.equal(display.quickWinsDetailed?.[0].title,'CTA 문구·연결 확인');
  assert.equal(display.quickWinsDetailed?.[0].beforeExample,item.beforeExample);
  assert.equal(saved.quickWinsDetailed[0].title,item.title);
});
