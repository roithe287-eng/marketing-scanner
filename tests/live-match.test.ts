import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from 'cheerio';
import { AdView } from '../app/sample/AdDemo';
import type { Match, MatchRow } from '../lib/lab';

const found: MatchRow = { claim: '전자 계약', where: '본문', evidence: '전자 계약', status: 'found' };
const review: MatchRow = {
  claim: '무료 상담', where: '제목', evidence: '신규 회원만 무료 상담', status: 'review',
  task: { owner: '콘텐츠', edit: '상담 자격을 밝혀 주세요.', check: '신규 고객 적용 여부' },
};
const missing: MatchRow = { claim: '24시간 상담', where: '미확인', evidence: '일정 미확인', status: 'missing' };
function render(rows: MatchRow[], score: number, image?: string) {
  const data: Match = {
    rows, score, name: '상담소', url: 'https://example.org/',
    headline: '온라인 상담 예약', cta: '일정 보기', proposals: ['페이지 수정 지시문'],
  };
  return load(renderToStaticMarkup(React.createElement(AdView, { data, image })));
}

test('ad editor uses the live count, score, evidence and task without sample creative or landing instructions', () => {
  const $ = render([found, review, missing], 33, 'https://example.org/not-an-upload.jpg');
  assert.match($('.sv-kicker').text(), /상담소.*33%/);
  assert.match($('.adx-stat').text(), /2개/);
  assert.equal($('.adx-row').length, 3);
  assert.equal($('.adx-row[aria-pressed="true"] .adx-words').text(), review.claim);
  assert.match($('.adx-insight').text(), /상담 자격.*신규 고객 적용 여부/);
  assert.equal($('.adx-editor input').val(), review.evidence);
  assert.equal($('.adx-row[data-state="missing"] .adx-proof').text().includes(missing.evidence), true);
  assert.match($('.adx-all').text(), /1개 제외/);
  assert.match($('.adx-content').text(), /온라인 상담 예약.*일정 보기/);
  assert.equal($('img,.mss-photo').length, 0);
  assert.doesNotMatch($.root().text(), /온결|5만 원|30%|페이지 수정 지시문/);
});

test('unverified or conflicting snippets cannot become the proposed ad copy', () => {
  for (const row of [
    missing, { ...review, evidence: '무료 상담 종료' },
    { ...review, claim: '30% 할인', evidence: '최대 130% 할인' },
    { ...review, evidence: '무료 상담 ' + '장'.repeat(115) + ' 회원만' },
    { ...review, evidence: '<b>무료 상담</b> 회원만' },
  ]) {
    const $ = render([row], 0);
    assert.equal($('.adx-editor input').val(), '');
    assert.match($('.adx-fix').text(), /제외/);
    assert.equal($('.adx-proof b').length, 0);
  }
});

test('live ad visualization handles empty, fully matching and ten-claim results', () => {
  const empty = render([], 0);
  assert.match(empty('[role="status"]').text(), /대조할 문구가 없어요/);
  const jpeg = 'data:image/jpeg;base64,YQ==';
  const $ = render(Array.from({ length: 10 }, (_, i) => ({ ...found, claim: '계약 ' + i })), 100, jpeg);
  assert.equal($('.adx-idx').last().text(), '10');
  assert.match($('.adx-stat').text(), /10개 모두 일치/);
  assert.equal($('.adx-fix,.adx-all,.adx-reset').length, 0);
  assert.equal($('.adx-original-image').attr('src'), jpeg);
  assert.match($('.adx-copy').text(), /원문 복사/);
  assert.doesNotMatch($.root().text(), /0 \/ 0/);
});
