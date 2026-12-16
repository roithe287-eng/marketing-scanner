import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {DIRECTORY_REGIONS as regions} from '../lib/localDirectoryFields';
import {hospitalStats,samplePublicData,storeStats} from '../lib/samplePublicData';
import SamplePage from '../app/sample/page';

test('public totals project only complete regional counts, with no raw directory entries',()=>{
  const {hira,store}=samplePublicData();
  assert.ok(hira);
  for(const stats of [hira,store]){
    if(!stats)continue;
    assert.deepEqual(Object.keys(stats).sort(),['counts','period','total']);
    assert.equal(stats.counts.length,17);
    assert.equal(stats.counts.reduce((n,c)=>n+c,0),stats.total);
    assert.ok(stats.counts.every(n=>n>0&&Number.isInteger(n)));
  }
  const districts=regions.map(region=>({region,count:2}));
  districts.push({region:'서울',count:4});
  const manifest={period:'2026.09',total:38,districts};
  assert.equal(storeStats(manifest)?.counts[0],6);
  assert.equal(storeStats({...manifest,total:37}),null);
  assert.equal(storeStats({...manifest,period:'invalid'}),null);
  assert.equal(storeStats({...manifest,districts:districts.slice(0,16),total:32}),null);
  assert.equal(storeStats({...manifest,districts:[...districts,{region:'부산',count:-1}],total:37}),null);
  assert.equal(hospitalStats({period:'2026.9',rows:[['기관','미분류','연락처','홈페이지']]}),null);
});
test('all three registries project only unambiguous fictional matches',()=>{
  const data=samplePublicData();
  for(const [kind,{same,moved,twins}] of Object.entries(data.cases)){
    assert.equal(same.status,'matched',kind);
    assert.equal(same.count,1);
    assert.equal(same.candidate,same.road);
    assert.equal(same.facts.length,kind==='hira'?4:3);
    assert.notEqual(moved.road,moved.candidate);
    assert.equal(twins.count,2);
    for(const result of [moved,twins]){
      assert.equal(result.status,'unconfirmed');
      assert.deepEqual(result.facts,[]);
    }
  }
  assert.equal(data.cases.hira.same.facts.at(-1)?.[1],'handeul.example');
  assert.equal(data.cases.permit.same.facts[1][1],'2024-05-14');
});
test('public page distinguishes demonstration responses from the official snapshot before hydration',t=>{
  const prev=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:prev}));
  const html=load(renderToStaticMarkup(React.createElement(SamplePage)));
  assert.equal(html('h1').length,1);
  assert.equal(html('.mp-sources button').length,3);
  assert.equal(html('.mp-control button').length,3);
  assert.ok(html('.mp-output').text().includes('가상 사례'));
  assert.ok(html('.mp-national').text().includes('실제 공표 자료'));
  assert.equal(html('.mp-cartogram button').length,17);
  assert.ok(html('.mp-attribution a[href*="15051059"]').length);
  assert.ok(html('.mp-attribution a[href*="kogl.or.kr"]').length);
  assert.equal(html('.mp-request .mp-copy button').length,1);
  assert.equal(html('.mp-regions .mp-copy button').length,1);
  assert.equal(html('.mp-cells').length,2);
  assert.equal(html('.mp-cells i').length,80);
  assert.equal(html('.mp-facts').find('dd').length,4);
  assert.ok(!html.html().includes('/api/local-directory'));
  assert.ok(!html.html().includes('/api/analyze'));
});
