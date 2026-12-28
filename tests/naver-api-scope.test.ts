import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import ReportLayout from '../components/report/ReportLayout';
import {publicUrl,safeFetch} from '../lib/security/safeFetch';
import {searchNaverWeb,searchNaverShop} from '../lib/naverWebSearch';
import {searchNaverWeb as keywordSearch} from '../lib/analyzeKeywordRank';

function credentials(t:import('node:test').TestContext, authorized:boolean){
  const keys=['NAVER_CLIENT_ID','NAVER_CLIENT_SECRET','NAVER_REPORT_SEARCH_AUTHORIZED'];
  const previous=keys.map(k=>process.env[k]);
  t.after(()=>keys.forEach((k,i)=>{if(previous[i]===undefined)delete process.env[k];else process.env[k]=previous[i];}));
  process.env.NAVER_CLIENT_ID='test';process.env.NAVER_CLIENT_SECRET='test';
  if(authorized)process.env.NAVER_REPORT_SEARCH_AUTHORIZED='true';else delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
}
test('ordinary API keys cannot trigger commercial searches',async t=>{
  credentials(t,false);
  const fetcher=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')});
  await assert.rejects(searchNaverWeb('업체'));
  await assert.rejects(searchNaverShop('상품'));
  assert.equal((await keywordSearch('홈페이지')).status,'unavailable');
  assert.equal(fetcher.mock.callCount(),0);
});
test('authorized queries use only fixed official API routes, without caching or following redirects',async t=>{
  credentials(t,true);
  const requests:Array<{href:string;init:RequestInit}>=[];
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    requests.push({href:url,init});
    return Response.json({items:[],total:0,start:1});
  });
  const q='식품 & 포장';
  await searchNaverWeb(q);await searchNaverShop(q);await keywordSearch(q);
  assert.deepEqual(requests.map(({href})=>href.split('?')[0]),['webkr','shop','webkr'].map(id=>'https://openapi.naver.com/v1/search/'+id+'.json'));
  for(const {href,init} of requests){
    assert.equal(new URL(href).searchParams.get('query'),q);
    assert.equal(init.redirect,'error');
    assert.equal(init.cache,'no-store');
  }
});
test('generic website fetch does not request a Naver search result or API URL',async t=>{
  const fetcher=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')});
  for(const host of ['search.naver.com','m.search.naver.com','search.shopping.naver.com','openapi.naver.com','SEARCH.NAVER.COM.']){
    const url='https://'+host+'/search.naver?query=example';
    assert.throws(()=>publicUrl(url),/홈페이지/);
    await assert.rejects(safeFetch(url),/홈페이지/);
  }
  assert.equal(fetcher.mock.callCount(),0);
  assert.equal(publicUrl('https://www.example.com/').host,'www.example.com');
});
test('interactive reports separate the direct outbound link from API evidence without collecting Naver content',t=>{
  const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
  assert.equal(existsSync('app/api/naver-surfaces/route.ts'),false);
  for(const report of [fixture,{...fixture,llmCitationTest:null}]){
    const $=load(renderToStaticMarkup(React.createElement(ReportLayout,{report,allowAiBrief:true,interactive:true})));
    assert.doesNotMatch($.text(),/AI 탭|출처 전체보기|네이버 자동 조회|자사 출처 인용 확인/);
    const links=$('a[href*="search.naver.com"]');
    assert.equal(links.length,report.llmCitationTest?1:0);
    if(report.llmCitationTest){
      assert.equal(links.closest('#report-view-geo-naver-briefing').length,1);
      assert.equal(links.attr('rel'),'noopener noreferrer');
      assert.equal(links.attr('target'),'_blank');
      assert.equal(new URL(links.attr('href')!).searchParams.get('query'),report.llmCitationTest.results[0].question);
    }
    assert.equal($('iframe[src*="search.naver.com"],link[href*="search.naver.com"],form[action*="search.naver.com"]').length,0);
    assert.equal($('.nb-review textarea,.nb-review input[type="file"]').length,0);
    assert.equal($('.nb-review .nb-trials select:enabled').length,report.llmCitationTest?1:0);
    assert.match($.text(),/OpenAI API 답변/);
    assert.equal($('.report-geo-observations').length,report.llmCitationTest?1:0);
  }
});
