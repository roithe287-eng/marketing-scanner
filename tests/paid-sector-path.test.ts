import assert from 'node:assert/strict';
import {test} from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {liveSector, sectorBrief} from '../lib/liveSector';
import type {MarketingReport} from '../lib/reportSchema';
import {SectorView} from '../app/sample/SectorView';

const source = 'https://example.com/course?class=1';
function capture(url = source, finalUrl = url, sourceUrl = finalUrl): MarketingReport {
  const intro = '실무 디자인 수업에 참여할 분들을 모집하고 있습니다.';
  const html = '<main><h1>입문반</h1><p>' + intro + '</p><a href="/ask">수업 문의</a></main>';
  return {
    ...fixture, url,
    pageEvidence: {
      version: 1, requestedUrl: url, finalUrl, capturedAt: '2026-01-02T03:00:00.000Z',
      title: '디자인 학교', description: intro, bodyText: intro, h1: ['입문반'], h2: [],
      bodyTruncated: false, ctaButtons: ['수업 문의'],
      siteEditing: captureSiteEditing(load(html), finalUrl, new Headers()),
    },
    industryDecision: {status: 'matched', sourceUrl, category: 'education', label: '디자인 교육', evidence: []},
    exampleCopy: {heroHeadline: '실무 디자인 입문반', subHeadline: '초급자를 위한 수업', ctaText: '수강 문의하기'},
  };
}

function view(report: MarketingReport) {
  return load(renderToStaticMarkup(React.createElement(SectorView, {report})));
}

test('partial sector edits stay in the correct position and keep compact selection indices', () => {
  for (let mask = 1; mask < 8; mask++) {
    const data = capture();
    const keys = ['heroHeadline', 'subHeadline', 'ctaText'] as const;
    const slots = [0, 1, 2].filter(i => mask & (1 << i));
    keys.forEach((key, i) => { if (!slots.includes(i)) data.exampleCopy[key] = ''; });
    const $ = view(data);
    assert.equal($('.sd-title .sd-target').length, Number(slots.includes(0)));
    assert.equal($('.sd-title .sd-target:not([data-field="0"])').length, 0);
    assert.deepEqual($('.sd-target').toArray().map(el => Number($(el).attr('data-field'))), slots);
    assert.deepEqual($('.sd-target .sd-mark').toArray().map(el => Number($(el).text())), slots.map((_, i) => i + 1));
    const model = liveSector(data);
    assert.ok(!('missing' in model));
    slots.forEach((slot, i) => {
      const text = sectorBrief(model.rows, 1 << i);
      assert.ok(text.includes(data.exampleCopy[keys[slot]]));
      assert.equal(text.match(/수정 검토/g)?.length, 1);
    });
  }
});

test('large multi-heading captures have short previews, full disclosure text and full handoff', () => {
  const data = capture();
  data.pageEvidence!.h1 = Array.from({length: 6}, (_, i) => String(i) + '한'.repeat(499));
  data.exampleCopy.heroHeadline = '👋'.repeat(100) + '마지막 문장';
  const $ = view(data);
  const original = data.pageEvidence!.h1.join('\n');
  for (const selector of ['.sd-old del', '.sd-new strong', '.sd-title .sd-value']) {
    const display = $(selector).text();
    assert.ok(Array.from(display).length <= 72);
    assert.ok(display.endsWith('…'));
    assert.doesNotMatch(display, /�/);
  }
  assert.equal($('.sd-full-copy[open]').length, 0);
  assert.deepEqual($('.sd-full-copy p').toArray().map(el => $(el).text()), [original, data.exampleCopy.heroHeadline]);
  assert.match($('.sd-length').text(), /3005자/);
  const model = liveSector(data);
  assert.ok(!('missing' in model));
  const brief = sectorBrief(model.rows, 1);
  assert.ok(brief.includes(data.pageEvidence!.h1.join(' ')));
  assert.ok(brief.includes(data.exampleCopy.heroHeadline));
  assert.equal(view(capture())('.sd-full-copy').length, 0);
});

test('only this request and its recorded same-site destination can supply sector evidence', () => {
  const mobile = 'https://m.example.com/start';
  const ordinary = liveSector(capture());
  assert.ok(!('missing' in ordinary));
  assert.ok(ordinary.checks.length > 0);
  for (const [url, final] of [
    ['http://www.example.com/start', source], [mobile, source], [source, mobile],
    ['https://smartstore.naver.com/store1', 'https://m.smartstore.naver.com/store1/products/1'],
  ]) {
    for (const alias of [url, final]) {
      const data = capture(url, final, alias + '#section');
      const frozen = structuredClone(data);
      const model = liveSector(data);
      assert.ok(!('missing' in model), alias);
      assert.equal(model.checks.length, ordinary.checks.length);
      assert.deepEqual(data, frozen);
    }
  }
  const mismatch = capture();
  mismatch.pageEvidence!.requestedUrl = 'https://example.com/different';
  for (const data of [
    mismatch,
    capture(source, source, 'https://example.com/other'),
    capture(source, source, 'https://example.com/course?class=2'),
    capture(source, 'https://another.example.org/'),
    capture('https://smartstore.naver.com/store1', 'https://smartstore.naver.com/store2'),
  ]) {
    const $ = view(data);
    assert.equal($('.sd-target, .sd-wheel, .sd-tiles').length, 0);
    assert.equal($('.sd-unavailable').length, 1);
  }
});
