import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import type { MarketingReport } from '../lib/reportSchema';
import Compare from '../app/lab/Compare';
import { radarReviewReport } from './fixtures/radar-review-report';

type Candidate = NonNullable<MarketingReport['competitorAnalysis']>['competitors'][number];
const peer = (host: string, fields: Partial<Candidate>): Candidate => ({
  domain: host,
  link: 'https://' + host,
  rank: 1,
  title: '검색 자료 제목',
  description: '검색 자료 요약',
  ...fields,
});
function saved(...competitors: Candidate[]) {
  const r = radarReviewReport();
  r.competitorAnalysis = { searchKeyword: '유학', competitors };
  return r;
}
function render(report: MarketingReport, demo = false) {
  return load(renderToStaticMarkup(React.createElement(Compare, { report, demo })));
}
test('paid comparisons initially show collected text per site and signal without fabricated scores or a new scan', () => {
  const r = saved(
    peer('first.example', {
      metaTitle: '어학연수 지원',
      metaDescription: '접수 요건 확인',
      ctaTexts: ['접수하기'],
    }),
    peer('second.example', { metaTitle: '대학 진학', h1: '지원 요강', ctaTexts: ['원서 보내기'] }),
    peer('third.example', { metaTitle: '해외 대학 입학', metaDescription: '신청 일정' }),
  );
  const $ = render(r);
  assert.equal($('.rv-saved h3 em').text(), '3곳');
  assert.equal($('.rv-saved-switch button[type=button]').length, 4);
  assert.deepEqual(
    $('.rv-saved-switch span')
      .map((_, n) => $(n).text())
      .get(),
    ['3곳과 비교 가능', '2곳과 비교 가능', '1곳과 비교 가능', '2곳과 비교 가능'],
  );
  assert.deepEqual(
    $('.rv-saved dl:not([hidden]) dd')
      .map((_, n) => $(n).text())
      .get(),
    [r.pageEvidence!.title, '어학연수 지원', '대학 진학', '해외 대학 입학'],
  );
  assert.equal($('.rv-saved dl[aria-label="행동 버튼"] dd').eq(1).text(), '접수하기');
  assert.equal($('.rv-saved dl[aria-label="메타 설명"] dd').eq(2).text(), '원문 미확보');
  assert.equal($('.rv-picks button[type=button]').length, 2);
  assert.deepEqual(
    $('input[name=site]')
      .map((_, n) => $(n).val())
      .get(),
    [r.url, '', ''],
  );
  assert.equal($('.rv-hero,.ml-radar,.ml-lock').length, 0);
  assert.match($('.ml-submit').text(), /성공 시.*한도 1회/);
  assert.doesNotMatch($('.rv-saved').text(), /검색 자료|점수|순위|해온치과|NaN/);
  assert.equal(render(r, true)('.rv-saved').length, 0);
});

test('source matching omits unverified, failed, self, duplicate and unsafe sites and does not reveal query values', () => {
  const r = saved(
    peer('education.example.org', { h1: '자사 중복' }),
    peer('down.example', { h1: '수집 실패', fetchError: 'timeout' }),
    peer('review.example', { h1: '검토 대상', relevance: 'needs_review' }),
    peer('snippet.example', { h1: '검토 대상', relevanceBasis: 'search_snippet' }),
    peer('bad.example', { h1: '잘못된 주소', link: 'javascript:bad' }),
    peer('old.example', { h1: '해외 대학 상담', finalUrl: 'https://new.example/entry?tracking=secret' }),
    peer('www.new.example', { h1: '후보 중복' }),
    peer('blank.example', { h1: '  ', ctaTexts: [' '] }),
  );
  const $ = render(r);
  assert.equal($('.rv-saved h3 em').text(), '1곳');
  assert.equal($('.rv-picks button').length, 1);
  assert.equal($('.rv-saved dl:not([hidden])').attr('aria-label'), '대표 제목 H1');
  assert.match($('.rv-saved').text(), /new.example/);
  assert.doesNotMatch(
    $.html(),
    /검색 자료|자사 중복|수집 실패|검토 대상|후보 중복|잘못된 주소|tracking|secret|old\.example/,
  );
});

