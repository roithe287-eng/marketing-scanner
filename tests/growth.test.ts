import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryChange, calendarEntry } from '../lib/labGrowth';
import { publicRow, sectors } from '../lib/publicLab';
import { history, recall } from '../app/lab/examples';
test('demo totals agree with every paired group, with no imputed score at zero responses', () => {
  const [a, b] = recall.versions!;
  for (const [i, c] of recall.groups.entries()) {
    assert.equal(c.n, a[i].n + b[i].n);
    c.hits.forEach((v, j) => assert.equal(v, a[i].hits[j] + b[i].hits[j]));
  }
  assert.equal(memoryChange(a[0], b[0], 2).gap, 30);
  assert.equal(memoryChange({ n: 0, hits: [0] }, b[0], 0).gap, null);
});
test('alarm begins in the future, repeats monthly across the year boundary and contains no private link', () => {
  const file = calendarEntry(1, 9, Date.parse('2026-12-31T08:00:00Z'));
  assert.equal(new Date(file.start).toISOString(), '2027-01-01T00:00:00.000Z');
  assert.match(file.content, /RRULE:FREQ=MONTHLY;BYMONTHDAY=1\r\n/);
  assert.match(file.content, /BEGIN:VALARM/);
  assert.ok(!file.content.includes('token'));
  assert.ok(file.content.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.throws(() => calendarEntry(29, 9));
  const late = calendarEntry(28, 20, Date.parse('2027-02-01T09:00:00Z'));
  assert.equal(new Date(late.start).toISOString(), '2027-02-28T11:00:00.000Z');
});
test('public rollups hide sparse, stale and mixed cohorts and return no source ids', () => {
  const now = Date.now();
  const rows = Array.from({ length: 10 }, (_, i) => ({
    method: 'v1',
    id: 'site' + i,
    at: now - 1000,
    scores: history[0].scores,
  }));
  const thin = publicRow(
    sectors[0],
    [...rows.slice(0, 9), rows[0], { ...rows[9], method: 'v2' }, { ...rows[9], at: now - 91 * 86400000 }],
    'v1',
    now
  );
  assert.equal(thin.metrics.length, 0);
  assert.equal(thin.size, 0);
  assert.equal(publicRow(sectors[0], null, 'v1').size, null);
  const full = publicRow(sectors[0], rows, 'v1', now);
  assert.equal(full.size, 10);
  assert.equal(full.metrics.length, 8);
  assert.ok(!JSON.stringify(full).includes('site1'));
});
