import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import Match, { landingCues } from '../app/lab/Match';
import { AdView } from '../app/sample/AdDemo';
import { compareClaims } from '../lib/labReview';
import type { ExtractedWebsiteData } from '../lib/extractWebsite';
import type { MarketingReport } from '../lib/reportSchema';
import { radarReviewReport } from './fixtures/radar-review-report';

const url = 'https://our.example/item?sku=1';
const target = 'https://our.example/product/42?option=red';
function capture() {
  const report: MarketingReport = radarReviewReport();
  report.url = url;
  report.pageEvidence = {
    ...report.pageEvidence!,
    requestedUrl: url,
    finalUrl: target,
    title: '상품 소개',
    h1: ['데일리 머그'],
    ctaButtons: ['장바구니 담기'],
    bodyText: '데일리 머그\n판매가 12,800원\n판매 중\n장바구니 담기',
  };
  const diagnostics: Partial<NonNullable<MarketingReport['siteDiagnostics']>> = {
    targetUrl: target,
    limited: false,
    pages: [
      {
        url: target,
        noindex: false,
        productOffer: {
          product: '데일리 머그',
          fields: [
            { id: 'price', label: '판매가', page: '12800', markup: '8900', state: 'mismatch' },
            { id: 'currency', label: '통화', page: 'KRW', markup: 'KRW', state: 'match' },
            { id: 'inventory', label: '재고', page: '판매 중', markup: '판매 중', state: 'match' },
          ],
        },
        title: '데일리 머그',
        description: '',
        canonicals: [],
        twitterCard: false,
        jquery: [],
        analytics: [],
        backgroundCandidates: 0,
        medicalRelevant: false,
        medical: [],
      },
    ],
  };
  report.siteDiagnostics = diagnostics as NonNullable<MarketingReport['siteDiagnostics']>;
  return report;
}
function measured(claim: string, text: string) {
  const page: Partial<ExtractedWebsiteData> = {
    url,
    finalUrl: target,
    contentTypeOk: true,
    title: '데일리 머그',
    h1: ['데일리 머그'],
    h2: [],
    h3: [],
    buttons: [],
    ctaButtons: [],
    bodyText: '상품 정보를 확인하고 원하는 옵션을 골라 주세요. 문의는 고객센터로 연락해 주세요.\n' + text,
  };
  return compareClaims(page as ExtractedWebsiteData, [claim]);
}

test('the paid form presents observed landing cues without pre-filling real ads or submitting a scan', () => {
  const report = capture();
  const $ = load(renderToStaticMarkup(React.createElement(Match, { demo: false, ocr: true, report })));
  assert.deepEqual(
    $('.adx-capture dd')
      .toArray()
      .map((el) => $(el).text()),
    ['데일리 머그', '12,800원', '판매 중', '장바구니 담기'],
  );
  assert.equal($('.adx-capture button[type=button][aria-pressed=false]').text(), '페이지 문구로 테스트');
  assert.equal($('textarea').val(), '');
  assert.equal($('input[name=url]').val(), url);
  assert.equal($('.adx-ring,.adx-row,.adx-trial-result').length, 0);
  assert.doesNotMatch($.text(), /8,900|8900|가상 광고/);
  const standalone = load(
    renderToStaticMarkup(React.createElement(Match, { demo: false, ocr: false, initialUrl: url })),
  );
  assert.equal(standalone('.adx-capture').length, 0);
});

test('cues follow only recorded redirects and never use a different variant or schema-only values', () => {
  const report = capture();
  assert.deepEqual(landingCues(report, url), landingCues(report, target));
  assert.deepEqual(landingCues(report, url + '1'), []);
  assert.deepEqual(landingCues(report, target.replace('red', 'blue')), []);
  report.siteDiagnostics!.pages[0].url = target + '2';
  assert.deepEqual(
    landingCues(report, url).map((c) => c.text),
    ['데일리 머그', '장바구니 담기'],
  );
  report.siteDiagnostics!.pages[0].url = target;
  report.pageEvidence!.bodyText = '판매가 미확정';
  assert.deepEqual(
    landingCues(report, url).map((c) => c.text),
    ['데일리 머그', '장바구니 담기'],
  );
  report.siteDiagnostics!.limited = true;
  assert.deepEqual(landingCues(report, url), []);
  report.siteDiagnostics!.limited = false;
  report.pageEvidence!.requestedUrl = target;
  assert.deepEqual(landingCues(report, url), []);
});

test('trial rendering keeps the ad creative, ad labels and ad-specific tasks out of the result', () => {
  const data = measured('무료배송', '5만 원 이상 구매 시 무료배송');
  const $ = load(
    renderToStaticMarkup(
      React.createElement(AdView, { data, trial: true, image: 'data:image/jpeg;base64,YQ==' }),
    ),
  );
  assert.equal($('.adx-original-image,.adx-check').length, 0);
  assert.match($('.adx-kicker,.sv-kicker').text(), /테스트 문구/);
  assert.match($('.adx-brand').text(), /테스트 원문/);
  assert.doesNotMatch($.text(), /광고 원문|광고 문구 초안|실제 광고/);
});

test('numeric units and negative or limited claims cannot be presented as verified ad copy', () => {
  for (const [claim, proof] of [
    ['1개', '1개월'],
    ['10시', '10시간'],
    ['10개', '10개입'],
    ['무료배송', '무료배송 지원 안 함'],
    ['무료배송', '무료배송 대상에서 제외됩니다'],
    ['30% 할인', '30% 할인이 적용되지 않습니다'],
    ['무료배송', '무료배송 미적용'],
  ]) {
    const data = measured(claim, proof);
    assert.equal(data.rows[0].status, 'review', proof);
    assert.equal(data.score, 0);
    const $ = load(renderToStaticMarkup(React.createElement(AdView, { data })));
    assert.equal($('.adx-editor input').val(), '', proof);
  }
  for (const proof of [
    '무료배송 회원 전용',
    '무료배송\n5만 원 이상 구매 시',
    '5만 원 이상 구매 시\n무료배송',
  ]) {
    const row = measured('무료배송', proof).rows[0];
    assert.equal(row.status, 'review', proof);
    assert.match(row.evidence, /전용|이상/);
  }
  for (const proof of ['오전 10시', '대여 10시간', '1개월 구독', '상품 1개', '회원 전용 무료배송']) {
    assert.equal(measured(proof, proof).score, 100, proof);
  }
});

test('the evidence retains the matched source after normalization in a long paragraph', () => {
  const result = measured('첫 구매 무료배송', '상품정보'.repeat(70) + ' 첫구매 무료 배송');
  assert.equal(result.score, 100);
  assert.match(result.rows[0].evidence, /첫구매 무료 배송/);
});

test('saved ad cues choose the first usable heading and distinct button on this landing page', () => {
  const report = capture();
  const page = report.pageEvidence!;
  page.h1 = ['   ', 'x', '가'.repeat(111), '실제 제목', '다음 제목'];
  page.ctaButtons = ['실제 제목', ' ', '구매하기', '예약하기'];
  const cues = landingCues(report, url);
  assert.deepEqual(cues[0], { label: '대표 제목', text: '실제 제목' });
  assert.deepEqual(cues.at(-1), { label: '행동 버튼', text: '구매하기' });
  page.h1 = [' '];
  assert.deepEqual(landingCues(report, url)[0], { label: '검색 제목', text: page.title });
  page.metadataTruncated = { title: true, description: false };
  assert.equal(landingCues(report, url).some((c) => c.label.includes('제목')), false);
});
