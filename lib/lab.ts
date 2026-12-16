import type { IndustryBenchmark, MarketingReport } from './reportSchema';

export const labIds = ['compare', 'recall', 'match', 'health', 'bench'] as const;
export type Tool = (typeof labIds)[number];
export const tools = {
  compare: {
    name: '경쟁사 비교',
    icon: 'compare',
    prompt: '경쟁사와 어디서 차이가 날까요?',
    hint: '우리 사이트와 경쟁사 최대 두 곳을 같은 기준으로 비교합니다.',
    short: '최대 3개 사이트',
  },
  recall: {
    name: '5초 테스트',
    icon: 'clock',
    prompt: '5초 뒤에도 기억에 남을까요?',
    hint: '첫 화면을 본 사람들이 브랜드와 혜택을 얼마나 기억하는지 비교하세요.',
    short: '무료 링크 만들기',
  },
  match: {
    name: '광고 일치도',
    icon: 'focus',
    prompt: '광고에서 본 혜택을 찾을 수 있나요?',
    hint: '광고 문구와 도착 페이지를 나란히 놓고 혜택과 조건을 대조합니다.',
    short: '소재와 랜딩 대조',
  },
  health: {
    name: '건강검진',
    icon: 'chart',
    prompt: '수정한 뒤에 무엇이 달라졌을까요?',
    hint: '같은 주소를 다시 진단하면 8개 항목의 점수 변화를 확인할 수 있습니다.',
    short: '재진단 추이',
  },
  bench: {
    name: '업종 벤치마크',
    icon: 'search',
    prompt: '같은 업종에서 우리 강점은 뭘까요?',
    hint: '같은 방식으로 진단한 동종 사이트의 평균과 상위 10% 기준을 비교합니다.',
    short: '동종 표본 비교',
  },
} as const;
export const isTool = (value: unknown): value is Tool => labIds.some((id) => id === value);
export const dimensions = [
  '검색 기본',
  'AI 문서 구조',
  '모바일 설정',
  '행동 유도',
  '신뢰 정보',
  '콘텐츠 구성',
];
export type Task = { owner: string; edit: string; check: string };
export type SiteScore = {
  name: string;
  url: string;
  industry: string;
  axes: { score: number; facts: { label: string; found: boolean; value: string }[] }[];
  total: number;
};
export type Comparison = { sites: SiteScore[]; tasks: (Task & { axis: number; label: string })[] };
export type MatchRow = {
  claim: string;
  status: 'found' | 'review' | 'missing';
  where: string;
  evidence: string;
  task?: Task;
};
export type Match = {
  name: string;
  url: string;
  rows: MatchRow[];
  score: number;
  headline: string;
  cta: string;
  proposals?: string[];
};
export type Reading = {
  rescan?: string;
  guides?: Record<string, Task>;
  group: string;
  label: string;
  at: number;
  total: number;
  scores: MarketingReport['diagnosis'];
  bench?: IndustryBenchmark | null;
};
export const recallLabels = ['브랜드', '상품·서비스', '핵심 혜택', '다음 행동'];
export const questions = [
  '어느 브랜드였나요?',
  '어떤 상품이나 서비스였나요?',
  '기억나는 혜택이 있나요?',
  '무엇을 하도록 안내했나요?',
];
export const cohorts = ['전체', '지인', '잠재 고객', '기타'] as const;
export type Count = { n: number; hits: number[] };
export type TestStats = {
  versions?: [Count[], Count[]];
  started: number;
  groups: Count[];
  expires: number;
  keys: string[];
};
export type TestKey = { paired?: boolean; id: string; owner: string; expires: number };
export type LabSettings = Record<Tool, number>;
export const defaults: LabSettings = { compare: 100, recall: 100, match: 100, health: 500, bench: 500 };
export type LabStats = { settings: LabSettings; days: { day: string; counts: Record<string, number> }[] };
export function groupReadings(rows: Reading[]) {
  const grouped = new Map<string, Reading[]>();
  for (const r of [...rows].sort((a, b) => b.at - a.at)) {
    const group = grouped.get(r.group) || [];
    if (!group.some((row) => row.at === r.at)) group.push(r);
    grouped.set(r.group, group);
  }
  return [...grouped.values()].map((g) => g.reverse());
}
export function stamp(ms: number) {
  const d = new Date(ms + 9 * 3600000).toISOString();
  return d.slice(5, 10).replace('-', '.') + ' ' + d.slice(11, 16);
}
export const signed = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(1));
export const rate = (part: number, total: number) => (total ? Math.round((part * 100) / total) : 0);
