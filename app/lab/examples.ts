import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { rate, type Comparison, type Match, type Reading, type TestStats } from '@/lib/lab';

const checks = [
  ['검색 제목', '메타 설명', '대표 주소'],
  ['주제 제목 H1', '소제목 H2', '문서 언어'],
  ['기기 너비 대응', '확대 허용 설정', '화면별 이미지'],
  ['행동 버튼', '문의·예약 경로', '링크 이름'],
  ['연락처 단서', '운영 주체', '개인정보 안내'],
  ['공유 제목', '공유 설명', '공유 이미지'],
];
const facts = [
  [
    ['해온치과 | 부산 서면', '', '대표 주소 1개'],
    ['서면에 있는 해온치과', '', '한국어'],
    ['확인', '확인', ''],
    ['', '', '확인'],
    ['전화', '병원명', '개인정보처리방침'],
    ['해온치과', '', '확인'],
  ],
  [
    ['서면 가온치과', '야간진료 시간과 예약 방법 안내', '대표 주소 1개'],
    ['가온치과 진료 예약', '3개', '한국어'],
    ['확인', '확인', '확인'],
    ['진료 예약', '예약 폼', '확인'],
    ['전화', '병원명', ''],
    ['가온치과', '진료 예약 안내', '확인'],
  ],
  [
    ['서면 나란치과', '첫 방문을 위한 진료 안내', ''],
    ['나란치과 위치 안내', '2개', '한국어'],
    ['확인', '확인', ''],
    ['전화 상담', '전화 연결', ''],
    ['전화', '병원명', '개인정보처리방침'],
    ['나란치과', '', '확인'],
  ],
];
export const comparison: Comparison = {
  tasks: [],
  sites: facts.map((rows, i) => ({
    name: ['해온치과', '가온치과', '나란치과'][i],
    industry: '치과',
    url: '',
    axes: rows.map((values, j) => ({
      score: rate(values.filter(Boolean).length, 3),
      facts: values.map((value, k) => ({ label: checks[j][k], value, found: !!value })),
    })),
    total: rate(rows.flat().filter(Boolean).length, 18),
  })),
};
export const match: Match = {
  name: '온결 스토어',
  url: '',
  headline: '민감한 피부를 위한 수분 크림',
  cta: '구매하기',
  score: 25,
  rows: [
    {
      claim: '첫 구매 30% 할인',
      where: '본문',
      evidence: '첫 구매 고객에게 최대 30% 할인 쿠폰을 드립니다.',
      status: 'review',
    },
    { claim: '무료배송', where: '본문', evidence: '5만 원 이상 결제 시 무료배송', status: 'review' },
    {
      claim: '당일 발송',
      where: '미확인',
      evidence: '수집한 본문에 발송 예정일이 없습니다.',
      status: 'missing',
    },
    { claim: '회원 전용 적립금', where: '소제목', evidence: '회원 전용 적립금 받기', status: 'found' },
  ],
};
export const recall: TestStats = {
  started: 24,
  versions: [
    [
      { n: 10, hits: [1, 8, 2, 1] },
      { n: 4, hits: [1, 3, 1, 1] },
      { n: 5, hits: [0, 5, 1, 0] },
      { n: 1, hits: [0, 0, 0, 0] },
    ],
    [
      { n: 10, hits: [3, 9, 5, 4] },
      { n: 4, hits: [2, 4, 3, 2] },
      { n: 5, hits: [1, 4, 2, 2] },
      { n: 1, hits: [0, 1, 0, 0] },
    ],
  ],
  expires: 0,
  keys: ['온결', '수분 크림', '첫 구매 할인', '구매하기'],
  groups: [
    { n: 20, hits: [4, 17, 7, 5] },
    { n: 8, hits: [3, 7, 4, 3] },
    { n: 10, hits: [1, 9, 3, 2] },
    { n: 2, hits: [0, 1, 0, 0] },
  ],
};
const avg = [74, 79, 71, 76, 73, 82, 78, 68],
  top = [91, 93, 86, 91, 88, 94, 92, 87];
export const history: Reading[] = [
  [52, 38, 66, 73, 42, 55, 69, 85],
  [69, 42, 62, 72, 55, 56, 71, 85],
  [70, 67, 63, 75, 64, 58, 77, 82],
  [82, 78, 64, 83, 69, 61, 81, 86],
].map((values, i) => ({
  group: 'sample',
  at: Date.UTC(2026, 11, 10 + i * 2, 4, 10),
  label: '온결 스토어 · 상품 상세',
  total: Math.round(values.reduce((a, b) => a + b) / 8),
  scores: Object.fromEntries(diagnosisAxes.map((a, j) => [a.key, values[j]])) as Reading['scores'],
  bench: {
    methodVersion: 2,
    category: 'beauty',
    categoryLabel: '뷰티·미용',
    hasSufficientSample: true,
    sampleSize: 124,
    summary: '',
    metrics: diagnosisAxes.map((a, j) => ({
      key: a.key,
      label: a.label,
      ours: values[j],
      average: avg[j],
      topTen: top[j],
      gapVsAverage: values[j] - avg[j],
      gapVsTopTen: values[j] - top[j],
      status: values[j] >= avg[j] ? 'above_avg' : 'below_avg',
    })),
  },
}));
