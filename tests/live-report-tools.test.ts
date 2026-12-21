import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { radarReviewReport } from './fixtures/radar-review-report';
import { reading } from '../lib/saas/labHistory';
import { reportHistory, reportCandidates } from '../lib/reportTools';
import { labIds, tools, type Tool } from '../lib/lab';
import { ToolPanel } from '../app/lab/Lab';
import ReportLayout from '../components/report/ReportLayout';
import type { MarketingReport } from '../lib/reportSchema';
import type { AccountPlan } from '../lib/saas/types';

function panel(
  active: Tool,
  plan: AccountPlan = 'monthly',
  granted = true,
  report?: MarketingReport,
  demo = false,
) {
  const session = {
    enabled: labIds,
    refresh: async () => {},
    access: {
      kind: 'account' as const,
      account: {
        id: 'a',
        role: 'customer' as const,
        email: 'a@example.org',
        company: '',
        name: '',
        status: 'approved' as const,
        expiresAt: Date.now() + 5000000,
        monthlyLimit: 15,
        features: { reports: granted, competitor: granted, deepdive: false },
        version: 1,
        createdAt: Date.now(),
        plan,
      },
    },
  };
  return load(renderToStaticMarkup(React.createElement(ToolPanel, { active, session, report, demo })));
}

test('owned reports mount the six live tools after the opening chart, public reports omit them', (t) => {
  const old = globalThis as typeof globalThis & { React?: typeof React };
  const previous = old.React;
  old.React = React;
  t.after(() => {
    old.React = previous;
  });
  const report = radarReviewReport();
  const render = (interactive = false) =>
    load(renderToStaticMarkup(React.createElement(ReportLayout, { report, interactive })));
  const $ = render(true);
  assert.equal($('#report-area').children().first().attr('id'), 'report-top');
  assert.equal($('#report-tools[data-hide-on-export]').length, 1);
  assert.equal($('a[href="#report-tools"]').length, 1);
  assert.deepEqual(
    $('#report-tools nav button')
      .toArray()
      .map((e) => $(e).text()),
    ['업종별 진단', ...labIds.map((t) => tools[t].name)],
  );
  assert.equal($('#report-tools .sv-block[data-scene="report"]').length, 1);
  assert.equal($('#report-tools .ms-motion').length, 1);
  assert.equal($('#report-tools form').length, 0);
  assert.doesNotMatch($('#report-tools').text(), /온결|해온치과|가상 사례/);
  assert.equal(render()('#report-tools, a[href="#report-tools"]').length, 0);
});

test('all five standalone examples use the scenes, live forms do not use the sample values', () => {
  const report = radarReviewReport();
  for (const tool of labIds) {
    const example = panel(tool, 'monthly', true, undefined, true);
    assert.equal(example('.sv-block[data-scene="' + tool + '"]').length, 1);
    assert.equal(example('.ms-original').length, 1);
    const live = panel(tool, 'monthly', true, report);
    assert.doesNotMatch(live.text(), /가상 사례|해온치과|온결/);
    if (tool === 'compare' || tool === 'match') {
      assert.equal(
        live('input')
          .toArray()
          .filter((el) => live(el).attr('value') === report.url).length,
        1,
      );
      assert.equal(panel(tool)('form').length, 1);
    }
    if (tool !== 'recall') assert.equal(panel(tool, 'single', true, report)('.ml-blank').length, 1);
    if (tool === 'compare' || tool === 'bench' || tool === 'health')
      assert.equal(panel(tool, 'monthly', false, report)('.ml-blank').length, 1);
  }
});

