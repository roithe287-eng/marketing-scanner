import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { ToolPanel } from '../app/lab/Lab';
import { RecallResult } from '../app/lab/Recall';
import { RecallView } from '../app/sample/FiveSecond';
import { labIds, type TestStats } from '../lib/lab';
import { radarReviewReport } from './fixtures/radar-review-report';

const fields = ['별나루', '섬 여행 가이드', '첫 예약 무료 셔틀', '일정 예약'];
function source() {
  const report = radarReviewReport();
  assert.ok(report.pageEvidence);
  return {
    ...report,
    meta: { siteName: fields[0], ogImage: 'https://separate.example.org/image.png' },
    exampleCopy: { ...report.exampleCopy, heroHeadline: '추천 문구로만 사용' },
    pageEvidence: {
      ...report.pageEvidence,
      h1: [fields[1]],
      h2: ['필독 공지', fields[2]],
      ctaButtons: [fields[3]],
    },
  };
}
function panel(report = source(), enabled = true) {
  return load(
    renderToStaticMarkup(
      React.createElement(ToolPanel, {
        active: 'recall',
        demo: false,
        report,
        session: { access: { kind: 'loading' }, enabled: enabled ? labIds : [], refresh: async () => {} },
      }),
    ),
  );
}

test('a live report offers traceable copy as opt-in cues without auto-upload or measured results', () => {
  const $ = panel();
  assert.deepEqual(
    $('.sv-five-cues b')
      .toArray()
      .map((el) => $(el).text()),
    fields,
  );
  assert.equal($('.sv-five-cues button[type=button]').length, 4);
  assert.equal($('.sv-five-start').text(), '진단 문구 5초 보기');
  assert.equal($('form input[name=key]').length, 4);
  $('form input[name=key]').each((_, el) => {
    assert.equal($(el).val() || '', '');
  });
  assert.equal($('img, dialog[open], [data-result], .sv-five-stat, input:checked').length, 0);
  assert.equal($('input[type=checkbox][required]').length, 1);
  assert.doesNotMatch($.html(), /separate\.example|추천 문구로만 사용|온결|수분 크림|가상 사례/);
});

test('product cues skip duplicate brand names and use only distinct, complete source text', () => {
  for (const brand of ['NUBIZIO', '롯데건설', '현대위아']) {
    const report = source();
    report.meta.siteName = brand;
    report.pageEvidence.h1 = [brand.toLowerCase(), brand.split('').join(' ')];
    report.pageEvidence.title = brand;
    const empty = panel(report);
    assert.equal(empty('.sv-five-cues b').eq(1).text(), '직접 입력');
    assert.equal(empty('.sv-five-cues > div').eq(1).find('button').length, 0);
    report.pageEvidence.title = brand + ' | 제품 소개';
    assert.equal(panel(report)('.sv-five-cues b').eq(1).text(), '제품 소개');
    report.pageEvidence.metadataTruncated = { title: true, description: false };
    assert.equal(panel(report)('.sv-five-cues b').eq(1).text(), '직접 입력');
    report.pageEvidence.h1.push('다음 대표 제목');
    assert.equal(panel(report)('.sv-five-cues b').eq(1).text(), '다음 대표 제목');
  }
});

test('customer service and order menus are not benefits, but concrete offers remain available', () => {
  const report = source();
  report.pageEvidence.h2 = ['고객 상담 센터/주문배송 문의', '주문·배송 안내', '고객지원', '쿠폰함', '배송 조회'];
  report.pageEvidence.description = '배송 안내 및 교환 문의';
  assert.equal(panel(report)('.sv-five-cues b').eq(2).text(), '직접 입력');
  for (const offer of ['무료배송', '오늘 주문 당일 배송', '첫 구매 쿠폰', '회원 10% 할인', '구매 시 2% 적립']) {
    report.pageEvidence.description = offer;
    assert.equal(panel(report)('.sv-five-cues b').eq(2).text(), offer);
  }
});

