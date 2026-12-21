import assert from 'node:assert/strict';
import {test} from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {fixture} from './fixtures/report';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {pageActions} from '../lib/pageActions';
import {interfaceActions} from '../lib/interfaceActions';
import {liveSector, sectorBrief} from '../lib/liveSector';
import {SectorView} from '../app/sample/SectorView';
import {SectorEditor} from '../app/sample/SectorDemo';
import type {MarketingReport} from '../lib/reportSchema';

function report(): MarketingReport {
  const url = fixture.url;
  const intro = '실무자에게 필요한 디자인 입문 수업을 제공하고 있습니다.';
  const html = '<main><h1>사각디자인 학교</h1><p>' + intro + '</p>' +
    '<a href="/contact?token=PRIVATE">수업 문의</a></main>';
  const siteEditing = captureSiteEditing(load(html), url, new Headers());
  return {
    ...fixture, meta: {siteName: '사각디자인', ogImage: 'https://images.example.com/private.png'},
    industryDecision: {status: 'matched', sourceUrl: url, category: 'education', label: '디자인 교육', evidence: []},
    pageEvidence: {
      version: 1, requestedUrl: url, finalUrl: url, capturedAt: '2026-01-02T03:00:00.000Z',
      title: '사각디자인 학교', description: intro, bodyText: intro, h1: ['사각디자인 학교'], h2: [],
      bodyTruncated: false, ctaButtons: ['수업 문의'], siteEditing,
    },
    exampleCopy: {
      currentHeroHeadline: '검증 안 된 원문', currentCtaText: '가짜 버튼',
      heroHeadline: '실무자 디자인 입문반', subHeadline: '초급자를 위한 실무 디자인 수업', ctaText: '입문반 수강 문의하기',
    },
  };
}

function view(data: MarketingReport) {
  return load(renderToStaticMarkup(React.createElement(SectorView, {report: data})));
}

test('paid sector uses captured copy and real checks, including when the count is below 40', () => {
  const data = report();
  const frozen = structuredClone(data);
  const $ = view(data);
  const checks = [...pageActions(data), ...interfaceActions(data)];
  assert.match($('.sd-kicker').text(), /디자인 교육/);
  assert.match($('.sd-brand').text(), /사각디자인/);
  assert.equal($('.sd-old del').text(), data.pageEvidence!.h1[0]);
  assert.equal($('.sd-new strong').text(), data.exampleCopy.heroHeadline);
  assert.equal($('.sd-target').length, 3);
  assert.equal($('.sd-value').last().text(), '수업 문의');
  assert.equal($('.sd-wheel path').length, checks.length);
  for (const key of ['check', 'seen', 'manual'])
    assert.equal($('.sd-wheel path[data-type=' + key + ']').length, checks.filter(row => row.state === key).length);
  assert.equal($('.mss-photo, img, a[href]').length, 0);
  assert.doesNotMatch($.html(), /가상 사례|검증 안 된 원문|가짜 버튼|PRIVATE|private\.png/);
  data.pageEvidence!.siteEditing!.interfaceFacts = undefined;
  assert.equal(view(data)('.sd-wheel path').length, pageActions(data).length);
  data.pageEvidence!.siteEditing!.interfaceFacts = frozen.pageEvidence!.siteEditing!.interfaceFacts;
  assert.deepEqual(data, frozen);
});

