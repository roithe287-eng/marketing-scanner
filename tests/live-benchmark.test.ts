import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { BenchmarkView } from '../app/sample/BenchmarkDemo';
import type { IndustryBenchmark, IndustryMetric } from '../lib/reportSchema';
import type { Reading } from '../lib/lab';

const metric: IndustryMetric = {
  key: 'cta', label: '수강 신청', ours: 62.4, average: 77.3, topTen: 90,
  gapVsAverage: -14.9, gapVsTopTen: -27.6, status: 'below_avg',
};
const report: IndustryBenchmark = {
  methodVersion: 2, windowDays: 90, category: 'education', categoryLabel: '온라인 교육',
  sampleSize: 26, hasSufficientSample: true, summary: '',
  metrics: [
    { ...metric, key: 'trust', label: '강사 소개', ours: 95, gapVsAverage: 17.7, gapVsTopTen: 5, status: 'above_top' },
    metric,
  ],
};

function render(benchmark?: IndustryBenchmark | null, guides?: Reading['guides']) {
  const $ = load(renderToStaticMarkup(React.createElement(BenchmarkView, { benchmark, guides })));
  assert.doesNotMatch($.text(), /온결|수분 크림|첫 구매|쿠폰|뷰티·미용|124곳|가상 사례|수정 예시|NaN|undefined|Infinity/);
  return $;
}

test('live benchmark plots supplied scores and uses the selected metric’s guide', () => {
  const $ = render(report, {
    cta: { owner: '교육팀', edit: '신청 전에 수강 기간을 알려주세요.', check: '신청 전 기간을 읽을 수 있나요?' },
  });
  assert.match($('.bmd-source').text(), /온라인 교육 26곳 · 표본 평균/);
  assert.equal($('.bmd-row').length, 2);
  assert.equal($('.bmd-row').first().attr('aria-label'), '수강 신청 우리 62.4점, 표본 평균 77.3점, 차이 -14.9점');
  assert.equal($('.bmd-row').last().find('strong').text(), '+17.7점');
  assert.equal($('.bmd-dial .bmd-figure').text(), '62.4');
  assert.equal($('.bmd-choices button').last().attr('aria-label'), '표본 90백분위 90점');
  assert.equal($('input[type=range]').attr('min'), '62.4');
  assert.equal($('input[type=range]').attr('value'), '77.3');
  assert.match($('.bmd-caption').text(), /현재 대비 \+14\.9점/);
  assert.match($('.bmd-new').text(), /교육팀.*수강 기간/);
  assert.match($('.bmd-check').text(), /신청 전 기간을 읽을 수 있나요/);
  assert.match($('.bmd-method').text(), /최근 90일/);
});

test('a single valid score at the maximum can tie both references without an invalid slider', () => {
  const perfect = { ...metric, ours: 100, average: 100, topTen: 100, gapVsAverage: 0, gapVsTopTen: 0 };
  const $ = render({ ...report, sampleSize: 10, metrics: [perfect] });
  assert.equal($('.bmd-title em').text(), '0점');
  assert.equal($('.bmd-nav button[disabled]').length, 2);
  assert.equal($('.bmd-pin[visibility=hidden]').length, 1);
  assert.equal($('input[type=range]').length, 0);
  assert.match($('.bmd-ceiling').text(), /100점 만점/);
  assert.match($('.bmd-summary').text(), /낮은 영역 0개 · 기준 이상 1개/);
});

test('partial benchmarks keep real zero scores, reject malformed and duplicate rows, and use neutral guidance', () => {
  const $ = render({
    ...report,
    metrics: [
      { ...metric, key: 'firstView', ours: NaN },
      { ...metric, key: 'trust', average: 107 },
      { ...metric, key: 'seo', topTen: -1 },
      { ...metric, key: 'custom', label: '강의 목록', ours: 0, average: 74.52, gapVsAverage: -74.52 },
      { ...metric, key: 'custom' },
    ],
  });
  assert.equal($('.bmd-row').length, 1);
  assert.equal($('.bmd-row').first().attr('aria-label'), '강의 목록 우리 0점, 표본 평균 74.52점, 차이 -74.52점');
  assert.equal($('input[type=range]').attr('step'), '0.01');
  assert.match($('.bmd-method').text(), /1개 항목만 표시/);
  assert.match($('.bmd-check').text(), /같은 주소를 다시 진단/);
});

test('missing, legacy, unclassified and insufficient samples never produce benchmark scores', () => {
  for (const data of [
    undefined, null, { ...report, methodVersion: undefined }, { ...report, category: 'etc' as const },
    { ...report, sampleSize: 9 }, { ...report, sampleSize: -1 }, { ...report, hasSufficientSample: false },
    { ...report, metrics: [] }, { ...report, metrics: [{ ...metric, topTen: Infinity }] },
  ]) {
    const $ = render(data);
    assert.equal($('.bmd-empty[role=status]').length, 1);
    assert.equal($('.bmd-dial, .bmd-row, input[type=range]').length, 0);
  }
  const waiting = render({ ...report, sampleSize: 7, hasSufficientSample: false });
  assert.equal(waiting('progress').attr('value'), '7');
  assert.equal(waiting('progress').attr('max'), '10');
  assert.match(waiting('.bmd-empty').text(), /온라인 교육 표본 수집 중/);
});
