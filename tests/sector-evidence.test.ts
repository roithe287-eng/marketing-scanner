import {captureSiteEditing} from '../lib/captureSiteEditing';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import {SectorView} from '../app/sample/SectorView';
import {liveSector} from '../lib/liveSector';
import type {MarketingReport} from '../lib/reportSchema';

function recorded(): MarketingReport {
  const url='https://example.com/brand';
  return {
    ...fixture,url,
    industryDecision:{status:'matched',category:'education',sourceUrl:url,label:'교육',evidence:[]},
    pageEvidence:{version:1,requestedUrl:url,finalUrl:url,capturedAt:'2026-12-21T02:00:00Z',
      title:'한빛 스튜디오 | 도자기 공방',h1:[],description:'실내 도예 수업을 진행합니다.',
      h2:['로그인','도예 수업','도예 수업'],ctaButtons:['로그인','더보기','상담 신청','상담 신청'],
      bodyText:'도예 수업 안내',bodyTruncated:false},
    exampleCopy:{heroHeadline:'한빛 스튜디오의 도예 수업',subHeadline:'도자기를 직접 만들어 보세요',ctaText:'수업 상담 신청'},
  };
}
const render=(report:MarketingReport)=>load(renderToStaticMarkup(React.createElement(SectorView,{report})));

test('live overview separates actual excerpts, CTA labels and missing headings from proposed edits',()=>{
  const report=recorded(), $=render(report);
  assert.deepEqual($('.sd-observed dd').map((_,e)=>$(e).text()).get(),
    [report.pageEvidence!.title,'도예 수업','상담 신청']);
  assert.equal($('.sd-old del').length,0);
  assert.match($('.sd-old').text(),/미확인/);
  assert.equal($('.sd-target[data-missing=true][data-field="0"]').length,1);
  assert.equal($('.sd-layers [aria-pressed=true]').text(),'원문');
  assert.equal($('.sd-layers button[disabled]').length,1);
  assert.doesNotMatch($('.sd-observed').text(),/로그인|제안|직접 만들어/);
  assert.match($('.sd-rows [data-observation=title]').text(),/한빛 스튜디오/);
});

test('confirmed own products only, with unrelated URLs rejected and no links exposed',()=>{
  const report=recorded();
  report.productContext={status:'observed',discovery:'public_links',attemptedPages:2,note:'',
    sources:[{url:'https://example.com/p?token=PRIVATE',kind:'product_page',name:'물레 세트',description:'',categories:[]},
      {url:'https://example.com.invalid/p',kind:'product_page',name:'외부 제품',description:'',categories:[]}]};
  const $=render(report);
  assert.match($('.sd-observed').text(),/물레 세트/);
  assert.doesNotMatch($.html(),/외부 제품|PRIVATE/);
  report.productContext.status='blocked';
  assert.doesNotMatch(render(report)('.sd-observed').text(),/물레 세트/);
});

test('only captured service names qualify, and a mismatched navigation yields no excerpts',()=>{
  const report=recorded();
  if(report.industryDecision?.status==='matched')report.industryDecision.serviceSpecialties=['도예 수업','존재하지 않는 서비스'];
  const model=liveSector(report);
  assert.ok(!('missing' in model));
  assert.equal(model.observed.find(v=>v.label==='원문에 나온 서비스')?.text,'도예 수업');
  report.pageEvidence!.requestedUrl='https://example.com/wrong';
  assert.equal(render(report)('.sd-observed').length,0);
});

test('country selection and a category ending in 청결제 are not introductory copy or checkout actions',()=>{
  const report=recorded(), page=report.pageEvidence!;
  const prompt='PLEASE SELECT THE DESTINATION COUNTRY AND LANGUAGE :';
  const intro='신선한 로즈마리와 식물 성분을 활용한 헤어 케어를 소개합니다.';
  page.description=intro;
  page.siteEditing=captureSiteEditing(load('<main><p>'+prompt+'</p><p>영문상품명 : Herbal Shampoo &amp; Refill</p><p>'+intro+'</p><a href="/category">여성청결제│미스트</a></main>'),report.url,new Headers());
  page.ctaButtons=['여성청결제│미스트','장바구니 담기'];
  report.exampleCopy.ctaText='바로 구매하기';
  const model=liveSector(report);
  assert.ok(!('missing' in model));
  assert.equal(model.rows.find(row=>row.slot===1)?.edit[1],intro);
  assert.equal(model.button,'장바구니 담기');
  assert.doesNotMatch(JSON.stringify(model.observed),/청결제|PLEASE SELECT/);
});
test('a matching introduction in visible text outranks unrelated long copy and cannot be invented from metadata',()=>{
  const report=recorded(),p=report.pageEvidence!;
  const intro='한빛 스튜디오는 도자기 수업과 물레 체험을 운영합니다.';
  p.description=intro;
  const field='<p>영문상품명 : 도예 물레 수업 상품 도구 세트 모음</p><p>모델명 : A301A0090, A301A0120</p><p>일일 수업 물레 소형 회전판 구매 옵션 상품 목록</p>';
  p.siteEditing=captureSiteEditing(load('<main>'+field+'</main>'),report.url,new Headers());
  const getText=()=>{const model=liveSector(report); assert.ok(!('missing' in model));return model.rows.find(row=>row.slot===1)?.edit[1]};
  assert.equal(getText(),'');
  p.siteEditing=captureSiteEditing(load('<main>'+field+'<p>이번 주말에만 모든 온라인 구매 고객에게 배송비를 지원합니다.</p><p>'+intro+'</p></main>'),report.url,new Headers());
  assert.equal(getText(),intro);
});
