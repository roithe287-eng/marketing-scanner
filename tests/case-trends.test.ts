import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseHistory, caseNotes } from '../app/sample/cases/trends';
import { CaseTrend, TrendView } from '../app/sample/TrendDemo';
import { caseIds, caseInfo } from '../lib/resultCases';
import { diagnosisAxes } from '../lib/diagnosisVisuals';

test('six cases render every date and axis as a selectable score, consistent with its baseline and change direction', () => {
  const keys = new Set<string>(),
    notes = new Set<string>(),
    reviews = new Set<string>();
  for (const id of caseIds) {
    const rows = caseHistory(id);
    assert.equal(rows.length, 4);
    assert.deepEqual(rows.at(-1)!.scores, caseInfo[id].scores);
    assert.equal(new Set(rows.map((r) => r.group)).size, 1);
    assert.equal(new Set(rows.map((r) => r.at)).size, 4);
    assert.ok(rows[3].at - rows[0].at < 7 * 86400000);
    const $ = load(renderToStaticMarkup(React.createElement(CaseTrend, { id })));
    assert.equal($('.sv-score-map tbody button').length, 32);
    assert.equal($('.sv-score-map button[aria-pressed="true"][tabindex="0"]').length, 1);
    assert.equal($('.sv-score-map tr[data-focus="true"]').length, 1);
    assert.equal($('.sv-trend-log p').text(), caseNotes(id)[3]);
    caseNotes(id).forEach((n) => notes.add(n));
    rows.forEach((r, j) => {
      assert.equal(r.label, caseInfo[id].name);
      assert.equal(r.total, Math.round(diagnosisAxes.reduce((sum, a) => sum + r.scores[a.key], 0) / 8));
      assert.ok(
        $('.sv-trend-day')
          .eq(j)
          .attr('aria-label')!
          .includes('종합 ' + r.total + '점'),
      );
      diagnosisAxes.forEach(({ key, label }, i) => {
        const value = r.scores[key],
          previous = rows[j - 1]?.scores[key] ?? value;
        assert.ok(Number.isFinite(value) && value >= 0 && value <= 100);
        const cell = $('.sv-score-map tbody tr').eq(i).find('button').eq(j);
        assert.ok(cell.attr('aria-label')!.includes(label + ' · ' + value + '점'));
        assert.equal(cell.attr('data-sign'), value > previous ? 'up' : value < previous ? 'down' : 'flat');
        assert.ok(r.guides?.[key]?.owner && r.guides?.[key]?.edit && r.guides?.[key]?.check);
        reviews.add(r.guides[key].check);
        keys.add([id, key, r.at].join('/'));
      });
    });
  }
  assert.equal(notes.size, 24);
  assert.equal(reviews.size, 48);
  assert.equal(keys.size, 192);
});

test('paid history uses its actual largest interval, score guide and no sample notes', () => {
  const group = caseHistory('food').map((r, i) => ({
    ...r,
    scores: { ...r.scores, mobileUx: i === 3 ? 17 : 98 },
    guides: undefined,
  }));
  const $ = load(renderToStaticMarkup(React.createElement(TrendView, { group })));
  assert.match($('.sv-trend-moment strong').text(), /모바일 UX · 81점 하락/);
  assert.equal($('.sv-trend-switch button').length, 2);
  assert.equal($('.sv-trend-log').length, 0);
  assert.doesNotMatch($.text(), /두끼연구소|전골|냉장 보관|가상 화면 기록/);
  const constant = group.map((r) => ({ ...r, scores: group[0].scores }));
  const muted = load(renderToStaticMarkup(React.createElement(TrendView, { group: constant })));
  assert.equal(muted('.sv-trend-moment button').length, 0);
  assert.match(muted('.sv-trend-moment').text(), /점수가 모두 같아요/);
});
