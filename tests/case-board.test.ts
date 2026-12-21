import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseIds, caseInfo } from '../lib/resultCases';
import { CasePicker, CaseScene } from '../app/sample/CaseBoard';
import {
  caseHref,
  caseHighlights,
  caseResults,
  filterResults,
  parseCaseHash,
  scenes,
  firstCase,
} from '../app/sample/cases/results';

test('six industries each expose 182 individually addressed observations in six tools', () => {
  const all = caseIds.flatMap(caseResults);
  assert.equal(all.length, 1092);
  assert.equal(new Set(all.map((r) => r.key)).size, all.length);
  for (const id of caseIds) {
    const site = filterResults(all, '', 'all', id);
    assert.equal(site.length, 182);
    assert.deepEqual(
      scenes.map((s) => filterResults(site, '', s, id).length),
      [40, 54, 32, 8, 32, 16],
    );
    for (const row of site) {
      assert.deepEqual(parseCaseHash('#case-' + row.key), { id, scene: row.scene, resultKey: row.key });
      for (const value of [row.value, row.title, row.note, row.scope]) {
        assert.ok(value.trim().length, row.key);
        assert.doesNotMatch(value, /NaN|undefined|null/);
      }
    }
    assert.equal(filterResults(all, caseInfo[id].name, 'all', id).length, 182);
    assert.match(caseHighlights(id).recall.value, /^\d+% → \d+%$/);
  }
  assert.ok(filterResults(all, '예약', 'report', 'clinic').length);
  assert.ok(filterResults(all, '  B2b    도면 ', 'all', 'all').length);
  assert.ok(filterResults(all, '배송비', 'all', 'all').length);
  assert.equal(filterResults(all, '____unmatched____', 'all', 'all').length, 0);
});
test('commerce and non-commerce filters split the index, including queries with unformatted prices', () => {
  const rows = caseIds.flatMap(caseResults);
  for (const [kind, label] of [
    ['commerce', '커머스'],
    ['service', '비커머스'],
  ] as const) {
    const matches = filterResults(rows, '', 'all', kind);
    assert.equal(matches.length, 546);
    assert.deepEqual(filterResults(rows, label, 'all', 'all'), matches);
    assert.equal(new Set(matches.map((r) => r.id)).size, 3);
  }
  const prices = filterResults(rows, '침구 59000원', 'all', 'commerce');
  assert.ok(prices.length);
  assert.deepEqual(prices, filterResults(rows, '59,000원', 'all', 'bedding'));
  assert.deepEqual(filterResults(rows, '침구 59000원', 'all', 'service'), []);
  assert.match(rows.find((r) => r.key === 'property/health/3-firstView')!.note, /직전 대비 \+2점/);
});
test('all 36 links load the selected case and tool without changing legacy or free-test addresses', (t) => {
  const prev = (globalThis as typeof globalThis & { React?: typeof React }).React;
  Object.assign(globalThis, { React });
  t.after(() => Object.assign(globalThis, { React: prev }));
  assert.deepEqual(parseCaseHash(''), firstCase);
  assert.equal(parseCaseHash('#tool-recall/run'), null);
  assert.equal(parseCaseHash('#education'), null);
  assert.equal(parseCaseHash('#report'), null);
  assert.deepEqual(parseCaseHash('#case-constructor/recall'), firstCase);
  for (const id of caseIds)
    for (const scene of scenes) {
      const href = caseHref(id, scene);
      assert.deepEqual(parseCaseHash(href), { id, scene });
      const $ = load(renderToStaticMarkup(React.createElement(CasePicker, { id, scene })));
      assert.deepEqual(
        $('.cs-set')
          .toArray()
          .map((e) => $(e).find('a').length),
        [3, 3],
      );
      assert.equal($('a[aria-current]').attr('href'), href);
      const view = load(renderToStaticMarkup(React.createElement(CaseScene, { id, scene })));
      assert.equal(view('.sv-hero').length, 1, href);
      assert.doesNotMatch(view('body').text(), /NaN|undefined/);
    }
});