test('an unrelated capture cannot fill our text and a partial title cannot produce a common measurement', () => {
  const r = saved(
    peer('site.example', {
      metaTitle: '지원 조건',
      metadataTruncated: { title: true, description: false },
      ctaTexts: ['신청서 작성'],
    }),
  );
  r.pageEvidence!.requestedUrl = r.url + 'other';
  r.competitorAnalysis!.ourSite = {
    url: r.url,
    domain: 'education.example.org',
    title: '기존 안내',
    metaDescription: '',
    h1: '',
  };
  const $ = render(r);
  assert.match($('.rv-saved').text(), /기존 안내/);
  assert.match($('.rv-saved').text(), /공통 항목이 없어 비교를 보류/);
  assert.match($('.rv-saved').text(), /일부만 저장되어 비교 보류/);
  assert.match($('.rv-saved').text(), /자사 원문 부족으로 비교 보류/);
  assert.doesNotMatch($('.rv-saved').text(), /어학연수 상담|곳과 비교 가능/);
  r.competitorAnalysis!.ourSite.url = r.url + 'another';
  assert.doesNotMatch(render(r)('.rv-saved').text(), /기존 안내/);
});

test('incomplete collection shows its status and keeps the editable form available', () => {
  const r = saved(peer('empty.example', {}));
  r.competitorStatus = { status: 'pending', message: '수집 중' };
  const $ = render(r);
  assert.match($('.rv-saved-empty [role=status]').text(), /확인하고 있습니다/);
  assert.equal($('.rv-saved,.rv-picks,.rv-hero').length, 0);
  assert.equal($('input[name=site]:enabled').length, 3);
  assert.match($('.rv-saved-empty details').text(), /어학연수 상담/);
});

test('saved comparison shows attempted, readable and eligible counts without inventing a rival', () => {
  const r = saved();
  const analysis = r.competitorAnalysis!;
  const dropped = { link: 'https://irrelevant.example/?hidden=yes', domain: 'irrelevant.example', title: '', reason: '비교 조건 불일치' };
  analysis.filtering = { policyVersion: 3, reviewedCount: 3, metadataCheckedCount: 3,
    excluded: [dropped, { ...dropped, link: 'https://other.example/' }, { ...dropped, reason: '조회 실패' }] };
  analysis.research = {
    version: 2, capturedAt: new Date().toISOString(), provider: 'public_web', requestedCount: 3,
    returnedCount: 3, apiStart: 1, totalDocuments: null, searchVolumeStatus: 'not_measured',
    keywordReason: '', keywordEvidence: [], alternatives: [], attemptedKeywords: [], eligibleCount: 3,
    budgetDeferredCount: 0, successfulPages: 2, selectedCount: 0, selectionStatus: 'no_relevant_candidates',
  };
  const $ = render(r);
  assert.deepEqual($('.rv-coverage ol strong').map((_, e) => $(e).text()).get(), ['3곳', '2곳', '0곳']);
  assert.match($('.rv-coverage p').text(), /나머지 1곳은 원문 미확인/);
  assert.deepEqual($('.rv-coverage ul b').map((_, e) => $(e).text()).get(), ['2건', '1건']);
  assert.equal($('.rv-coverage a').attr('href'), '#report-view-competition-map');
  assert.doesNotMatch($('.rv-coverage').html() ?? '', /irrelevant\.example/);
  analysis.research.successfulPages = 0;
  const missing = render(r);
  assert.equal(missing('.rv-coverage ol strong').last().text(), '판정 보류');
  r.competitorStatus = { status: 'pending', message: '조회 중' };
  assert.equal(render(r)('.rv-coverage').length, 0);
});
