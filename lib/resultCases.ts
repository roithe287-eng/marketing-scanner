import { profiles } from './sampleProfiles';
import { scannerSamples } from './scannerSamples';
import type { Reading } from './lab';
import { diagnosisAxes } from './diagnosisVisuals';

export const caseIds = ['food', 'beauty', 'bedding', 'clinic', 'property', 'b2b'] as const;
export type CaseId = (typeof caseIds)[number];
export type CaseInfo = {
  id: CaseId;
  kind: 'commerce' | 'service';
  name: string;
  label: string;
  url: string;
  product: string;
  goal: string;
  offer: string;
  ad: string;
  headline: string;
  cta: string;
  before: [string, string, string];
  after: [string, string, string];
  scores: Reading['scores'];
};
const labels = {
  food: '식품몰',
  beauty: '뷰티',
  bedding: '침구',
  clinic: '병의원',
  property: '분양',
  b2b: 'B2B 제조',
};
function profile(id: CaseId): CaseInfo {
  const label = labels[id];
  if (id === 'bedding') {
    return {
      id,
      label,
      kind: 'commerce',
      name: '느린밤',
      url: 'https://sleep.example/duvet',
      product: '워싱 순면 차렵이불',
      goal: '크기 선택 후 구매',
      offer: '이불 단품 · SS 150×200cm 59,000원 / Q 200×230cm 79,000원 · 베개커버 별도',
      ad: 'SS와 Q 중 침대에 맞는 순면 차렵이불 고르기',
      headline: '나를 위한 편안한 쉼',
      cta: '선택하기',
      before: ['나를 위한 편안한 쉼', '사이즈 1 / 사이즈 2', '선택하기'],
      after: [
        '워싱 순면 차렵이불 단품',
        'SS 150×200cm / Q 200×230cm · 베개커버 별도',
        '크기별 가격 확인하기',
      ],
      scores: {
        firstView: 69,
        cta: 58,
        copywriting: 63,
        trust: 78,
        conversionFlow: 41,
        adLanding: 53,
        mobileUx: 70,
        seo: 76,
      },
    };
  }
  const meta = profiles[id],
    edits = scannerSamples.find((s) => s.id === id)!.edits;
  return {
    id,
    label,
    kind: id === 'food' || id === 'beauty' ? 'commerce' : 'service',
    name: meta.name,
    url: 'https://' + meta.host,
    product: meta.product,
    goal: meta.goal,
    offer: meta.terms,
    ad: meta.ad,
    headline: edits[0][1],
    cta: edits[2][1],
    before: [edits[0][1], edits[1][1], edits[2][1]],
    after: [edits[0][2], edits[1][2], edits[2][2]],
    scores: Object.fromEntries(
      diagnosisAxes.map((a) => [a.key, meta.ratings[a.key][0]]),
    ) as Reading['scores'],
  };
}
export const caseInfo = Object.fromEntries(caseIds.map((id) => [id, profile(id)])) as Record<
  CaseId,
  CaseInfo
>;
