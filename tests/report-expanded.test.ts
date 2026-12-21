import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {load} from 'cheerio';
import {parse} from 'postcss';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ChapterExpanded,ReportChapter} from '../components/report/ReportChapter';
import ReportItemPanels from '../components/report/ReportItemPanels';

const items=['first','second'].map(id=>({id,label:id,children:h('details',null,h('summary',null,id))}));
const selection={id:'second',onSelect:()=>{}};
test('chapter starts compact, retains selected item and exposes a local expansion control',()=>{
  const html=renderToStaticMarkup(h(ReportChapter,{id:'search',number:'03',title:'검색',note:'설명',
    children:h(ReportItemPanels,{id:'checks',label:'결과',items,selection})}));
  const $=load(html);
  assert.equal($('#report-search .chapter-expand[data-expanded=false]').attr('aria-controls'),'chapter-content-search');
  assert.equal($('#chapter-content-search .report-item-panel:not([hidden])').attr('data-report-item'),'second');
  assert.equal($('.report-item-navigation').length,1);
});
test('expanded view makes each result available without duplicating targets or changing selection',()=>{
  for(const briefing of [false,true]){
    const html=renderToStaticMarkup(h(ChapterExpanded.Provider,{value:true},
      h(ReportItemPanels,{id:'checks',label:'결과',items,selection,briefing})));
    const $=load(html);
    assert.equal($('.report-item-panel:not([hidden]) details').length,2);
    assert.equal($('.report-item-navigation').length,0);
    assert.equal($('[data-report-item=second]').length,1);
    assert.equal(selection.id,'second');
  }
});
test('both diagnostic heading variants explicitly reserve the middle track and separate the toggle',()=>{
  const $=load('<div id="report-area"><details class="naver-check"><summary><strong>내부 링크 실제 응답</strong><span class="naver-badge">13개 주소 표본</span><span aria-hidden="true">+</span></summary></details><details class="naver-check"><summary><span class="naver-check-marker" aria-hidden="true">!</span><span class="naver-check-main"><strong>검색</strong></span><span class="naver-badge">보완 필요</span><span aria-hidden="true">+</span></summary></details></div>');
  const css=parse(readFileSync('app/report-expanded.css','utf8'));
  const placements=new Map<string,string>();
  css.walkDecls('grid-area',decl=>{
    const rule=decl.parent;
    if(rule?.type==='rule'&&rule.selector.includes('details.naver-check')){
      $(rule.selector).each((_,el)=>{placements.set($(el).text(),decl.value);});
    }
  });
  assert.equal(placements.get('내부 링크 실제 응답'),'1/2');
  assert.equal(placements.get('검색'),'1/2');
  assert.equal(placements.get('보완 필요'),'2/2');
  assert.equal(placements.get('+'),'1/3/3/4');
  assert.equal(placements.get('!'),'1/1/3/2');
});

import KeywordFrequencyCard from '../components/KeywordFrequencyCard';
test('expand a chapter to see all collected expressions without a second toggle',()=>{
  const singles=Array.from({length:7},(_,i)=>({keyword:'상품'+i,count:5,density:10,inTitle:false,inMetaDescription:false}));
  const frequency={totalTokens:50,uniqueSingles:7,uniquePhrases:0,singles,phrases:[]};
  for(const value of [false,true]){
    const $=load(renderToStaticMarkup(h(ChapterExpanded.Provider,{value},h(KeywordFrequencyCard,{frequency}))));
    assert.equal($('.keyword-table tbody tr').length,7);
    assert.equal($('.keyword-table').attr('data-condensed'),String(!value));
    assert.equal($('.keyword-expand').length,Number(!value));
    assert.equal($('.keyword-fold-note').length,Number(!value));
  }
});
