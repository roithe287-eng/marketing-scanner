import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseInfo, caseIds } from '../lib/resultCases';
import { cohorts, rate, type Count } from '../lib/lab';
import { caseRecall, caseExercise } from '../app/sample/cases/recall';
import { CaseRecall, RecallView } from '../app/sample/FiveSecond';

test('six case studies show all 192 version, audience and copy results at their actual denominators', () => {
  let displayed = 0;
  for (const id of caseIds) {
    const study = caseInfo[id];
    const data = caseRecall(id);
    const $ = load(renderToStaticMarkup(React.createElement(CaseRecall, { id })));
    assert.equal($('.sv-five-cell').length, 16);
    assert.equal($('.sv-five-cell-value').length, 32);
    assert.equal($('.sv-five-cell[aria-pressed=true]').length, 1);
    assert.equal($('.sv-five-ad .case-photo').attr('data-case'), id);
    for (const text of [study.name, ...study.after]) assert.ok($('.sv-five-ad').text().includes(text));
    assert.doesNotMatch($.html(), /온결|NaN|Infinity|undefined/);
    assert.ok(data.started >= data.groups[0].n && data.started <= 200);
    const sum = (rows: Count[]) => {
      const [total, ...parts] = rows;
      assert.equal(
        total.n,
        parts.reduce((acc, p) => acc + p.n, 0),
      );
      total.hits.forEach((count, f) =>
        assert.equal(
          count,
          parts.reduce((acc, p) => acc + p.hits[f], 0),
        ),
      );
    };
    sum(data.groups);
    data.versions!.forEach((v, version) => {
      sum(v);
      v.forEach((row, g) => {
        assert.ok(row.n > 0);
        assert.equal(row.hits.length, 4);
        row.hits.forEach((value, f) => {
          assert.ok(value >= 0 && value <= row.n);
          const cell = $('.sv-five-cell').eq(g * 4 + f);
          assert.equal(cell.find('.sv-five-cell-value b').eq(version).text(), rate(value, row.n) + '%');
          assert.ok(cell.attr('aria-label')?.includes(cohorts[g]));
          assert.ok(cell.attr('aria-label')?.includes(value + '/' + row.n + '명'));
          displayed++;
        });
      });
    });
    data.groups.forEach((all, g) => sum([all, ...data.versions!.map((v) => v[g])]));
  }
  assert.equal(displayed, 192);
});

test('each study quizzes only the visible title, brand, line and action of that version', () => {
  for (const id of caseIds)
    for (const version of [0, 1]) {
      const lesson = caseExercise(id, version);
      const scenario = caseInfo[id];
      assert.deepEqual(
        lesson.quiz.map((q) => q.answer),
        [scenario.name, ...(version ? scenario.after : scenario.before)],
      );
      for (const field of lesson.quiz) {
        assert.equal(new Set(field.choices).size, 3);
        assert.equal(field.choices.filter((v) => v === field.answer).length, 1);
      }
    }
});

test('live single-version results never invent a second version or a sample design', () => {
  const { keys, groups, started } = caseRecall('food');
  const $ = load(
    renderToStaticMarkup(
      React.createElement(RecallView, {
        data: { keys: ['A', ...keys.slice(1)], groups, started, expires: 1 },
      }),
    ),
  );
  assert.equal($('.sv-five-cell-value').length, 16);
  assert.equal($('.sv-five-cell-value[data-pre=true],.case-photo').length, 0);
  assert.doesNotMatch($.text(), /수정 전|수정 후|두끼연구소|느린밤/);
});
