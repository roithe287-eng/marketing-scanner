import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import ScoreRadar from '../components/ScoreRadar';
import ReportFirstAction from '../components/report/ReportFirstAction';

const task={title:'H1',ownerLabel:'개발자 전달',location:'대표 제목 설정',evidence:'H1 요소 0개 · 0개 텍스트 수집: 정적 HTML에서 비어 있지 않은 H1 텍스트 미감지'};
const render=(props:Partial<React.ComponentProps<typeof ReportFirstAction>>={})=>
  load(renderToStaticMarkup(React.createElement(ReportFirstAction,{siteName:'테스트',unmeasured:false,verify:false,task,...props})));

test('first task shows the original owner, the static HTML limit and the actual work destination',()=>{
  const $=render();
  assert.equal($('h2').text(),'첫 화면 대표 제목(H1) 확인');
  assert.match($('.first-context').text(),/테스트개발자 전달/);
  assert.match($('p').text(),/수집한 HTML.*실제 화면/);
  assert.equal($('a').attr('href'),'#report-today');
  assert.equal($('section[data-hide-on-export]').length,1);
});

test('no original evidence takes precedence over stored work',()=>{
  const $=render({unmeasured:true});
  assert.match($('section').text(),/판정 보류/);
  assert.doesNotMatch($('section').text(),/H1|개발자|0점/);
  assert.equal($('a').attr('href'),'#report-view-search-scope');
});

test('no selected work links to the findings without implying a pass',()=>{
  const $=render({task:undefined});
  assert.equal($('a').attr('href'),'#report-view-overview-observations');
  assert.match($('p').text(),/저장된 우선 작업이 없습니다/);
});

test('review tasks and criteria are never recast as measured defects',()=>{
  const $=render({verify:true,task:{...task,criteriaOnly:true,ownerLabel:'추가 확인'}});
  assert.equal($('.first-context strong').text(),'우선 확인');
  assert.equal($('p').text(),'확인 위치 · 대표 제목 설정');
  assert.doesNotMatch($('section').text(),/찾지 못했습니다/);
});

test('measured values, including a nonzero H1, are not rewritten or parsed as HTML',()=>{
  const evidence='정적 HTML · H1 요소 2개 <b>확인</b>';
  const $=render({task:{...task,evidence}});
  assert.equal($('p').text(),evidence);
  assert.equal($('p b').length,0);
});

test('a long source does not displace the first instruction or end in a broken sentence',()=>{
  const $=render({task:{...task,title:'CTA',evidence:'제출 화면과 버튼의 동작을 비교하세요. '.repeat(10),location:'예약 화면'}});
  assert.equal($('h2').text(),'행동 버튼(CTA) 확인');
  assert.equal($('p').text(),'확인 위치 · 예약 화면');
});

const diagnosis={firstView:84,cta:46,copywriting:68,trust:92,conversionFlow:50,adLanding:65,mobileUx:73,seo:82};
test('all eight values drive the same meters, average and selected explanation',()=>{
  const $=load(renderToStaticMarkup(React.createElement(ScoreRadar,{diagnosis,featured:true})));
  assert.equal($('.diagnosis-radar-average').text(),'70');
  assert.deepEqual($('.report-meter i').toArray().map(el=>$(el).attr('style')?.split(';')[0]),Object.values(diagnosis).map(v=>'width:'+v+'%'));
  assert.equal($('.report-axis[aria-pressed=true] .report-axis-title').text(),'CTA 명확도');
  assert.equal($('[data-radar-select][aria-checked=true]').attr('data-radar-select'),'1');
  assert.equal($('.report-axis[aria-pressed=true]').attr('aria-controls'),$('.report-axis-detail').attr('id'));
});

test('an unmeasured report has no score meters or implied repair',()=>{
  const $=load(renderToStaticMarkup(React.createElement(ScoreRadar,{diagnosis,featured:true,review:{
    version:1,sourceUrl:'https://example.com/',capturedAt:'2026-01-01T00:00:00Z',score:null,passed:0,assessed:0,unknown:6,note:'',criteria:[],axes:[]
  }})));
  assert.equal($('.report-axis').length,8);
  assert.equal($('.report-meter,[data-radar-arrow]').length,0);
  assert.equal($('.diagnosis-radar-average').text(),'—');
  assert.equal($('.report-next-action').attr('href'),'#report-view-search-scope');
});
