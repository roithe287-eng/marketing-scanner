import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorePins, stats, readPack, readPoints, reportResult } from '../lib/scanVerification';
import { verifiedPoints, type Detection } from '../lib/pinDetection';
import { mergeMarks, locate, type Marks } from '../lib/studio';
import { verifyOwnerRun } from '../lib/verificationAccess';
import type { Principal } from '../lib/saas/types';
import type { ScannerBrief } from '../lib/briefText';

test('measure localization on visible elements, never inflate by counting correct empty answers', () => {
  const scores = scorePins(
    { hero: [0, 0, 30, 40], cta: [80, 70, 90, 90], form: null, media: [1, 1, 3, 3] },
    { hero: { x: 30, y: 40 }, cta: { x: 90.1, y: 70 }, form: { x: 3, y: 2 } },
  );
  assert.deepEqual(
    scores.map((x) => x.result),
    ['hit', 'outside', 'extra', 'miss'],
  );
  const result = stats([...scores, ...scorePins({ form: null }, {})]);
  assert.equal(result.precision, 1 / 3);
  assert.equal(result.recall, 1 / 3);
  assert.equal(result.absent, 1);
  assert.equal(result.ignored, 3);
  assert.equal(stats([]).recall, null);
  assert.equal(stats([]).precision, null);
});
test('malformed responses are not false negatives', () => {
  for (const bad of [
    null,
    [],
    { hero: { x: '0', y: 0 } },
    { hero: { x: 32, y: 101 } },
    { other: { x: 4, y: 4 } },
  ])
    assert.throws(() => readPoints(bad));
  assert.deepEqual(readPoints({}), {});
});
test('uncertain labels, duplicate labels, offscreen points and coincident labels abstain', () => {
  const a: Detection = { target: 'hero', certain: true, x: 24, y: 72 };
  assert.deepEqual(verifiedPoints([a]), { hero: { x: a.x, y: a.y } });
  for (const input of [
    [a, a],
    [{ ...a, x: 0 }],
    [{ ...a, y: 101 }],
    [{ ...a, certain: false }],
    [a, { ...a, target: 'form' as const }],
  ]) {
    assert.deepEqual(verifiedPoints(input), {});
  }
});
test('replacing automatic pins clears stale estimates and keeps manual overrides', () => {
  const rows = [{ id: 'edit-hero' }, { id: 'edit-cta' }] as ScannerBrief[];
  const prior: Marks = {
    'edit-hero': { x: 14, y: 39, origin: 'manual' },
    'edit-cta': { x: 72, y: 40, origin: 'ai' },
  };
  assert.deepEqual(mergeMarks(rows, prior, { hero: { x: 27, y: 55 } }), { 'edit-hero': prior['edit-hero'] });
  assert.equal(Object.keys(prior).length, 2);
  for (const key of ['page-submit', 'page-repeat', 'page-sequence', 'page-subheads'])
    assert.equal(locate(key), undefined);
});
test('pack enforces scope, disallows repeated hosts, paths, identifiers, credentials and malformed annotations', () => {
  const parse = (urls: string[], images: object[] = []) =>
    readPack(JSON.stringify({ version: 1, urls, images }));
  assert.equal(
    parse(Array.from({ length: 100 }, (_, i) => 'https://site' + i + '.example/')).urls.length,
    100,
  );
  for (const urls of [
    [],
    ['https://example.org', 'https://www.example.org/'],
    ['https://test@example.org'],
    ['https://example.org/?t=1'],
    ['https://127.0.0.1/'],
    ['https://example.org/path'],
    Array.from({ length: 101 }, (_, i) => 'https://site' + i + '.example/'),
  ])
    assert.throws(() => parse(urls));
  for (const boxes of [{ hero: [1, 1, 1, 1] }, { form: [1, 1, 101, 40] }, { wrong: null }, {}])
    assert.throws(() => parse([], [{ name: 'screen', image: 'data:image/jpeg;base64,/9j/AA==', boxes }]));
});
test('a verification header narrows the ordinary role rules and requires a matching revision', () => {
  const actor = (role: string) => ({ kind: 'account', account: { role } }) as Principal,
    headers = new Headers({ 'x-scanner-verification': 'abc' });
  assert.doesNotThrow(() => verifyOwnerRun(new Headers(), actor('customer'), 'abc'));
  assert.doesNotThrow(() => verifyOwnerRun(headers, actor('admin'), 'abc'));
  assert.throws(() => verifyOwnerRun(headers, actor('admin'), 'other'));
  assert.throws(() => verifyOwnerRun(headers, actor('customer'), 'abc'));
  assert.throws(() => verifyOwnerRun(headers, { kind: 'internal' }, 'abc'));
});
test('restricted pages, empty HTTP 200 responses, different sites and valid reports are distinct', () => {
  const url = 'https://example.org/';
  assert.equal(
    reportResult({ industryDecision: { status: 'review', reason: 'restricted' } }, url).status,
    'limited',
  );
  assert.throws(() => reportResult({}, url));
  const report = {
    url,
    diagnosisMethod: 'method',
    diagnosis: {},
    overallScore: 0,
    pageEvidence: { capturedAt: '2026-12-16T01:01:01Z' },
    oneLineSummary: '검토',
    exampleCopy: {},
    criticalIssues: [],
  };
  assert.throws(() => reportResult(report, 'https://other.example.org/'));
  assert.equal(reportResult(report, url).status, 'complete');
});
