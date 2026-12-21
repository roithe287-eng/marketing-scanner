import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { caseIds, caseInfo } from '../lib/resultCases';
import { caseDraft, caseMatch } from '../app/sample/cases/ads';
import { CaseAds, AdView } from '../app/sample/AdDemo';
import { compareClaims } from '../lib/labReview';
import type { ExtractedWebsiteData } from '../lib/extractWebsite';

test('six sample campaigns expose 48 distinct decisions with editable, evidence-based corrections', () => {
  const unique = new Set<string>();
  for (const id of caseIds) {
    const data = caseMatch(id),
      site = caseInfo[id];
    assert.equal(data.name, site.name);
    assert.equal(data.url, site.url);
    assert.equal(data.headline, site.before[0]);
    assert.equal(data.cta, site.before[2]);
    assert.equal(data.rows.length, 8);
    const $ = load(renderToStaticMarkup(React.createElement(CaseAds, { id })));
    assert.equal($('.adx-row').length, 8);
    assert.equal($('.adx-filters button').length, 4);
    assert.equal($('.adx-pick button[aria-pressed]').length, 8);
    assert.equal($('.adx-ring [data-slice]').length, 3);
    assert.equal($('.adx-ring').attr('aria-label'), '원문 표현 일치율 ' + data.score + '%');
    assert.equal($('.case-photo').attr('data-case'), id);
    assert.equal($('.adx-editor input').val(), caseDraft(id, data.rows[0].claim));
    assert.equal($('button:not([type=button])').length, 0);
    assert.doesNotMatch($.text(), /온결|undefined|NaN/);
    for (const [index, row] of data.rows.entries()) {
      unique.add(row.claim);
      const node = $('.adx-row').eq(index);
      assert.equal(node.attr('data-state'), row.status);
      assert.equal(node.find('.adx-words').text(), row.claim);
      assert.ok(node.find('.adx-proof').text().includes(row.evidence));
      assert.ok(row.task?.edit && row.task?.check);
      if (row.status === 'review') assert.ok(caseDraft(id, row.claim));
      else assert.equal(caseDraft(id, row.claim), undefined);
    }
  }
  assert.equal(unique.size, 48);
});

test('the actual matching rules reproduce all sample statuses and evidence excerpts', () => {
  for (const id of caseIds) {
    const { url, name, rows, headline, cta, score } = caseMatch(id);
    const page: Partial<ExtractedWebsiteData> = {
      url,
      finalUrl: url,
      title: name,
      h1: [headline],
      h2: [],
      h3: [],
      buttons: [cta],
      ctaButtons: [cta],
      contentTypeOk: true,
      bodyText: rows
        .filter((r) => r.where === '본문')
        .map((r) => r.evidence)
        .join('\n'),
    };
    const result = compareClaims(
      page as ExtractedWebsiteData,
      rows.map((r) => r.claim),
    );
    assert.equal(result.score, score, id);
    for (const [n, row] of result.rows.entries()) {
      assert.equal(row.status, rows[n].status, row.claim);
      assert.equal(row.where, rows[n].where, row.claim);
      if (row.status !== 'missing') assert.equal(row.evidence, rows[n].evidence, row.claim);
    }
  }
});

test('paid claims never inherit case-specific editorial suggestions, even on a matching claim', () => {
  const data = caseMatch('food');
  const $ = load(renderToStaticMarkup(React.createElement(AdView, { data })));
  assert.equal($('.case-photo').length, 0);
  assert.equal($('.adx-editor input').val(), '');
  assert.equal($('.adx-filters button[data-status=found] strong').text(), '3');
});
