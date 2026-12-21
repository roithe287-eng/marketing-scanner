import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { diagnosisAxes } from '../lib/diagnosisVisuals';
import type { Reading } from '../lib/lab';
import TrendDemo, { TrendView, watchSelectedReading } from '../app/sample/TrendDemo';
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
  assert.equal($('.sv-snapshot-row').first().text(), 'SEO 기본0점');
  assert.equal($('.sv-snapshot-track > span').first().attr('style'), 'width:0%');
  assert.equal($('.sv-snapshot-row').last().text(), '종합점수78점');
  assert.equal($('.sv-snapshot-track > span').last().attr('style'), 'width:78%');
  assert.match($('.sv-trend-action').text(), /검색 제목 변경.*개발자 검수.*중복 확인/);
  assert.equal($('.sv-trend-grid button').length, diagnosisAxes.length);
  assert.equal(
    $('.sv-trend-grid polyline,.sv-trend-replay,.sv-trend-jump,.sv-trend-balance,.sv-trend-delta').length,
    0,
  );
});

test('a single capture shows two fixed-scale scores and the actual Korean timestamp, even for ties', () => {
  for (const score of [0, 72.5, 100]) {
    const $ = render([row(0, score), row(0, score)]);
    const snapshot = $('.sv-trend-snapshot[role=img]');
    assert.equal(snapshot.length, 1);
    assert.match(snapshot.find('.sv-snapshot-head').text(), /12\.21 00:01 기준 · 한국 시간.*100점 만점/);
    assert.equal(snapshot.find('.sv-snapshot-row').length, 2);
    assert.equal(snapshot.find('.sv-snapshot-track > span').length, 2);
    snapshot.find('.sv-snapshot-row').each((_, node) => {
      assert.equal($(node).find('strong').text(), score + '점');
      assert.equal($(node).find('.sv-snapshot-track > span').attr('style'), 'width:' + score + '%');
    });
    assert.match($('.sv-trend-story').text(), /한 건.*최근 7일.*두 번 이상/);
    assert.equal($('.sv-trend-board').attr('aria-label'), '항목별 진단 점수');
    assert.equal($('.sv-trend-dot,.sv-trend-plot,.sv-trend-moment,.sv-trend-replay,.sv-trend-tabs').length, 0);
    assert.equal($('button.sv-trend-day').length, 0);
  }
});

test('health keeps identical readings distinct within a Korean minute without creating a peak', () => {
  const $ = render([row(2000, 100), row(0, 100), row(0, 100)]);
  assert.equal($('.sv-trend-snapshot').length, 0);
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

test('returning to a hidden history reveals the chosen date and clears observers on exit', () => {
  for (const fixed of [0, 78]) {
    let resize: (() => void) | undefined;
    class Observer {
      constructor(private fn: () => void) {}
      observe(target: HTMLElement) {
        assert.equal(target, viewport);
        resize = this.fn;
      }
      disconnect() {
        resize = undefined;
      }
    }
    const viewport = {
      ownerDocument: { defaultView: { ResizeObserver: Observer } },
      scrollLeft: 0,
      scrollWidth: 1000,
      clientWidth: 0,
      getBoundingClientRect() {
        return { left: 10, right: 10 + this.clientWidth, width: this.clientWidth };
      },
      querySelector(selector: string) {
        if (selector === 'th') return fixed ? { getBoundingClientRect: () => ({ width: fixed }) } : null;
        assert.equal(selector, 'button[aria-pressed=true]');
        const left = 610 - this.scrollLeft;
        return { getBoundingClientRect: () => ({ left, right: left + 60, width: 60 }) };
      },
    };
    const stop = watchSelectedReading(viewport as unknown as HTMLElement);
    assert.equal(viewport.scrollLeft, 0);
    viewport.clientWidth = 300;
    resize!();
    assert.equal(viewport.scrollLeft, 480 - fixed / 2);
    viewport.scrollLeft = 500;
    resize!();
    assert.equal(viewport.scrollLeft, 500, 'keep an already visible selection in place');
    viewport.clientWidth = 150;
    resize!();
    assert.equal(viewport.scrollLeft, 555 - fixed / 2);
    stop!();
    assert.equal(resize, undefined);
  }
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
