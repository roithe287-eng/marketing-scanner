import assert from 'node:assert/strict';
import {test} from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import CompetitorLandscape from '../components/report/CompetitorLandscape';
import {MarketingReportSchema} from '../lib/reportSchema';
import {fixture} from './fixtures/report';

// Two sites share an origin, then all four adjacent scores occupy the same row.
const base='메타 광고 대행',metaDescription='우리의 이야기';
const titles=[base,base+' 서비스','기업 대상 '+base,'기업 대상 '+base+' 비용','기업 대상 '+base+' 견적 비용'];
const report=MarketingReportSchema.parse({...fixture,competitorAnalysis:{
  searchKeyword:base,
  competitors:titles.map((title,i)=>({
    rank:i+1,title,description:metaDescription,domain:`agency${i}.test`,link:`https://agency${i}.test`,
    metaTitle:title,metaDescription
  })),
  ourSite:{url:fixture.url,domain:'example.com',title:base,metaDescription,h1:''}
}});
const $=load(renderToStaticMarkup(React.createElement(CompetitorLandscape,{report})));

test('narrow comparison plot aligns five adjacent scores with the compact ticks and the shared size key',()=>{
  const dots=$('.position-dot');
  assert.equal(dots.length,5);
  dots.each((i,el)=>{
    const dot=$(el);
    assert.equal(dot.css('--compact-x'),(10+20*i)+'%');
    assert.equal(dot.css('--compact-y'),'90%');
    assert.equal(dot.css('--point-x'),(22+14*i)+'%');
    assert.match(dot.attr('aria-label')!,new RegExp(`X ${25*i} · Y 0`));
  });
  const markers=$('.position-size-samples i');
  assert.equal(markers.length,3);
  assert.equal(markers.eq(0).css('--bubble-ratio'),dots.eq(0).css('--bubble-ratio'));
  assert.equal(markers.eq(1).css('--bubble-ratio'),dots.eq(4).css('--bubble-ratio'));
  assert.equal(markers.eq(2).css('--bubble-ratio'),'1');
});

test('a tie offers the next member and retains distinct full-row site controls',()=>{
  const group=$('.position-dot[aria-pressed=true]');
  assert.equal(group.text(),'2곳');
  assert.match(group.attr('aria-label')!,/누르면 agency0\.test 선택/);
  assert.match($('.position-figure figcaption').text(),/다음 업체/);
  const sites=$('.position-site-list button');
  assert.equal(sites.length,6);
  assert.equal(sites.filter('[aria-pressed=true]').length,1);
  sites.each((_,el)=>{assert.equal($(el).attr('aria-controls'),$('.position-evidence').attr('id'));});
});
