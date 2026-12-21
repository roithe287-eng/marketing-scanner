import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseIds, caseInfo } from '../lib/resultCases';
import { dimensions, rate } from '../lib/lab';
import { RivalView } from '../app/sample/RivalDemo';
import { caseComparison } from '../app/sample/cases/comparison';

test('six comparison views expose all 324 check outcomes with aligned criteria and distinct competing pages', () => {
  const domains = new Set<string>();
  let cells = 0;
  for (const id of caseIds) {
    const data = caseComparison(id),
      profile = caseInfo[id],
      own = data.sites[0];
    assert.equal(own.name, profile.name);
    assert.equal(own.url, profile.url);
    assert.equal(own.axes[1].facts[0].value, profile.headline);
    assert.equal(own.axes[3].facts[0].value, profile.cta);
    assert.equal(data.sites.length, 3);
    for (const site of data.sites) {
      domains.add(new URL(site.url).hostname);
      assert.equal(site.axes.length, dimensions.length);
      const all = site.axes.flatMap((a) => a.facts);
      assert.equal(new Set(all.map((v) => v.label)).size, 18);
      assert.equal(site.total, rate(all.filter((f) => f.found).length, 18));
      for (const [i, axis] of site.axes.entries()) {
        assert.equal(axis.facts.length, 3);
        assert.equal(axis.score, rate(axis.facts.filter((f) => f.found).length, 3));
        for (const [j, fact] of axis.facts.entries()) {
          assert.equal(fact.label, own.axes[i].facts[j].label);
          assert.equal(fact.found, Boolean(fact.value));
          if (!fact.found && site === own) {
            const task = data.tasks.find((t) => t.axis === i && t.label === fact.label);
            assert.ok(task?.owner && task.edit && task.check);
          }
          cells++;
        }
      }
    }
    const $ = load(renderToStaticMarkup(React.createElement(RivalView, { data })));
    assert.equal($('.rv-mini>span').length, 54);
    assert.equal($('.rv-table-toggle').attr('aria-pressed'), 'false');
    assert.equal($('.rv-mini>[data-simulated=true]').length, 0);
    for (const [i, site] of data.sites.entries()) {
      const facts = site.axes.flatMap((a) => a.facts);
      assert.deepEqual(
        $('.rv-mini>[data-who=' + i + ']')
          .map((_, node) => $(node).attr('data-found') === 'true')
          .get(),
        facts.map((f) => f.found),
      );
    }
    assert.doesNotMatch($.text(), /해온치과|예약 동선|NaN|undefined|Infinity/);
  }
  assert.equal(domains.size, 18);
  assert.equal(cells, 324);
});

test('forecast starts from the same denominator as the original ranking and never changes source data', () => {
  for (const id of caseIds) {
    const data = caseComparison(id);
    const original = structuredClone(data);
    const $ = load(renderToStaticMarkup(React.createElement(RivalView, { data })));
    const widths = $('.rv-forecast-track i')
      .map((_, node) => parseFloat($(node).attr('style')!.split(':')[1]))
      .get();
    assert.ok(Math.abs(widths[0] - data.sites[0].total) < 0.51);
    assert.equal(widths[1], 0);
    assert.ok(widths[2] > 0);
    assert.ok(widths[0] + widths[2] <= 100.00001);
    const count = Number($('.rv-prediction em').text().replace('개', ''));
    assert.equal(count, Math.round(((widths[0] + widths[2]) * 18) / 100));
    assert.deepEqual(data, original);
  }
});
