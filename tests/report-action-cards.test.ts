import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import {ChapterExpanded} from '../components/report/ReportChapter';
import {ExecutionBoard,TodayWork} from '../components/report/ExecutionWorkflow';
import GrowthPlanPanel from '../components/report/GrowthPlanPanel';
import {buildExecutionPlan} from '../lib/reportExecution';
import {buildGrowthPlan} from '../lib/growthPlan';

const url='https://xn--vb0bq3ezwkw6bc02b.com/detail?product=1';
const report={...fixture,url,meta:{siteName:'미남맥치과'},pageEvidence:{
  version:1 as const,requestedUrl:url,finalUrl:url,capturedAt:'2026-12-21T00:00:00Z',title:'안내 | 미남맥치과',
  description:'진료 안내',h1:['진료 시간'],h2:[],ctaButtons:['예약 문의','예약 문의','지도 보기','일정','위치','병원 소개'],bodyText:'진료 시간',bodyTruncated:false,
}};

test('execution targets retain original link and deduplicate only the displayed button preview',()=>{
  const plan=buildExecutionPlan(report),before=JSON.stringify(report);
  const $=load(renderToStaticMarkup(h(ExecutionBoard,{report,plan})));
  const facts=$('.work-page-facts');
  assert.equal(facts.find('a').first().attr('href'),url);
  assert.equal(facts.find('bdi').text(),'https://미남맥치과.com/detail?product=1');
  assert.match(facts.text(),/진료 시간/);
  assert.equal(facts.text().split('예약 문의').length,2);
  assert.equal(facts.find('a[href="#report-edit-cta"]').length,1);
  assert.equal(JSON.stringify(report),before);
});
test('evidence from a different requested URL never populates the execution facts',()=>{
  const stale={...report,url:'https://example.org/shop'};
  const $=load(renderToStaticMarkup(h(ExecutionBoard,{report:stale,plan:buildExecutionPlan(stale)})));
  assert.doesNotMatch($('.work-page-facts').text(),/진료 시간|예약 문의/);
  assert.equal($('.work-page-facts a').attr('href'),stale.url);
});
test('chapter expansion reveals the complete long evidence while compact mode still has a toggle',()=>{
  const evidence='검색 결과의 대표 페이지 주소입니다. '.repeat(7)+'끝까지 표시';
  const plan=buildExecutionPlan({...report,criticalIssues:[{title:'검색 제목',problem:evidence,reason:'대표 주소 확인',priority:'high',recommendation:'원문과 대조하세요.'}]});
  const render=(value:boolean)=>load(renderToStaticMarkup(h(ChapterExpanded.Provider,{value},h(TodayWork,{plan}))));
  const closed=render(false),open=render(true);
  assert.equal(closed('.task-evidence-toggle').first().attr('aria-expanded'),'false');
  assert.equal(open('.task-evidence-toggle').first().attr('aria-expanded'),'true');
  assert.equal(open('.priority-proof p').first().text(),evidence);
});
test('SEO actions show original evidence above suggestions and keep instructions reachable',()=>{
  const $=load(renderToStaticMarkup(h(GrowthPlanPanel,{report})));
  const actions=buildGrowthPlan(report).tasks;
  assert.equal($('.growth-target').attr('href'),url);
  assert.equal($('.growth-action>summary>.action-chevron').length,actions.length);
  $('.growth-action').each((i,el)=>{
    const body=$(el).find('.growth-action-body');
    assert.equal(body.children().first().find('.report-role-content p').text(),actions[i].evidence);
    assert.equal(body.find('.growth-steps>li').length,actions[i].steps.length);
    assert.equal(body.find('.growth-action-footer .work-copy').length,1);
  });
});

test('expanded execution board keeps each task but only one shared copy action per owner',()=>{
  const plan=buildExecutionPlan({...report,criticalIssues:['첫 화면 안내','대표 제목 점검'].map(title=>({
    title,problem:'한 줄 안내를 확인하세요.',reason:'원본과 대조',priority:'high' as const,recommendation:'원문과 대조하세요.'
  }))});
  const $=load(renderToStaticMarkup(h(ChapterExpanded.Provider,{value:true},h(ExecutionBoard,{report,plan}))));
  assert.equal($('.work-task-list>details>summary>.action-chevron').length,2);
  assert.equal($('.work-owner-summary .work-copy').length,1);
  assert.equal($('.work-detail>.work-copy').length,2);
});
