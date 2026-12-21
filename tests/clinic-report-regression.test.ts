import test from 'node:test';
import assert from 'node:assert/strict';
import {websiteHttp} from '../lib/security/safeFetch';
import {extractWebsite} from '../lib/extractWebsite';
import {reviewIndustry} from '../lib/industryClassifier';
import {buildCompetitionScope} from '../lib/competitionScope';
import {finalizeReportEvidence} from '../lib/evidenceReview';
import {MarketingReportSchema} from '../lib/reportSchema';
import {companyFields} from '../lib/companyFields';
import {visitorProfiles} from '../lib/visitorProfiles';
import {fixture} from './fixtures/report';

const url='https://www.example.com/';
const mockPage=(html:string)=>async (input:string|URL)=>new Response(
  String(input).endsWith('/robots.txt')?'User-agent: *\nAllow: /':html,
  {headers:{'content-type':'text/html; charset=utf-8'}},
);

test('a hospital equipment menu with a nonempty description is not a manufacturer catalogue',async t=>{
  t.mock.method(websiteHttp,'fetch',mockPage(`
    <html lang="ko"><head><title>한빛한방병원</title>
    <meta name="description" content="입원치료 및 야간진료 안내"></head>
    <body><h1>한빛한방병원</h1><h2>주사/검사</h2>
    <p>의료장비</p><p>장비소개</p><p>체외충격파</p><p>진료시간</p>
    <p>한의과 진료 및 재활치료, 초진과 입원 안내를 확인하세요.</p>
    <a href="/contact">빠른 상담 신청</a></body></html>`));
  const page=await extractWebsite(url);
  page.industryDecision=reviewIndustry(page);
  assert.equal(page.industryDecision.status,'matched');
  assert.equal(page.industryDecision.category,'medical');
  assert.equal(buildCompetitionScope(page)?.profile,'medical');
  const report=MarketingReportSchema.parse(finalizeReportEvidence({...fixture,url},page));
  assert.equal(report.sitePurpose?.sector?.id,'medical');
  assert.ok(report.checklist?.some(c=>c.id==='price_info'&&c.status==='review'));
});

test('company and visitor profiles finish without price checks and keep actual fee signals',async t=>{
  t.mock.method(websiteHttp,'fetch',mockPage(`
    <html lang="ko"><head><title>한빛 안내</title></head>
    <body><h1>이용 안내</h1><p>이용 대상과 신청 방법, 담당 부서와 기술 지원 관련 자료를 확인하세요.</p>
    <a href="/about">자세히 보기</a></body></html>`));
  const page=await extractWebsite(url);
  const input={...fixture,url,priorityRoadmap:{...fixture.priorityRoadmap,immediately:['가격표 추가']}};
  for(const {label,category} of [...companyFields,...visitorProfiles]){
    const industryDecision={status:'matched' as const,sourceUrl:url,category,label,evidence:[]};
    for(const priced of [false,true]){
      const data={...page,industryDecision,bodyText:page.bodyText+(priced?'\n이용료 및 견적 안내':'')};
      const report=MarketingReportSchema.parse(finalizeReportEvidence(input,data));
      assert.equal(report.sitePurpose?.label,label);
      assert.equal(report.sitePurpose?.pricingObserved,priced,label);
      const item=report.checklist?.find(c=>c.id==='price_info');
      assert.equal(item?.status,priced?'review':'not_applicable',label);
      if(!priced){
        assert.doesNotMatch(item.guide,/표로 작성/,label);
        assert.deepEqual(report.priorityRoadmap.immediately,[],label);
      }
      assert.equal(report.evidenceReview?.criteria.length,6,label);
    }
  }
});

test('veterinary care and actual medical suppliers keep their own categories',async t=>{
  const fetch=t.mock.method(websiteHttp,'fetch',mockPage(`
    <html lang="ko"><head><title>한빛 동물병원</title>
    <meta name="description" content="강아지 고양이 진료 및 재활치료"></head>
    <body><h2>주사/검사</h2><p>의료장비</p><p>장비소개</p><p>체외충격파</p>
    <p>진료시간 안내</p><p>반려동물 검진 및 입원 안내를 확인하세요.</p>
    <address>부산광역시 해운대구 센텀로 12</address></body></html>`));
  const vet=reviewIndustry(await extractWebsite(url));
  assert.equal(vet.status,'matched');
  assert.equal(vet.category,'pet');
  fetch.mock.mockImplementation(mockPage(`
    <html lang="ko"><head><title>한빛 의료기기 제조기업</title>
    <meta name="description" content="의료장비를 개발하고 공급하는 제조기업입니다."></head>
    <body><h2>제품소개</h2><p>의료기기 제조</p><p>병원용 진단장비</p>
    <p>진료 시간에 맞춰 장비를 공급합니다.</p></body></html>`));
  const supplier=reviewIndustry(await extractWebsite(url));
  assert.equal(supplier.status,'matched');
  assert.equal(supplier.category,'manufacturing');
  assert.equal(supplier.label,'의료기기·진단 장비');
});

test('a clinic search title needs one explicit operator name at the same address',async t=>{
  const address='부산광역시 서구 구덕로 179';
  const title='부산서구 다온의원';
  const disclosure=(name:string,road=address)=>`<p><span>${name} &nbsp; 대표자 : 홍길동</span> 주소 : ${road}</p>`;
  const page=(footer:string,extra='')=>`<head><title>${title}</title></head>
    <body><h1>다온의원</h1><p>진료시간과 진료과목, 입원치료 및 예약을 안내합니다.</p>
    <address>${address}</address>${extra}<div id="footer">${footer}</div></body>`;
  const fetch=t.mock.method(websiteHttp,'fetch',mockPage(page(disclosure('다온의원'))));
  const read=async()=> (await extractWebsite(url)).diagnosticSeed?.page.localPlaceEvidence;
  const clinic=await read();
  assert.equal(clinic?.name,'다온의원');
  assert.equal(clinic?.address,address);
  for(const html of [
    page(''),page(disclosure('다온의원','부산광역시 서구 구덕로 180')),
    page(disclosure('새빛의원')),page(disclosure('다온의원')+disclosure('새빛의원')),
    page('<div hidden>'+disclosure('다온의원')+'</div>'),page('',disclosure('다온의원')),
  ]){
    fetch.mock.mockImplementation(mockPage(html));
    assert.equal((await read())?.name,title);
  }
});
