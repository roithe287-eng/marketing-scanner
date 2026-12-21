import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { HistoryNotice } from '../app/lab/History';
import { ToolPanel } from '../app/lab/Lab';
import { RequestError } from '../lib/client/request';
import { diagnosisAxes } from '../lib/diagnosisVisuals';
import { labIds } from '../lib/lab';
import { nextChecks } from '../lib/nextChecks';
import { nextChecks as apiChecks } from '../lib/saas/labHistory';
import type { IndustryBenchmark, MarketingReport } from '../lib/reportSchema';
import { radarReviewReport } from './fixtures/radar-review-report';

function capture() {
  const report = radarReviewReport();
  report.diagnosis = { ...report.diagnosis, cta: 0 };
  report.overallScore = 63;
  report.industryBenchmark = null;
  return report;
}

function panel(active: 'health' | 'bench', report: MarketingReport, granted = true) {
  const session: React.ComponentProps<typeof ToolPanel>['session'] = {
    enabled: labIds,
    refresh: async () => {},
    access: {
      kind: 'account',
      account: {
        id: 'owned',
        role: 'customer',
        email: 'owned@example.test',
        company: '',
        name: '',
        status: 'approved',
        expiresAt: Date.now() + 3600000,
        monthlyLimit: 20,
        features: { competitor: true, deepdive: false, reports: granted },
        version: 1,
        createdAt: Date.now(),
        plan: 'monthly',
      },
    },
  };
  return load(renderToStaticMarkup(React.createElement(ToolPanel, { active, demo: false, session, report })));
}

function notice(report?: MarketingReport, status?: number) {
  return load(
    renderToStaticMarkup(
      React.createElement(HistoryNotice, {
        report,
        loading: false,
        retry: () => {},
        error: status === undefined ? undefined : new RequestError(status, '이력 오류'),
      }),
    ),
  );
}

const reference: IndustryBenchmark = {
  methodVersion: 2,
  category: 'education',
  categoryLabel: '교육',
  sampleSize: 14,
  hasSufficientSample: true,
  summary: '',
  metrics: [
    {
      key: 'cta',
      label: '수강 신청',
      ours: 0,
      average: 57.8,
      topTen: 90,
      status: 'below_avg',
      gapVsAverage: 71,
      gapVsTopTen: 32,
    },
  ],
};

test('paid health shows a single current capture when pending, absent or temporarily unavailable', () => {
  assert.deepEqual(nextChecks(), apiChecks());
  const report = capture();
  const pending = panel('health', report);
  assert.match(pending('[role=status]').text(), /보관된 진단을 확인/);
  const missing = notice(report);
  assert.match(missing('[role=status]').text(), /일치하는 보관 이력/);
  const interrupted = notice(report, 503);
  assert.equal(interrupted('[role=alert] button').length, 1);
  for (const $ of [pending, missing, interrupted, notice(report, 0), notice(report, 408)]) {
    assert.equal($('.sv-trend-total strong').text(), '63점');
    assert.equal($('.sv-trend-grid button').length, 8);
    assert.equal($('.sv-trend-day').length, 1);
    assert.equal($('.sv-trend-stat em').text(), '0점');
    assert.ok($('.sv-trend-action').text().includes(nextChecks().cta.check));
    assert.equal($('.sv-trend-replay,.sv-trend-jump,.sv-trend-delta,.sv-trend-log,.sv-score-map').length, 0);
    assert.doesNotMatch($.text(), /가상 사례|온결|전골|NaN|undefined/);
  }
});

test('paid health never fabricates a capture time or supplies snapshots on denied requests', () => {
  const report = capture();
  for (const status of [401, 403, 429]) assert.equal(notice(report, status)('.sv-trend').length, 0);
  assert.equal(notice()('.sv-trend').length, 0);
  assert.equal(notice({ ...report, pageEvidence: undefined })('.sv-trend').length, 0);
  for (const tool of ['health', 'bench'] as const) {
    const $ = panel(tool, report, false);
    assert.equal($('.ml-blank').length, 1);
    assert.equal($('.sv-trend,.bmd-own,.bmd-dial').length, 0);
  }
});

test('missing or insufficient benchmark keeps only the eight actual scores and their review guides', () => {
  const report = capture();
  for (const benchmark of [
    null,
    { ...reference, sampleSize: 8, hasSufficientSample: false },
    { ...reference, category: 'etc' as const },
    { ...reference, methodVersion: undefined },
  ]) {
    const $ = panel('bench', { ...report, industryBenchmark: benchmark });
    assert.equal($('.bmd-empty').length, 1);
    assert.equal($('.bmd-own-grid button').length, 8);
    assert.equal($('.bmd-dial,.bmd-row,.bmd-cell,.bmd-presets,input[type=range],.bmd-fiction').length, 0);
    assert.ok($('.bmd-own-guide').text().includes(nextChecks().cta.check));
    for (const { label, key } of diagnosisAxes) {
      assert.equal(
        $('.bmd-own-grid button[aria-label="' + label + ' ' + report.diagnosis[key] + '점"]').length,
        1,
      );
    }
    assert.doesNotMatch($.text(), /가상 사례|수강 신청|57\.8|NaN|undefined/);
    if (benchmark?.sampleSize === 8) assert.equal($('.bmd-progress progress').attr('value'), '8');
  }
});

test('paid benchmark recalculates both gaps and ignores rows that disagree with the selected site', () => {
  const report = capture();
  const conflicting = {
    ...reference.metrics![0],
    key: 'seo',
    label: '불일치 항목',
    ours: report.diagnosis.seo === 99 ? 100 : 99,
  };
  const $ = panel('bench', {
    ...report,
    industryBenchmark: { ...reference, metrics: [...reference.metrics!, conflicting] },
  });
  assert.equal($('.bmd-row').length, 1);
  assert.equal($('.bmd-row [data-gap=average]').text(), '-57.8점');
  assert.equal($('.bmd-row [data-gap=topTen]').text(), '-90점');
  assert.ok($('.bmd-new').text().includes(nextChecks().cta.owner));
  assert.ok($('.bmd-check').text().includes(nextChecks().cta.check));
  assert.doesNotMatch($.text(), /불일치 항목|가상 사례/);
  const unverified = panel('bench', {
    ...report,
    industryBenchmark: { ...reference, metrics: [conflicting] },
  });
  assert.equal(unverified('.bmd-dial,.bmd-row').length, 0);
  assert.equal(unverified('.bmd-own-grid button').length, 8);
});
