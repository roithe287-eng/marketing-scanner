import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {briefAIInstruction,briefMessage,type ScannerBrief} from '../lib/briefText';
import type {MarketingReport} from '../lib/reportSchema';
import {sourceBrief,taskReference,taskSource} from '../lib/taskSource';
import {ticket} from '../lib/studio';
import {Handoff} from '../components/report/StudioPanels';

const url='https://example.org/tea?src=season';
const page={
  url,meta:{siteName:'산들차'},pageEvidence:{
    requestedUrl:url,finalUrl:url,h1:[],title:'산들차 | 햇차 모음',h2:['메뉴','산지에서 온 잎차'],
    description:'녹차와 발효차를 소개합니다.',ctaButtons:['로그인','장바구니 담기'],
  },
  productContext:{status:'observed',sources:[
    {name:'타사 제품',url:'https://elsewhere.example.com/item'},
    {name:'옵션 선택',url},
    {name:'산들 햇차 30g',url:'https://shop.example.org/detail'},
  ]},
} as unknown as MarketingReport;
const row:ScannerBrief={
  id:'page-heading',group:'첫 화면과 문구',title:'대표 문장',role:'개발자',
  location:'첫 화면',evidence:'대표 제목 표본 0개',action:'제목을 확인하세요.',completion:'화면과 HTML 대조',verify:false,
};

test('missing H1 keeps a separate document title without claiming it was the visible headline',()=>{
  const found=taskSource(page);
  assert.equal(found?.heading,'');
  assert.deepEqual(taskReference(found,row.id,row.title),{label:'문서 제목',text:'산들차 | 햇차 모음'});
  assert.equal(taskReference(found,'page-labels','버튼')?.text,'장바구니 담기');
  assert.equal(taskReference(found,'page-structured','구조화 데이터')?.text,'산들 햇차 30g');
  assert.equal(taskReference(found,'page-subheads','구분')?.text,'산지에서 온 잎차');
  assert.equal(taskReference(found,'page-description','검색 설명')?.text,'녹차와 발효차를 소개합니다.');
});

test('a mismatched URL, a restricted result and sensitive text cannot supply source evidence',()=>{
  const p=page.pageEvidence!;
  for(const variant of [{...p,requestedUrl:'https://example.org/other'},{...p,finalUrl:'https://wrong.example.net'}])
    assert.equal(taskSource({...page,pageEvidence:variant}),undefined);
  assert.equal(taskSource({...page,industryDecision:{status:'review',reason:'restricted'}} as MarketingReport),undefined);
  const safe=taskSource({...page,pageEvidence:{...p,description:'문의 010-1234-5678',h1:['info@example.org'],ctaButtons:['https://example.org/visitor']}});
  assert.equal(safe?.description,'');
  assert.equal(safe?.heading,'');
  assert.equal(safe?.button,'');
  assert.equal(sourceBrief({...row,sample:'연습'},safe).evidence,row.evidence);
});

test('the same selected excerpt is visible in the job, copy text, card and AI instructions',()=>{
  const source=taskSource(page),reference=taskReference(source,row.id,row.title,row.evidence);
  assert.ok(reference);
  const card=sourceBrief(row,source);
  const messages=[briefMessage(card),briefAIInstruction(card)];
  for(const role of [0,1,2])for(const phase of [0,1,2])messages.push(ticket(row,role,phase,undefined,reference).full);
  for(const message of messages){
    assert.ok(message.includes('산들차 | 햇차 모음'));
    assert.doesNotMatch(message,/타사 제품|example.org|장바구니 담기/);
  }
  const $=load(renderToStaticMarkup(React.createElement(Handoff,{item:row,reference,review:()=>{}})));
  assert.equal($('.studio-choices').first().find('[aria-pressed="true"]').text(),'개발자');
  assert.match($('[data-field="대조할 원문"] dd').text(),/산들차/);
  assert.equal($('[data-field="진단 근거"] dd').text(),row.evidence);
  assert.equal($('[data-field="제안"] dd').text(),row.action);
});
