import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, scenario, roles, phases, recipes, ticket, mergeMarks, direction } from '../lib/studio';
import { cleanBrief } from '../lib/briefText';
import { previousSnapshot, compareSnapshot } from '../lib/reportChanges';
import { serviceReviewReport } from './fixtures/service-review-report';
import { MarketingReportSchema } from '../lib/reportSchema';
import { MARKETING_RESPONSE_FORMAT, MARKETING_DETAILED_RESPONSE_FORMAT } from '../lib/marketingModelSchema';

const base = serviceReviewReport();
const row = cleanBrief({
  id: 'edit-hero',
  group: '문구 제안',
  title: '제목',
  verify: false,
  role: '마케터',
  evidence: '기존 문구',
  action: '변경 제안 https://example.org/ user@example.org 010-2345-6789',
  location: '첫 화면',
  completion: '대상 확인',
});
test('42 inputs each produce distinct instructions for three roles and three phases', () => {
  const saved = new Set<string>();
  for (const id of Object.keys(recipes)) {
    for (const role of roles.keys())
      for (const phase of phases.keys()) {
        const result = ticket({ ...row, id: id.startsWith('edit-') ? id : 'page-' + id }, role, phase, {
          origin: 'manual',
          x: 18,
          y: 52,
        });
        assert.equal(result.fields.length, 3);
        assert.ok(result.full.includes(roles[role]) && result.full.includes(phases[phase]));
        assert.ok(result.full.includes(recipes[id][role]) && result.full.includes(recipes[id][3]));
        assert.ok(result.full.includes('18%') && result.full.includes('52%'));
        assert.doesNotMatch(result.full, /example.org|010-2345/);
        assert.equal(result.rows.length, 7);
        saved.add(result.full);
      }
  }
  assert.equal(saved.size, 378);
});
test('simulation requires all inputs and distinguishes percentage points, zero and a lower target', () => {
  const params = { spend: '1,000,000', visits: '5,000', rate: '2', goal: '2.5' };
  assert.deepEqual(scenario(params).data, {
    base: 100,
    target: 125,
    baseCpa: 10000,
    targetCpa: 8000,
    extra: 25,
    delta: 0.5,
    cost: 200,
  });
  assert.equal(scenario(blank).data, null);
  for (const v of ['1e4', '-1', '1,00', 'NaN', 'Infinity', '12.9', '0', '1,'])
    assert.equal(scenario({ ...params, visits: v }).data, null);
  for (const v of ['-1', '100.01', '2,5', '1e1', '123.45678'])
    assert.equal(scenario({ ...params, goal: v }).data, null);
  assert.equal(scenario({ ...params, goal: '0' }).data?.targetCpa, null);
  assert.equal(scenario({ ...params, goal: '0' }).data?.extra, -100);
  assert.equal(scenario({ ...params, rate: '0', goal: '.25' }).data?.target, 12.5);
  assert.equal(scenario({ ...params, spend: '0', goal: '100' }).data?.targetCpa, 0);
});
test('new structured designs render with old reports and reject unknown layouts', () => {
  for (const format of [MARKETING_RESPONSE_FORMAT, MARKETING_DETAILED_RESPONSE_FORMAT]) {
    const shape = format.json_schema.schema as any;
    assert.ok(shape.required.includes('landingDraft'));
    assert.equal(shape.properties.landingDraft.additionalProperties, false);
  }
  assert.equal(direction(base).generated, false);
  const landingDraft = { layout: 'guide', accent: 'mint', sections: [{ title: '조건', detail: '신청 순서' }] };
  assert.equal(direction(MarketingReportSchema.parse({ ...base, landingDraft })).layout, 'guide');
  assert.ok(
    !MarketingReportSchema.safeParse({ ...base, landingDraft: { ...landingDraft, layout: 'unknown' } }).success
  );
});
test('only plausible pins can match known work, manual choice is authoritative', () => {
  const first = mergeMarks([row], {}, { hero: { x: 30, y: 5 }, form: { x: 4, y: 3 } });
  assert.deepEqual(Object.keys(first), ['edit-hero']);
  assert.equal(first['edit-hero'].origin, 'ai');
  const marks = { 'edit-hero': { x: 10, y: 20, origin: 'manual' as const } };
  assert.deepEqual(mergeMarks([row], marks, { hero: { x: 40, y: 56 } }), marks);
  assert.deepEqual(mergeMarks([row], {}, { hero: { x: 101, y: 40 } }), {});
  assert.deepEqual(mergeMarks([{ ...row, id: 'page-canonical' }], {}, { hero: { x: 50, y: 20 } }), {});
});
test('proposal match requires later same-method observations, independent of user review', () => {
  const old = {
    ...base,
    diagnosisMethod: 'match',
    exampleCopy: { ...base.exampleCopy, heroHeadline: '새 제목', ctaText: '신청 안내' },
    sharedRetention: { reportId: 'oldABC', createdAt: 1000, expiresAt: 10000 },
  };
  const current = {
    ...base,
    diagnosisMethod: 'match',
    pageEvidence: {
      ...base.pageEvidence,
      capturedAt: '2026-11-01T00:00:00.000Z',
      h1: ['새   제목'],
      ctaButtons: [],
    },
  };
  const before = previousSnapshot(old);
  assert.deepEqual(
    compareSnapshot(current, before, 2000)?.applied.map((r) => r.state),
    ['제안 문구 확인', '확인 보류']
  );
  assert.equal(
    compareSnapshot({ ...current, diagnosisMethod: 'other' }, before, 2000)?.applied[0].state,
    '확인 보류'
  );
  assert.equal(compareSnapshot(current, before, 10000), null);
  assert.equal(compareSnapshot({ ...current, url: current.url + '?t=1' }, before, 2000), null);
});
