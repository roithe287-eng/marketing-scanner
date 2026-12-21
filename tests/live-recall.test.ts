import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import type { Count, TestStats } from '../lib/lab';
import { RecallView } from '../app/sample/FiveSecond';
import { Participant, Recall, RecallResult } from '../app/lab/Recall';

const blank = { n: 0, hits: [0, 0, 0, 0] };
const groups = (count: Count) => [count, blank, count, blank];
const keys = ['푸른섬', '섬 여행', '버스 무료,무료 셔틀', '일정 예약'];
function stats(first: Count, second?: Count): TestStats {
  const total = second
    ? { n: first.n + second.n, hits: first.hits.map((v, i) => v + second.hits[i]) }
    : first;
  return {
    keys,
    expires: 1900000000000,
    started: total.n,
    groups: groups(total),
    ...(second ? { versions: [groups(first), groups(second)] as [Count[], Count[]] } : {}),
  };
}
function render(data: TestStats, group = 0) {
  const $ = load(renderToStaticMarkup(React.createElement(RecallView, { data, group })));
  assert.equal($('.sv-five-card').length, 4);
  assert.equal($('.sv-five-group option').length, 4);
  assert.equal($('.sv-five-people').length, data.versions ? 2 : 1);
  assert.match($('.sv-five .sv-kicker').first().text(), /버스 무료,무료 셔틀/);
  assert.doesNotMatch($.html(), /온결|수분 크림|첫 구매|data-site="beauty"|가상 사례|NaN|Infinity|undefined/);
  return $;
}

test('single-screen results use the actual denominator and no fictional second design', () => {
  const $ = render(stats({ n: 200, hits: [51, 120, 91, 0] }));
  assert.equal($('.sv-five-stat').text(), '46%');
  assert.equal($('.sv-five-row strong').text(), '91/200명');
  assert.equal($('.sv-five-people svg').length, 10);
  assert.equal($('.sv-five-card').last().find('strong').text(), '0%');
  assert.equal($('.sv-five-switch').length, 0);
  assert.doesNotMatch($.text(), /수정 후|수정 전|%p/);
});

test('paired charts respect each denominator, signed changes, and the selected audience', () => {
  const data = stats({ n: 3, hits: [1, 2, 3, 0] }, { n: 8, hits: [7, 3, 5, 8] });
  data.started = 14;
  const $ = render(data, 2);
  assert.equal($('.sv-five-stat').text(), '100%63%-37%p');
  assert.equal($('.sv-five-stat b').attr('data-sign'), '-1');
  assert.equal($('.sv-five-row strong').text(), '3/3명5/8명');
  assert.match($('.sv-five-total').text(), /14건 · 완료율 79%/);
  assert.match($('.sv-five-rewrite').text(), /8\/11명 · 73%/);
  assert.match($('.sv-five-panel h3').text(), /잠재 고객 11명/);
  assert.equal($('.sv-five-people [data-hit=true]').length, 8);
  const emptyGroup = render(data, 1);
  assert.equal(emptyGroup('.sv-five-stat').text(), '––응답 대기');
  assert.doesNotMatch(emptyGroup('.sv-five-grid').text(), /%|최고/);
});

test('zero responses, incomplete pairs, and a measured zero remain distinct', () => {
  const $ = render(stats(blank));
  assert.doesNotMatch($.text(), /%/);
  assert.match($('.sv-five-stat').text(), /응답 대기/);
  const one = { n: 1, hits: [0, 1, 0, 0] };
  for (const data of [stats(one, blank), stats(blank, one)]) {
    const paired = render(data);
    assert.match(paired('.sv-five-stat').text(), /0%/);
    assert.doesNotMatch(paired('.sv-five-panel').text(), /%p|최고/);
    assert.equal(paired('.sv-five-sort:disabled').length, 1);
    assert.equal(paired('.sv-five-track > *').length, 4);
  }
});

test('owner results retain source data and defer private image retrieval until interaction', () => {
  let calls = 0;
  const data = stats({ n: 3, hits: [2, 1, 0, 2] });
  const $ = load(
    renderToStaticMarkup(
      React.createElement(RecallResult, {
        data,
        loadImages: async () => {
          calls++;
          return [];
        },
      }),
    ),
  );
  assert.equal(calls, 0);
  assert.equal($('[data-result=recall] .sv-five').length, 1);
  assert.match($('.sv-five-start').text(), /시안 불러/);
  assert.equal($('details .ml-cohorts button').length, 4);
  assert.equal($('details .ml-metric').length, 4);
  for (const key of keys) assert.ok($('details').text().includes(key));
  assert.doesNotMatch($.html(), /data:image|온결|수분 크림/);
});

test('participant and creation screens do not disclose owner results or the sample', () => {
  const participant = renderToStaticMarkup(React.createElement(Participant));
  const create = renderToStaticMarkup(React.createElement(Recall, { demo: false }));
  assert.match(participant, /5초 테스트 시작/);
  assert.match(create, /참여 링크 만들기/);
  assert.doesNotMatch(participant + create, /data-result="recall"|data:image|시안 불러/);
  // Creation hints in placeholder attributes never populate the form or participant page.
  assert.equal(load(create)('input[name=key][value]').length, 0);
  assert.doesNotMatch(participant + load(create).text(), /수분 크림|온결/);
});
