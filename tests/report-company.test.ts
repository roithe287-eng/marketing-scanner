import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {companyRows,reportNotes} from '../lib/reportCompany';
import {buildSourceLibrary} from '../lib/reportContent';
import type {MarketingReport} from '../lib/reportSchema';
import type {ReportInsights} from '../lib/reportInsights';
import SiteContentOverview from '../components/report/SiteContentOverview';
import GrowthKpiPanel from '../components/report/GrowthKpiPanel';

const url='https://site.example.com/shop';
const sample=()=>({
 url,meta:{siteName:'달빛차'},criticalIssues:[],
 pageEvidence:{requestedUrl:url,finalUrl:url,title:'달빛차 | 잎차 모음',description:'직접 재배한 차를 소개합니다.',h1:['달빛차'],h2:['처음 만나는 차'],bodyText:'',ctaButtons:['찻잎 구매하기']},
 productContext:{status:'observed',sources:[{name:'여름 잎차',url:url+'/summer'},{name:'여름 잎차',url:url+'/summer2'},{name:'외부 상점',url:'https://other.example.org/shop'}]},
} as unknown as MarketingReport);
test('real product names link only to original first-party pages, without repetitions',()=>{
 const report=sample(),sources=buildSourceLibrary(report);
 const rows=companyRows(report,sources,'달빛차');
 assert.deepEqual(rows.find(r=>r.label==='확인한 상품')?.values,[{text:'여름 잎차',href:url+'/summer'}]);
 assert.equal(rows[0].values[0].text,report.pageEvidence!.description);
});
test('no fabricated company facts for a redirected, restricted or incomplete capture',()=>{
 const report=sample(),library=buildSourceLibrary(report);
 report.pageEvidence!.finalUrl='https://other.example.org/';
 assert.deepEqual(companyRows(report,library,'달빛차'),[]);
 report.pageEvidence!.finalUrl=url;
 report.industryDecision={status:'review',reason:'restricted'} as MarketingReport['industryDecision'];
 assert.deepEqual(companyRows(report,library,'달빛차'),[]);
 report.pageEvidence=undefined;
 assert.deepEqual(companyRows(report,library,'달빛차'),[]);
});
test('chapter notes use verified AI answers, original titles and measured candidate names only',()=>{
 const data={reviewSummary:{verified:3,brandMentioned:1,unknownMention:1},messageRows:[{name:'해담차',available:true},{name:'미확인',collectionFailed:true}]} as unknown as ReportInsights;
 const notes=reportNotes(sample(),data,'달빛차','구매 버튼');
 assert.match(notes.geo,/3건 확인 · 브랜드 언급 1건 · 언급 여부 미확인 1건/);
 assert.match(notes.search,/잎차 모음/);
 assert.equal(notes.competition,'달빛차 · 해담차');
 assert.match(notes.overview,/구매 버튼/);
 assert.equal(reportNotes(sample(),data,'달빛차','H1').overview,'달빛차 · 첫 화면 대표 제목(H1) 우선 점검');
});
test('in-page evidence replaces generic template cards and sample values stay out of the KPI form',()=>{
 const report=sample();
 const $=load(renderToStaticMarkup(React.createElement(SiteContentOverview,{report})));
 assert.equal($('.report-company-facts a[href="'+url+'/summer"]').length,1);
 assert.equal($('.page-pattern-grid').length,0);
 const kpi=renderToStaticMarkup(React.createElement(GrowthKpiPanel,{targetUrl:url}));
 assert.doesNotMatch(kpi,/가상 예시|예시 숫자|예시 계산식/);
});

test('the product label is removed once and temporary private query links are omitted',()=>{
 const report=sample();
 report.productContext!.sources[0].name='상품명 : 여름 잎차';
 report.productContext!.sources[2].url=url+'?token=temporary';
 const rows=companyRows(report,buildSourceLibrary(report),'달빛차');
 assert.deepEqual(rows.find(row=>row.label==='확인한 상품')?.values,[{text:'여름 잎차',href:url+'/summer'}]);
});