test('embedded benchmark uses only the attached report, including sample threshold', () => {
  const report = radarReviewReport();
  report.industryBenchmark = {
    category: 'education',
    categoryLabel: '실무 교육',
    methodVersion: 2,
    sampleSize: 12,
    summary: '',
    hasSufficientSample: true,
    metrics: [
      {
        key: 'cta',
        label: '버튼',
        ours: report.diagnosis.cta,
        average: 60,
        topTen: 91,
        gapVsAverage: report.diagnosis.cta - 60,
        gapVsTopTen: report.diagnosis.cta - 91,
        status: 'above_avg',
      },
    ],
  };
  const $ = panel('bench', 'monthly', true, report);
  assert.match($('.bmd-source').text(), /실무 교육 12곳/);
  report.industryBenchmark.sampleSize = 9;
  const sparse = panel('bench', 'monthly', true, report);
  assert.equal(sparse('.bmd-row').length, 0);
  assert.match(sparse.text(), /표본 수집 중/);
});

test('health scopes exact capture, origin, query, final URL and method with no fall-through to the newest site', async () => {
  const r = radarReviewReport();
  r.diagnosisMethod = 'v2';
  r.pageEvidence!.capturedAt = new Date().toISOString();
  r.url = r.pageEvidence!.requestedUrl = r.url + '?step=1';
  const a = reading(r)!;
  const unrelated = reading({
    ...r,
    url: r.url + '0',
    pageEvidence: { ...r.pageEvidence!, requestedUrl: r.url + '0' },
  })!;
  const wrongMethod = reading({ ...r, diagnosisMethod: 'another' })!;
  const redirect = reading({ ...r, pageEvidence: { ...r.pageEvidence!, finalUrl: r.url + 'x' } })!;
  const rows = [{ ...a, at: a.at + 9 }, unrelated, wrongMethod, redirect, { ...a, at: a.at - 1 }];
  assert.deepEqual(await reportHistory(rows, r), []);
  assert.deepEqual(
    (await reportHistory([...rows, a], r)).map((t) => t.at),
    [a.at - 1, a.at],
  );
  assert.deepEqual(await reportHistory([...rows, { ...a, total: a.total + 1 }], r), []);
});

test('only distinct, collected candidate URLs are offered for a deliberate comparison', () => {
  const r = radarReviewReport();
  const site = (link: string) => ({ link, h1: '수업 일정' });
  r.competitorAnalysis = {
    competitors: [
      site(r.url),
      site('https://www.education.example.org/'),
      { ...site('https://down.example/'), fetchError: 'unavailable' },
      { link: 'https://empty.example/' },
      site('https://first.example/'),
      site('https://first.example/about'),
      site('https://last.example/'),
      site('https://extra.example/'),
    ],
  } as NonNullable<MarketingReport['competitorAnalysis']>;
  assert.deepEqual(reportCandidates(r), ['https://first.example/', 'https://last.example/']);
});

test('access check recovers a transient failure without repeating a diagnosis or bypassing a denial', async (t) => {
  const { readAccess } = await import('../components/access/useAccess');
  const sequence = [504, 200, 403, 200, 200];
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    const status = sequence.shift();
    return Response.json(calls.length === 4 ? { kind: 'account' } : { kind: 'guest' }, { status });
  });
  const signal = new AbortController().signal;
  assert.equal((await readAccess(false, signal)).kind, 'guest');
  assert.equal(calls.length, 2);
  await assert.rejects(readAccess(false, signal));
  assert.equal(calls.length, 3);
  await assert.rejects(readAccess(false, signal));
  assert.deepEqual(calls, Array(4).fill('/api/access'));
});

test('monthly reports filter unverified competitors before limiting new comparison choices', () => {
  const r = radarReviewReport();
  const site = (host: string) => ({ link: 'https://' + host, h1: '교육 일정' });
  r.competitorAnalysis = {
    competitors: [
      { ...site('review.example'), relevance: 'needs_review' },
      { ...site('search.example'), relevanceBasis: 'search_snippet' },
      site('actual.example'),
      site('more.example'),
      site('extra.example'),
    ],
  } as NonNullable<MarketingReport['competitorAnalysis']>;
  const $ = panel('compare', 'monthly', true, r);
  assert.equal($('.rv-saved h3 em').text(), '3곳');
  assert.deepEqual(
    $('.rv-picks button span').map((_, el) => $(el).text()).get(),
    ['actual.example', 'more.example'],
  );
});