test('all edit combinations use the selected local copy without altering evidence', () => {
  const data = report();
  const frozen = structuredClone(data);
  const model = liveSector(data);
  assert.ok(!('missing' in model));
  assert.deepEqual(model.rows.map(row => row.edit[2]), ['실무자 디자인 입문반', '초급자를 위한 실무 디자인 수업', '입문반 수강 문의하기']);
  for (let mask = 0; mask < 8; mask++) {
    const brief = sectorBrief(model.rows, mask);
    for (const [step, row] of model.rows.entries()) {
      const $ = load(renderToStaticMarkup(React.createElement(SectorEditor, {
        edits: model.rows.map(r => r.edit), editorId: 'paid', heading: model.heading,
        badge: '미리보기', mask, step, select: () => {}, update: () => {},
      })));
      assert.equal($('.sd-new strong').text(), row.edit[2]);
      assert.equal($('.sd-apply').attr('aria-pressed'), String(!!(mask & (1 << step))));
      assert.equal(brief.includes(row.edit[2]), !!(mask & (1 << step)));
    }
    assert.doesNotMatch(brief, /PRIVATE|https?:\/\//);
  }
  assert.deepEqual(data, frozen);
});

test('no fabricated success, score or change for missing, limited, mismatched or unchanged evidence', () => {
  const data = report();
  assert.equal(view({...data, pageEvidence: undefined})('.sd-target').length, 0);
  assert.equal(view({...data, industryDecision: undefined})('.sd-wheel').length, 0);
  for (const reason of ['restricted', 'redirected'] as const) {
    const $ = view({...data, industryDecision: {status: 'review', reason, evidence: [], sourceUrl: data.url}});
    assert.equal($('.sd-target, .sd-wheel, .sd-score').length, 0);
    assert.match($('.sd-unavailable').text(), /보류/);
  }
  const mismatch = {...data.pageEvidence!, finalUrl: 'https://other.test/'};
  assert.doesNotMatch(view({...data, pageEvidence: mismatch}).text(), /사각디자인/);
  data.exampleCopy = {heroHeadline: '사각디자인 학교', subHeadline: '[이용 조건]', ctaText: ''};
  assert.equal(view(data)('.sd-apply').length, 0);
  data.pageEvidence!.h1 = [];
  data.exampleCopy.heroHeadline = '새 대표 제목';
  const $ = view(data);
  assert.equal($('.sd-old del, .sd-next').length, 0);
  assert.match($('.sd-old').text(), /원문 미확인/);
});

test('score tile and local handoff are scoped to the recorded page and selected edits', () => {
  const data = report();
  data.evidenceReview = {
    version: 1, sourceUrl: data.url, capturedAt: data.pageEvidence!.capturedAt, score: 75,
    passed: 3, assessed: 4, unknown: 2, note: '', criteria: [], axes: [],
  };
  assert.equal(view(data)('.sd-score strong').text(), '3/4');
  data.evidenceReview.sourceUrl = data.url + '/other';
  assert.equal(view(data)('.sd-score strong').length, 0);
  data.exampleCopy.heroHeadline = '문의 010-1111-2222 mail@example.com https://example.com/?token=PRIVATE';
  const model = liveSector(data);
  assert.ok(!('missing' in model));
  const handoff = sectorBrief(model.rows, 1);
  assert.match(handoff, /대표 제목/);
  assert.doesNotMatch(handoff, /010-1111|mail@|example\.com|PRIVATE|수강 문의/);
  data.industryDecision = {status: 'review', reason: 'insufficient', sourceUrl: data.url, evidence: []};
  data.exampleCopy = {heroHeadline: '[상품명]', subHeadline: '[제공 내용]', ctaText: '상세 안내 보기'};
  assert.equal(view(data)('.sd-target, .sd-apply').length, 0);
});

test('legacy reports show their own HTML checks without double counting them in a full report', () => {
  const data = report();
  data.evidenceReview = {
    version: 1, sourceUrl: data.url, capturedAt: data.pageEvidence!.capturedAt, score: 50,
    passed: 1, assessed: 2, unknown: 1, note: '', axes: [],
    criteria: (['pass', 'warning', 'review'] as const).map((status, i) => ({
      id: String(i), label: '진단 ' + i, status, rule: '기준', locator: '', evidence: '수집 내용',
    })),
  };
  assert.equal(view(data)('.sd-wheel path').length, pageActions(data).length + interfaceActions(data).length);
  const $ = view({...data, industryDecision: undefined});
  assert.equal($('.sd-wheel path').length, 3);
  assert.match($('.sd-summary h3').text(), /HTML 기본 3개 항목/);
  for (const key of ['check', 'seen', 'manual']) assert.equal($('.sd-wheel path[data-type=' + key + ']').length, 1);
});