test('unrelated captures and invalid phrases never become keywords, and suspended creation is unavailable', () => {
  const foreign = source();
  foreign.pageEvidence.requestedUrl = 'https://unrelated.example.org/';
  const missing = panel(foreign);
  assert.equal(missing('.sv-five-draft').length, 0);
  const partial = source();
  partial.pageEvidence.ctaButtons = ['a', '업체@example.org', '계정,로그인', '가'.repeat(81)];
  partial.pageEvidence.h2 = [];
  partial.pageEvidence.description = '예약 절차 안내';
  const $ = panel(partial);
  assert.equal($('.sv-five-cues button').length, 2);
  assert.doesNotMatch($.html(), /업체@example|계정,로그인|가{81}/);
  const disabled = panel(source(), false);
  assert.equal(disabled('form, input[type=file], .sv-five-draft').length, 0);
  assert.match(disabled('[role=status]').text(), /기존 테스트의 결과 조회와 삭제/);
});

const none = { n: 0, hits: [0, 0, 0, 0] };
const measured = { n: 3, hits: [2, 3, 1, 0] };
function pair(a = none, b = none): TestStats {
  const groups = (row: typeof none) => [row, none, row, none];
  return {
    keys: fields,
    started: a.n + b.n,
    expires: 1900000000000,
    groups: groups({ n: a.n + b.n, hits: a.hits.map((n, i) => n + b.hits[i]) }),
    versions: [groups(a), groups(b)],
  };
}

test('a paired result follows whichever arm has responses, including the selected cohort', () => {
  for (const data of [pair(measured, none), pair(none, measured)]) {
    const $ = load(renderToStaticMarkup(React.createElement(RecallView, { data, group: 2 })));
    assert.equal(
      $('.sv-five-switch [aria-pressed=true]').text(),
      data.versions![0][2].n ? '수정 전' : '수정 후',
    );
    assert.match($('.sv-five-summary').text(), /응답 3건 중 1건에 포함33%/);
    assert.match($('.sv-five-next').text(), /첫 응답/);
    assert.doesNotMatch($('.sv-five-panel').text(), /%p|수정 후 최저|다음 테스트/);
  }
});

test('empty measurements distinguish no starts, unfinished participation and paused collection', () => {
  for (const [started, suspended] of [
    [0, false],
    [2, false],
    [0, true],
  ] as const) {
    const data = { ...pair(), started };
    const $ = load(renderToStaticMarkup(React.createElement(RecallResult, { data, suspended })));
    assert.equal($('.sv-five-wait li').length, 3);
    assert.match($('.sv-five-next').text(), suspended ? /중단/ : started ? /2명이 시작/ : /참여 링크를 공유/);
    assert.equal($('.sv-five-cell, .sv-five-peek').length, 0);
    assert.doesNotMatch($('.sv-five-stat').text(), /%/);
    assert.equal($('.sv-five-sort:disabled').length, 1);
  }
});

test('five-second preview never turns partial saved metadata into a complete title or a benefit', () => {
  const r = source();
  const page = r.pageEvidence;
  page.h1 = [];
  page.h2 = [];
  page.title = '잘린 제목';
  page.description = '무료 셔틀 제공';
  assert.equal(panel(r)('.sv-five-cues button').length, 4);
  page.metadataTruncated = { title: true, description: true };
  const $ = panel(r);
  assert.equal($('.sv-five-cues button').length, 2);
  assert.doesNotMatch($('.sv-five-draft').text(), /잘린 제목|무료 셔틀/);
  page.h1 = [fields[1]];
  page.h2 = [fields[2]];
  assert.equal(panel(r)('.sv-five-cues button').length, 4);
  page.h1 = [];
  page.h2 = [];
  delete page.metadataTruncated;
  page.title = '잘린 제목.'.padEnd(600, '가');
  page.description = '무료 셔틀 제공.'.padEnd(1600, '나');
  assert.equal(panel(r)('.sv-five-cues button').length, 2);
});
