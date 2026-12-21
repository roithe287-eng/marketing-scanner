import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comparison, history, match as ad, recall as testStats } from '../app/lab/examples';
import { labIds } from '../lib/lab';
import { bench } from '../lib/sampleIdeas/bench';
import { compare } from '../lib/sampleIdeas/compare';
import { health } from '../lib/sampleIdeas/health';
import { match } from '../lib/sampleIdeas/match';
import { recall } from '../lib/sampleIdeas/recall';
import { report } from '../lib/sampleIdeas/report';
import { scannerSamples } from '../lib/scannerSamples';

const collections = { report, compare, recall, match, health, bench };
const filler = /\b(?:TODO|TBD|FIXME|placeholder|lorem ipsum)\b|추후 작성|내용 입력 예정|^(?:준비 중|작성 예정|임시 문구|예시 문구|개선안|검수 방법|항목)\s*\d*[.!]?$/i;

// Punctuation, whitespace and a different item number do not make a new suggestion.
function words(text: string) {
  return text.normalize('NFC').toLowerCase().replace(/[^가-힣a-z]/g, '');
}

test('all six sample tabs contain 10 topics with 10 distinct problem, action and check triples', () => {
  assert.deepEqual(Object.keys(collections), ['report', ...labIds]);
  const triples = new Set<string>();
  const actions = new Set<string>();
  const checks = new Set<string>();
  for (const [tab, topics] of Object.entries(collections)) {
    assert.equal(topics.length, 10, tab);
    const labels = new Set<string>();
    for (const { topic, items } of topics) {
      const label = words(topic);
      assert.ok(label && topic.trim() === topic && topic.length <= 12, tab + ' ' + topic);
      assert.doesNotMatch(topic, filler);
      assert.ok(!labels.has(label), tab + ' repeats ' + topic);
      labels.add(label);
      assert.equal(items.length, 10, tab + ' ' + topic);
      for (const [index, row] of items.entries()) {
        const id = `${tab} / ${topic} / ${index + 1}`;
        assert.equal(row.length, 3, id);
        for (const field of row) {
          assert.ok(field.trim() === field && field.length >= 8 && field.length <= 56, id + ' ' + field);
          assert.match(field, /[가-힣]/, id);
          assert.doesNotMatch(field, filler, id);
        }
        const parts = row.map(words);
        assert.equal(new Set(parts).size, 3, id + ' repeats a field');
        const key = parts.join('|');
        assert.ok(!triples.has(key), id + ' repeats a previous example');
        assert.ok(!actions.has(parts[1]), id + ' repeats an action');
        assert.ok(!checks.has(parts[2]), id + ' repeats a check');
        triples.add(key);
        actions.add(parts[1]);
        checks.add(parts[2]);
      }
    }
  }
  assert.equal(triples.size, 600);
});

test('the report starts with the scanner sectors in order and includes their actual edits', () => {
  assert.deepEqual(report.slice(0, scannerSamples.length).map(t => t.topic), scannerSamples.map(s => s.sector));
  for (const [i, sample] of scannerSamples.entries()) {
    const title = sample.edits[0];
    assert.ok(report[i].items.some(([before, after]) => before === title[1] && after === title[2]), sample.sector);
  }
});

test('the five lab tabs open with concrete actions tied to the displayed examples', () => {
  const [problem, fix, verify] = compare[0].items[0];
  for (const site of comparison.sites.slice(0, 2)) assert.ok(problem.includes(site.name));
  assert.match(fix, /진료 예약 문의/);
  assert.match(verify, /접수처 번호/);

  const [, creative, measure] = recall[0].items[0];
  for (const keyword of testStats.keys.slice(0, 3)) assert.ok(creative.includes(keyword));
  assert.match(measure, /기억한 비율/);
  assert.equal(match[0].items[0][0], ad.rows[0].claim);
  assert.match(match[0].items[0][1], /최대 30% 할인 쿠폰/);

  const first = history[0], last = history[history.length - 1];
  const change = health[0].items[0][0];
  assert.ok(change.includes(`${first.total}→${last.total}점`));
  assert.ok(change.includes(`${first.scores.copywriting}→${last.scores.copywriting}점`));
  const landing = last.bench?.metrics?.find(m => m.key === 'adLanding');
  assert.ok(landing);
  assert.equal(bench[0].topic, landing.label);
  for (const value of [landing.ours, landing.average, landing.gapVsAverage]) {
    assert.ok(bench[0].items[0][0].includes(value + '점'));
  }
});
