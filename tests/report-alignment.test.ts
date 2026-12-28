import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {parse} from 'postcss';
import {SectorMeter} from '../app/sample/SectorDemo';
import {ReportSections} from '../components/report/ReportWorkspace';

const sheet=(file:string)=>parse(readFileSync('app/'+file+'.css','utf8'));
test('the selected count and caption share one target, including zero-count choices',()=>{
  for(const counts of [{check:13,seen:24,manual:3},{check:0,seen:40,manual:0}]){
    for(const metric of ['check','seen','manual'] as const){
      const $=load(renderToStaticMarkup(createElement(SectorMeter,{now:counts,metric,set:()=>{},heading:'진단 당시 40개 항목',showCounts:true,children:null})));
      assert.equal($('.sd-legend button').length,3);
      assert.deepEqual($('.sd-legend b').map((_,e)=>$(e).text()).get(),[counts.check+'개',counts.seen+'개',counts.manual+'개']);
      assert.equal($('.sd-legend [aria-pressed=true]').attr('data-type'),metric);
      assert.equal($('.sd-values').length,0);
      assert.ok($('.sd-scan [role=status]').text().includes(counts[metric]+'개'));
    }
  }
});
test('a comparison meter retains its separate before and after values',()=>{
  const $=load(renderToStaticMarkup(createElement(SectorMeter,{now:{check:1,seen:1,manual:0},metric:'seen',heading:'적용 전후',set:()=>{},children:'보완 2개 → 1개'})));
  assert.equal($('.sd-values').text(),'단서 확인보완 2개 → 1개');
});
test('an overview with a leading place brief cannot give a closed disclosure the total height',()=>{
  const leading=createElement('aside',{className:'local-priority'},'지역별 안내');
  const item={id:'overview-questions',label:'방문·예약과 고객 질문',children:'세부 내용',leading};
  const $=load(renderToStaticMarkup(createElement(ReportSections,{chapter:'overview',items:[item],briefs:{[item.id]:'접수와 진료시간'}})));
  assert.equal($('.report-section-panel>.local-priority+.section-reading:not([open])').length,1);
  let pairs=0;
  sheet('report-section-layout').walkRules(rule=>{
    if(rule.selector.includes('.report-section-panel')&&rule.selector.includes('.section-reading:not([open])')){
      rule.walkDecls(/^(min-)?(height|block-size)$/,d=>{assert.notEqual(d.value,'100%')});
    }
    if(rule.selector.includes('.report-section-panel:')&&rule.selector.includes(':has(>.section-reading:only-child:not([open]))'))pairs++;
  });
  assert.ok(pairs>0);
});
test('the first column never gets an arbitrary weight in the three-step comparisons',()=>{
  for(const [file,sel] of [['report-chart-layout','.diagram-readout[data-chart=observations] .readout-rows'],['report-sectors','.report-competitor-flow']]){
    const templates:string[]=[];
    sheet(file).walkRules(sel,rule=>{rule.walkDecls('grid-template-columns',decl=>{templates.push(decl.value)})});
    assert.equal(templates[0],'repeat(3,minmax(0,1fr))');
  }
});
