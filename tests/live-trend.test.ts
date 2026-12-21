import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { diagnosisAxes } from '../lib/diagnosisVisuals';
import type { Reading } from '../lib/lab';
import TrendDemo, { TrendView } from '../app/sample/TrendDemo';
import { history } from '../app/lab/examples';

const start = Date.UTC(2026, 11, 20, 15, 1);
function row(ms: number, score: number, patch: Partial<Reading['scores']> = {}): Reading {
  return {
    group: 'test-reading',
    label: 'site.example',
    at: start + ms,
    total: score,
    scores: {
      ...Object.fromEntries(diagnosisAxes.map((axis) => [axis.key, score])),
      ...patch,
    } as Reading['scores'],
  };
}
function render(group: Reading[]) {
  const html = renderToStaticMarkup(React.createElement(TrendView, { group }));
  assert.doesNotMatch(html, /NaN|Infinity|undefined|온결|첫 구매 할인/);
  return load(html);
}

test('health shows no invented dates or comparison for empty, incomplete and first readings', () => {
  for (const group of [[], [row(-1, 101)], [row(0, 75, { seo: Number.NaN })]]) {
    const $ = render(group);
    assert.ok($('[role="status"]').length);
    assert.equal($('.sv-trend-day').length, 0);
  }
  const one = row(0, 78, { seo: 0 });
  one.guides = { seo: { owner: '개발자', edit: '검색 제목 변경', check: '중복 확인' } };
  const $ = render([one]);
  assert.equal($('.sv-trend-day').length, 1);
  assert.match($('.sv-trend-day').attr('aria-label')!, /SEO 기본 0점, 종합 78점/);
  assert.match($('.sv-trend-action').text(), /검색 제목 변경.*개발자 검수.*중복 확인/);
  assert.equal($('.sv-trend-grid button').length, diagnosisAxes.length);
  assert.equal(
    $('.sv-trend-grid polyline,.sv-trend-replay,.sv-trend-jump,.sv-trend-balance,.sv-trend-delta').length,
    0,
  );
});

test('health keeps identical readings distinct within a Korean minute without creating a peak', () => {
  const $ = render([row(2000, 100), row(0, 100), row(0, 100)]);
  assert.equal($('.sv-trend-day').length, 2);
  assert.match($('.sv-trend-day').first().attr('aria-label')!, /12\.21 00:01 \(1회차\)/);
  assert.match($('.sv-trend-day[aria-pressed=true]').text(), /2회차/);
  assert.equal($('.sv-trend-jump').length, 0);
  assert.match($('.sv-trend-counts').text(), /상승 0유지 8하락 0/);
  assert.equal($('.sv-trend-stroke').attr('points'), '25,50 75,50');
});

test('health follows the actual decline, score scale, and axis counts for four reports', () => {
  const $ = render([
    row(0, 60, { cta: 84 }),
    row(60000, 66, { cta: 59 }),
    row(120000, 67, { cta: 61 }),
    row(180000, 68, { cta: 65, seo: 60 }),
  ]);
  assert.match($('.sv-trend-pulse').text(), /CTA 명확도/);
  assert.equal($('.sv-trend-delta').text(), '-19점');
  assert.equal($('.sv-trend-total b').text(), '+8점');
  assert.equal($('.sv-trend-counts').text(), '상승 6유지 1하락 1');
  assert.match($('.sv-trend-jump').text(), /00:01.*00:02.*25점 하락/);
  assert.equal($('.sv-trend-baseline option:not([disabled])').length, 1);
  assert.match($('.sv-trend-meter span').first().attr('style')!, /75%/);
  assert.match($('.sv-trend-meter span').last().attr('style')!, /12.5%/);
});

test('health renders the entire archive in time order and selects the newest matching record', () => {
  const rows = Array.from({ length: 50 }, (_, i) => row(i * 60000, i));
  const $ = render([...rows.reverse(), { ...row(-1, 88), group: 'different-method' }]);
  assert.equal($('.sv-trend-day').length, 50);
  assert.equal($('.sv-trend-navigation span').text(), '50 / 50회');
  assert.match($('.sv-trend-day').first().attr('aria-label')!, /종합 0점/);
  assert.match($('.sv-trend-day[aria-pressed=true]').attr('aria-label')!, /종합 49점/);
  assert.equal($('.sv-trend-stroke').attr('points')!.split(' ').length, 50);
  assert.equal($('.sv-trend-spark').first().find('polyline').attr('points')!.split(' ').length, 50);
});

test('health example and live share the same visuals and controls while keeping product copy separate', () => {
  const demo = load(renderToStaticMarkup(React.createElement(TrendDemo)));
  const live = render(history);
  for (const section of ['.sv-trend-hero', '.sv-trend-grid', '.sv-trend-jump']) {
    assert.equal(demo(section).html(), live(section).html());
  }
  assert.match(demo('.sv-trend-action').text(), /첫 구매 할인/);
  assert.notEqual(demo('.sv-trend-action').text(), live('.sv-trend-action').text());
});
