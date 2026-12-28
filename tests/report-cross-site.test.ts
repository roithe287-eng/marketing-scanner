import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {observedOperator,primaryActions} from '../lib/observedLabels';
import {actionableGuide} from '../lib/actionableGuides';
import {buildContentFacets,type SourceLibrary} from '../lib/reportContent';
import {retailFamilies} from '../lib/retailOffer';
import {ReportExpanded} from '../components/report/ReportChapter';
import {SectorEvidence} from '../app/sample/SectorDemo';

const url='https://www.cargo.example/ko/services/';
test('use the site logo and bilingual self-identification, never a port or service name',()=>{
 const op={url,imageAlts:['cargo 로고'],bodyText:'하늘운송 브로셔\n하늘운송의 해상물류 전문성 (Cargo’s Ocean Freight Expertise)'};
 assert.equal(observedOperator(op),'하늘운송');
 assert.equal(observedOperator({...op,ogSiteName:'운송법인'}),'운송법인');
 assert.equal(observedOperator({...op,bodyText:'하늘운송 브로셔'}),'cargo');
 assert.equal(observedOperator({...op,imageAlts:['partner logo']}),'');
 assert.equal(observedOperator({...op,url:'https://smartstore.naver.com/cargo'}),'');
});
test('a signup promotion, order status and hidden variations cannot displace the purchase prompt',()=>{
 const labels=['회원가입 시 1,000원 적립금 | 친구 추가 시 상담','주문조회','상품구매안내','문의하기','바로 구매하기','바로 구매하기','상담 {rep}'];
 assert.deepEqual(primaryActions(labels,true),['바로 구매하기','문의하기']);
 assert.deepEqual(primaryActions(labels,false),labels);
});
test('a page goal is not quoted as a button when none was observed',()=>{
 const guide=actionableGuide({id:'cta_clarity',status:'review'},{title:'해상운송',description:'',h1:[],ctaButtons:[]},'사업 안내 경로 점검');
 assert.doesNotMatch(guide!,/「사업 안내 경로 점검」/);
 assert.match(guide!,/확인하지 못했습니다/);
});
test('shipping, countdown discounts and points do not become product evidence',()=>{
 const texts=['배송 비용 : 3,000원','남은시간 3일 (11,100원 할인)','회원가입 시 1,000원 적립금','드립백 10개 세트 판매가 15,000원','판매가 12,000원 배송비 3,500원'];
 const library:SourceLibrary={groups:texts.map((text,i)=>({id:String(i),text,kinds:['text'],heading:'',occurrences:1,sourceUrl:url,chrome:false,truncated:false,linkIds:[]})),links:[],rawCount:5,pageUrl:url,newCapture:true};
 const facets=buildContentFacets(library,'shop');
 assert.deepEqual(facets.find(f=>f.id==='offer')!.evidence.map(e=>e.id).sort(),['3','4']);
 assert.ok(facets.find(f=>f.id==='support')!.evidence.some(e=>e.id==='0'));
});
test('a serving tray is kitchenware while a cable tray is not',()=>{
 assert.deepEqual(retailFamilies('원목 우드 트레이 접시',[],url),['생활·주방용품']);
 assert.deepEqual(retailFamilies('케이블 트레이',[],url),[]);
});
test('expand all includes the live evidence rows while preserving intentional filters',()=>{
 const checks=Array.from({length:40},(_,i)=>({id:String(i),title:'근거',group:'안내',fact:'확인',action:'점검',state:i<9?'check' as const:'seen' as const}));
 const count=(all:boolean,metric:'all'|'check')=>{
  const component=React.createElement(SectorEvidence,{checks,metric,change:()=>{}});
  return load(renderToStaticMarkup(React.createElement(ReportExpanded.Provider,{value:all},component)))('.sd-rows>li').length;
 };
 assert.equal(count(false,'all'),5);
 assert.equal(count(true,'all'),40);
 assert.equal(count(true,'check'),9);
});
