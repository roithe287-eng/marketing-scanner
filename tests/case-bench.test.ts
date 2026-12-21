import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseBenchmark, caseBenchmarkGuides } from '../app/sample/cases/benchmarks';
import { BenchmarkView, CaseBenchmark } from '../app/sample/BenchmarkDemo';
import { caseIds, caseInfo } from '../lib/resultCases';
import { IndustryBenchmarkSchema } from '../lib/reportSchema';
import { diagnosisAxes } from '../lib/diagnosisVisuals';

test('six benchmark cases render 96 independently calculated gaps and 48 specific action guides',()=>{
  const guidance=new Set<string>();
  const results=new Set<string>();
  for(const id of caseIds){
    const benchmark = IndustryBenchmarkSchema.parse(caseBenchmark(id));
    const guides = caseBenchmarkGuides(id);
    const $ = load(renderToStaticMarkup(React.createElement(CaseBenchmark,{id})));
    assert.equal($('.bmd-fiction').text(),'가상 사례');
    assert.ok($('.bmd-method').text().includes(caseInfo[id].name));
    assert.equal($('.bmd-row').length,8);
    assert.equal($('.bmd-row .bmd-cell').length,16);
    assert.equal($('.bmd-row .bmd-axis i').length,16);
    assert.equal($('.bmd-choices .bmd-ref-difference').length,2);
    assert.equal($('.bmd-ruler .bmd-line').length,3);
    assert.doesNotMatch($.text(),/NaN|undefined|Infinity|온결 수분/);
    for(const {key,label} of diagnosisAxes){
      const {ours,average,topTen,gapVsAverage,gapVsTopTen}=benchmark.metrics!.find(m=>m.key===key)!;
      assert.equal(ours,caseInfo[id].scores[key]);
      assert.equal(gapVsAverage,ours-average);
      assert.equal(gapVsTopTen,ours-topTen);
      assert.ok(topTen>average);
      const row=$('.bmd-row').filter((_,e)=>$(e).find('.bmd-label').text()===label);
      assert.equal(row.length,1);
      assert.equal($('[id="'+row.attr('aria-controls')+'"]').length,1);
      assert.equal($('[id="'+row.attr('aria-describedby')+'"]').length,1);
      for(const ref of ['average','topTen'] as const){
        const diff = ref==='average'?gapVsAverage:gapVsTopTen;
        const expected=(diff>0?'+':'')+diff+'점';
        assert.equal(row.find('[data-gap='+ref+']').text(),expected);
        results.add([id,key,ref].join('/'));
      }
      assert.ok(guides[key].owner);
      assert.ok(guides[key].check.endsWith('?'));
      guidance.add(guides[key].edit);
    }
  }
  assert.equal(results.size,96);
  assert.equal(guidance.size,48);
});

test('both references and the gap chart use raw live values and never copy the case guides',()=>{
  const benchmark=caseBenchmark('food');
  const first={ ...benchmark.metrics![0], label:'안내', ours:55.25,average:55.25, topTen:78.62, gapVsAverage:22,gapVsTopTen:88 };
  const $=load(renderToStaticMarkup(React.createElement(BenchmarkView,{benchmark:{...benchmark,categoryLabel:'문서',metrics:[first]}})));
  assert.equal($('.bmd-fiction,.bmd-quick').length,0);
  assert.doesNotMatch($.text(),/가상 사례|두끼|전골|밀키트/);
  assert.equal($('.bmd-row [data-gap=average]').text(),'0점');
  assert.equal($('.bmd-row [data-gap=topTen]').text(),'-23.37점');
  assert.equal($('.bmd-presets button[aria-pressed=true]').text(),'90백분위 78.62점');
  assert.equal($('.bmd-ruler [data-line=ours] b').text(),'55.25점');
});
