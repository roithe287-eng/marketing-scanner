import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import {applicationRoute,buildPlatformApplication,APPLICATION_PLATFORMS,type OtherEditor} from '../lib/platformApplication';
import {buildPlatformApplicationDocument} from '../lib/platformApplicationDocument';
import {readingRanges,readingParts,blockReadingRanges} from '../lib/readingEmphasis';
import {reportHtml} from '../lib/exportReportText';
import {buildReadingPdfPages} from '../lib/reportReadingPdf';
import PlatformApplicationPanel from '../components/report/PlatformApplicationPanel';
import EvidenceFlow from '../components/report/EvidenceFlow';
import DraftText from '../components/report/DraftText';

test('setup steps retain every character and emphasize the outcome rather than the preview device',()=>{
 const model=buildPlatformApplication(fixture);
 const expected=['제목·설명이 반영됐는지','문구와 줄바꿈','의도한 화면이나 동작','실제 페이지 본문에 반영됐는지','소유 확인 완료'];
 for(const platform of APPLICATION_PLATFORMS){
  const editors:OtherEditor[]=platform.id==='other'?['unknown','wordpress','shopify','wix','custom']:['unknown'];
  for(const editor of editors){
   const route=applicationRoute(model,platform.id,editor);
   for(const [i,guide] of route.guides.entries()){
    for(const step of guide.steps){
     const ranges=readingRanges(step,'step');
     assert.ok(ranges.length>=1&&ranges.length<=2,step);
     assert.equal(readingParts(step,ranges).map(p=>p.text).join(''),step);
     if(ranges.length===2)assert.ok(ranges[0].end<ranges[1].start);
    }
    const parts=readingParts(guide.check,readingRanges(guide.check,'check'));
    assert.deepEqual(parts.filter(p=>p.focus).map(p=>[p.focus,p.text]),[['check',expected[i]]]);
   }
  }
 }
});

test('literal content, untrusted markup, raw evidence and copy fields stay intact',()=>{
 for(const text of ['https://example.org/버튼 문구','<img onerror="대표 제목">','[실제 주소]','name@example.org 버튼 문구','문구','“첫 화면 제목과 소개”','현재 소유 확인 완료가 아닙니다.']){
  assert.deepEqual(readingRanges(text),[]);
 }
 const text='현재 “예약·문의” 버튼의 설정을 엽니다.';
 assert.deepEqual(readingParts(text,readingRanges(text,'step')).filter(p=>p.focus).map(p=>p.text),['버튼의 설정']);
 for(const prefix of ['현재','원문','변경 전','입력할 값','변경 후 · 제안 예시']){
  assert.deepEqual(blockReadingRanges({text:prefix+': 첫 화면 제목과 소개를 쓰세요.',kind:'body'}),[]);
 }
 const raw='대표 제목을 바꾸고 [실제 주소]를 넣으세요.';
 const $=load(renderToStaticMarkup(React.createElement(DraftText,{text:raw})));
 assert.equal($('body').text(),raw);
 assert.equal($('.report-input-needed').text(),'[실제 주소]');
 assert.equal($('.reading-focus .reading-focus,.report-input-needed .reading-focus').length,0);
});

test('report renders actions inline and checks as a single underlined phrase without changing the evidence',t=>{
 const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
 Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
 const $=load(renderToStaticMarkup(React.createElement(PlatformApplicationPanel,{report:fixture})));
 assert.equal($('.apply-check strong[data-focus=check]').length,5);
 assert.equal($('.apply-setup-card>ol>li:has(.reading-focus)').length,15);
 assert.equal($('.apply-field .reading-focus,textarea .reading-focus,button .reading-focus').length,0);
 const text='첫 화면 제목과 소개를 입력하세요.';
 const flow=load(renderToStaticMarkup(React.createElement(EvidenceFlow,{items:[{label:'원문',role:'current',content:text},{label:'수정',role:'proposal',content:text},{label:'검수',role:'verify',content:text}]})));
 assert.equal(flow('[data-report-role=current] dd').text(),text);
 assert.equal(flow('[data-report-role=current] .reading-focus').length,0);
 assert.equal(flow('dd [data-focus=key]').length,1);
 assert.equal(flow('dd [data-focus=check]').length,1);
});

test('HTML and wrapped PDF keep matching emphasis and unaltered plain text',()=>{
 const blocks=buildPlatformApplicationDocument(fixture).map((b,sourceId)=>({...b,sourceId}));
 const $=load(reportHtml(blocks));
 assert.equal($('p .focus-check').filter((_,e)=>$(e).text()==='문구와 줄바꿈').length,5);
 assert.equal($('p .focus-key').filter((_,e)=>$(e).text()==='첫 화면 제목과 소개').length,5);
 assert.deepEqual($('main>p:not(.source)').toArray().map(e=>$(e).text()),blocks.filter(b=>b.kind==='body').map(b=>b.text));
 const measure=(s:string,t:{size:number})=>Array.from(s).reduce((n,c)=>n+(/[ -~]/.test(c)?.5:1)*t.size,0);
 const pages=buildReadingPdfPages([{id:'setup',title:'설치',group:'실행 계획',blocks}],measure);
 for(const b of blocks.filter(b=>b.focus)){
  const printed=pages.flatMap(p=>p.lines).filter(l=>l.sourceId===b.sourceId).flatMap(l=>(l.emphasis||[]).map(r=>l.text.slice(r.start,r.end))).join('');
  const expected=blockReadingRanges(b).map(r=>b.text.slice(r.start,r.end)).join('');
  assert.equal(printed.replace(/\s/g,''),expected.replace(/\s/g,''),b.text);
 }
});

test('official SEO step numbers and prose form two flex items even with inline emphasis',async t=>{
 const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
 Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
 const {default:OfficialSeoPanel}=await import('../components/report/OfficialSeoPanel');
 const {analyzeOfficialSeo}=await import('../lib/analyzeOfficialSeo');
 const audit=analyzeOfficialSeo(null,fixture.url);
 const step='다른 페이지로 이동하는 메뉴는 실제 주소가 있는 링크로 연결하고, 화면 안에서만 작동하는 버튼은 구분하세요.';
 audit.checks=[{...audit.checks[0],status:'action',steps:[step]}];
 const $=load(renderToStaticMarkup(React.createElement(OfficialSeoPanel,{audit,targetUrl:fixture.url})));
 const row=$('.official-seo-steps>li').first();
 assert.equal(row.children().length,2);
 assert.equal(row.children('span[aria-hidden=true]').text(),'1');
 assert.equal(row.children('p').text(),step);
 assert.equal(row.find('p>.reading-focus').text(),'실제 주소');
});
