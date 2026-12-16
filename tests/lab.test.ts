import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareClaims, compareSites, distinct, checkPage } from '../lib/labReview';
import { groupReadings } from '../lib/lab';
import { reading } from '../lib/saas/labHistory';
import type { ExtractedWebsiteData } from '../lib/extractWebsite';
import { comparison, history } from '../app/lab/examples';

function page(host: string) {
  return {
    url: 'https://' + host,
    finalUrl: 'https://' + host,
    title: '온결 수분 크림',
    h1: ['온결 수분 크림'],
    h2: [],
    h3: [],
    buttons: [],
    ctaButtons: [],
    anchorHrefs: [],
    links: [],
    description: '',
    imageAlts: [],
    ogTitle: '',
    ogSiteName: '',
    ogDescription: '',
    viewportMeta: '',
    contentTypeOk: true,
    bodyText:
      '5만 원 이상 구매 시 무료배송\n첫 구매 최대 30% 할인\n회원 전용 적립금\n피부를 위한 수분 크림을 만나보세요.',
  } as unknown as ExtractedWebsiteData;
}
test('only explicit advertising copy matches, conditions and different numbers need review', () => {
  const r = compareClaims(page('our.example'), [
    '첫 구매 30% 할인',
    '무료배송',
    '당일 발송',
    '회원 전용 적립금',
    '0% 할인',
  ]);
  assert.equal(r.score, 20);
  assert.deepEqual(
    r.rows.map((q) => q.status),
    ['review', 'review', 'missing', 'found', 'review']
  );
  assert.ok(r.rows.every((r) => r.task?.edit && r.task.check));
  assert.equal(compareClaims(page('our.example'), ['0%']).rows[0].status, 'missing');
});
test('comparison rejects incomplete pages and duplicate final hosts and measures 18 signals per site', () => {
  const a = page('our.example'),
    b = page('their.example');
  b.ctaButtons = ['구매하기'];
  b.hasForm = true;
  assert.throws(() => distinct([a.url, 'https://www.our.example/path']));
  assert.throws(() => compareSites([a, { ...b, finalUrl: a.url }]));
  assert.throws(() => checkPage({ ...b, collectionNotice: 'restricted' }));
  const stats = compareSites([a, b]);
  assert.equal(stats.sites.length, 2);
  assert.equal(stats.sites[0].axes.flatMap((a) => a.facts).length, 18);
  assert.ok(stats.sites[0].total < stats.sites[1].total);
  assert.equal(stats.tasks[0].axis, 3);
  assert.equal(comparison.sites.length, 3);
  assert.equal(comparison.tasks.length, 0);
});
test('history respects requested URL, final URL, scoring method, crawl time and cohort minimum', () => {
  const url = 'https://sample.example/product?option=PRIVATE';
  const report = {
    url,
    diagnosisMethod: 'v1',
    diagnosis: history[0].scores,
    overallScore: 64,
    industryBenchmark: { ...history[0].bench!, sampleSize: 9 },
    pageEvidence: { requestedUrl: url, finalUrl: url, capturedAt: new Date().toISOString() },
  };
  const build = (v: unknown) => reading(v as Parameters<typeof reading>[0]);
  const r = build(report)!;
  assert.ok(r);
  assert.equal(r.bench?.metrics, undefined);
  assert.equal(r.bench?.hasSufficientSample, false);
  assert.ok(!JSON.stringify(r).includes('PRIVATE'));
  assert.equal(build({ ...report, pageEvidence: undefined }), null);
  const rows = groupReadings([
    r,
    r,
    { ...r, at: 30 },
    build({ ...report, diagnosisMethod: 'v2' })!,
    build({ ...report, pageEvidence: { ...report.pageEvidence, finalUrl: 'https://sample.example/new' } })!,
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].length, 2);
  assert.equal(rows[0][0].at, 30);
});
