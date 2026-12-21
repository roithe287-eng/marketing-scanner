import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { compareSites } from '../lib/labReview';
import type { ExtractedWebsiteData } from '../lib/extractWebsite';
import type { Comparison } from '../lib/lab';
import { RivalView } from '../app/sample/RivalDemo';
import Compare, { ComparisonResults } from '../app/lab/Compare';

function page(name: string, host: string, form = false) {
  return {
    url: 'https://' + host,
    finalUrl: 'https://' + host,
    title: name,
    h1: [name + ' 설계 안내'],
    h2: [],
    h3: [],
    buttons: [],
    ctaButtons: form ? ['도면 보내기'] : [],
    anchorHrefs: [],
    links: [],
    hasForm: form,
    description: '',
    imageAlts: [],
    ogTitle: '',
    ogSiteName: '',
    ogDescription: '',
    viewportMeta: '',
    contentTypeOk: true,
    bodyText:
      '상업 공간 설계를 위한 도면 확인과 현장 점검을 지원합니다. 공간의 용도와 공사 면적을 준비해 주세요.',
  } as unknown as ExtractedWebsiteData;
}
const pair = () => compareSites([page('모아설계', 'our.example'), page('선건축', 'peer.example', true)]);
const render = (data: Comparison) => load(renderToStaticMarkup(React.createElement(RivalView, { data })));

test('two live sites show the measured evidence, actual task and the correct number of lanes', () => {
  const data = pair();
  const $ = render(data);
  assert.equal($('.rv-lane').length, 2);
  assert.equal($('.rv-scope').length, 0);
  assert.equal($('.rv-key b').text(), '모아설계');
  assert.equal($('.rv-stat em').text(), '2개');
  assert.equal($('.rv-dimension button').length, 18);
  assert.equal($('.rv-journey button').last().text(), '문의·구매 경로');
  assert.equal($('.rv-evidence span').last().text(), '도면 보내기');
  assert.ok($('.rv-tip').text().includes(data.tasks[0].owner));
  assert.ok($('.rv-tip').text().includes(data.tasks[0].edit));
  assert.ok($('.rv-check').text().includes(data.tasks[0].check));
  assert.doesNotMatch($.text(), /치과|초진|예약 버튼|접수처|가상 사례|예시 적용/);
});

test('three sites count only gaps shared by both peers and disambiguate identical titles', () => {
  const third = page('선건축', 'other.example', true);
  third.ctaButtons = [];
  const data = compareSites([page('모아설계', 'our.example'), page('선건축', 'peer.example', true), third]);
  data.sites[1].axes[3].facts.reverse();
  const $ = render(data);
  assert.equal($('.rv-lane').length, 3);
  assert.equal($('.rv-scope button').length, 3);
  assert.equal($('.rv-scope button').last().text(), '경쟁사 2 · 선건축');
  assert.equal($('.rv-stat em').text(), '1개');
  assert.equal($('.rv-detail h4').text(), '문의·구매 경로');
  assert.deepEqual(
    $('.rv-evidence span')
      .map((_, e) => $(e).text())
      .get(),
    ['원본에서 미확인', '확인', '확인'],
  );
  assert.match($('.rv-check').text(), /접수 직전/);
});

test('partial results use common measurements only, allow ties and never invent missing data', () => {
  const data = pair();
  data.sites[1].axes = [{ score: 100, facts: [data.sites[1].axes[0].facts[0]] }];
  const $ = render(data);
  assert.equal($('.rv-dimension button').length, 1);
  assert.equal($('.rv-stat em').text(), '0개');
  assert.match($('.rv-standing').text(), /공동 1위/);
  assert.equal($('.rv-run:disabled').length, 1);
  assert.equal($('.rv-add').length, 0);
  assert.doesNotMatch($.text(), /undefined|NaN|Infinity|18개/);
  data.sites[1].axes = [];
  for (const sites of [data.sites, data.sites.slice(0, 1), []]) {
    const $ = render({ sites, tasks: [] });
    assert.equal($('.rv-lane').length, 0);
    assert.match($('[role=status]').text(), /비교할 항목이 부족/);
  }
});

test('paid comparison includes the sample controls, real source, share card and task list', () => {
  const data = pair();
  const $ = load(renderToStaticMarkup(React.createElement(ComparisonResults, { data })));
  assert.equal($('[data-result="compare"] .ms-motion').length, 1);
  assert.equal($('[data-scene="compare"] .rv-hero').length, 1);
  assert.equal($('.ms-original .ml-radar').length, 1);
  assert.equal($('.ms-original .ml-export').length, 1);
  assert.equal($('.ms-original .ml-task').length, data.tasks.length);
  assert.equal($('.ml-lock').length, 0);
  assert.match($('.ms-original .ml-evidence').text(), /도면 보내기/);
  assert.doesNotMatch($.text(), /해온치과|가온치과|나란치과|가상 사례|유료 플랜에서 확인/);
  const demo = load(renderToStaticMarkup(React.createElement(Compare, { demo: true })));
  assert.equal(demo('.rv-hero').length, 0);
  assert.equal(demo('.ml-lock').length, 1);
});

test('embedded comparison pre-fills only the editable first URL without starting a scan', () => {
  const initialUrl = 'https://our.example/plans';
  const $ = load(renderToStaticMarkup(React.createElement(Compare, { demo: false, initialUrl })));
  assert.equal($('input[name=site]').length, 3);
  assert.equal($('input[name=site]').first().val(), initialUrl);
  assert.equal($('input[name=site]').eq(1).val() ?? '', '');
  assert.equal($('input[name=site]:disabled').length, 0);
  assert.equal($('.rv-hero').length, 0);
  assert.match($('.ml-submit').text(), /한도 1회/);
});

test('report candidates remain optional and only present distinct, valid competitor buttons', () => {
  const initialUrl = 'https://our.example/plans';
  const suggestions = [
    'javascript:bad',
    'https://www.our.example',
    'https://a.example',
    'https://a.example/duplicate',
    'https://b.example/shop',
    'https://c.example',
  ];
  const $ = load(
    renderToStaticMarkup(React.createElement(Compare, { demo: false, initialUrl, suggestions })),
  );
  assert.equal($('.rv-picks button[type=button]').length, 2);
  assert.equal($('.rv-picks button').eq(0).text(), 'a.example');
  assert.equal($('.rv-picks button').eq(1).text(), 'b.example/shop');
  assert.equal($('input[name=site]').eq(1).val(), '');
  assert.equal($('input[name=site]').eq(2).val(), '');
});
