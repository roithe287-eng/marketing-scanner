import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { labIds, type Tool } from '../lib/lab';
import { scannerSamples } from '../lib/scannerSamples';
import { publicSampleReports } from '../lib/sampleReport';
import { history, recall, comparison, match } from '../app/lab/examples';
import SampleImpact, { StoryIntro } from '../app/sample/SampleImpact';
import SectorDemo from '../app/sample/SectorDemo';

function render(tool: Tool) {
  return load(
    renderToStaticMarkup(
      React.createElement(SampleImpact, { tool, children: React.createElement('p', null, '원본 데이터') }),
    ),
  );
}

test('every sample tool has a working standalone visualization, an expandable source and a direct action', () => {
  for (const tool of labIds) {
    const $ = render(tool);
    const heading = renderToStaticMarkup(React.createElement(StoryIntro, { tool }));
    assert.match(heading, /가상 사례/);
    assert.equal($('.sv-hero').length, 1, tool);
    assert.ok($('.sv-block button').length >= 5, tool);
    assert.ok($('.sv-block svg').length, tool);
    assert.equal($('details:not([open]) summary').length, 1);
    assert.ok($('details').text().includes('원본 데이터'));
    assert.equal(
      $('.ms-apply a').attr('href'),
      tool === 'recall' ? '#tool-recall/run' : '/lab#' + tool + '/run',
    );
    assert.doesNotMatch($.text(), /개선안 100개|100개에서 키워드 검색|담은 항목|TXT 저장/);
    assert.equal($('button:not([type="button"])').length, 0, tool);
    const ids = $('[id]')
      .map((_, e) => $(e).attr('id'))
      .get();
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('sector demo preserves all 6 × 8 applied states and their three edit locations', () => {
  const reports = publicSampleReports();
  for (const sample of scannerSamples)
    for (let mask = 0; mask < 8; mask++) {
      for (let step = 0; step < sample.edits.length; step++) {
        const analysis = reports[sample.id];
        const $ = load(
          renderToStaticMarkup(
            React.createElement(SectorDemo, {
              sample,
              analysis,
              step,
              mask,
              start: 0,
              select() {},
              update() {},
              go() {},
            }),
          ),
        );
        assert.equal($('.sd-apply').attr('aria-pressed'), String(Boolean(mask & (1 << step))));
        assert.equal($('.sd-tabs [aria-pressed=true]').length, 1);
        assert.ok($('.sd-tabs [aria-pressed=true]').text().includes(sample.edits[step][0]));
        assert.equal($('.sd-old del').text(), sample.edits[step][1]);
        assert.equal($('.sd-new strong').text(), sample.edits[step][2]);
        assert.match(
          $('.sd-review').text(),
          new RegExp('현재' + analysis.versions[mask].totals.check + '개'),
        );
        assert.equal($('.sd-target').length, 3);
      }
    }
});

test('sample graphs show the source populations and the four measured ad conditions', () => {
  const r = render('recall');
  const versions = recall.versions!;
  r('.sv-five-people').each((i, e) => {
    assert.equal(r(e).find('svg').length, versions[i][0].n);
    assert.equal(r(e).find('[data-hit=true]').length, versions[i][0].hits[2]);
  });
  assert.equal(r('.sv-five-people').length, 2);
  assert.equal(r('.sv-five-card').length, 4);
  assert.equal(r('.sv-five-group option').length, recall.groups.length);
  assert.match(r('.sv-five-stat').text(), /20%50%\+30%p/);
  const m = render('match');
  assert.equal(m('.adx-row').length, match.rows.length);
  match.rows.forEach((row, i) => assert.ok(m('.adx-row').eq(i).text().includes(row.claim)));
  const rivals = render('compare');
  for (const s of comparison.sites) assert.ok(rivals('.sv-hero').text().includes(s.name));
  assert.match(rivals('.sv-hero').text(), /놓친 항목 4개/);
});

test('timeline and benchmark retain raw scores, distinct references and a bounded goal slider', () => {
  const health = render('health'),
    bench = render('bench');
  assert.equal(health('.sv-trend-day').length, history.length);
  history.forEach((row, i) => {
    const label = health('.sv-trend-day').eq(i).attr('aria-label')!;
    assert.ok(label.includes('종합 ' + row.total + '점'));
    assert.ok(label.includes('카피라이팅 ' + row.scores.copywriting + '점'));
  });
  const metrics = history.at(-1)!.bench!.metrics!;
  assert.equal(bench('.bmd-row').length, metrics.length);
  for (const row of metrics) {
    const label = bench('.bmd-row')
      .map((_, e) => bench(e).attr('aria-label'))
      .get()
      .find((x) => x.startsWith(row.label))!;
    assert.ok(label.includes(row.ours + '점') && label.includes(row.average + '점'), row.label);
  }
  const slider = bench('input[type=range]');
  assert.equal(slider.attr('min'), '61');
  assert.equal(slider.attr('value'), '82');
  assert.equal(slider.attr('max'), '100');
});
