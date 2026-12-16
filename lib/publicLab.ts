import { benchmarkStatistics, benchmarkKeys, BENCHMARK_METRICS, METRIC_LABELS } from './benchmarkStore';
import { INDUSTRY_LABELS } from './industryCategory';
import { DIAGNOSIS_METHOD } from './diagnosisComparison';
import { getRedisClient } from './redisClient';
export const sectors = [
  [
    'medical',
    '초진 예약 전에 확인할 정보',
    '예약 가능 시간과 전화 연결 버튼을 같은 화면에 배치했나요?',
    '진료과에서 담당 의료진 소개까지 한 번에 이동할 수 있나요?',
  ],
  [
    'beauty',
    '상품별 혜택과 이용 조건',
    '첫 구매 쿠폰의 최대 할인액과 적용 대상을 함께 보여주나요?',
    '옵션을 바꿔도 선택한 용량과 결제 금액이 맞나요?',
  ],
  [
    'commerce',
    '장바구니에서 달라지는 금액',
    '무료배송을 위한 최소 주문 금액을 구매 버튼 근처에서 볼 수 있나요?',
    '품절 옵션을 고르기 전에 재고 상태를 확인할 수 있나요?',
  ],
  [
    'legal',
    '상담 문의 전에 확인할 절차',
    '다루는 사건 유형과 담당자를 함께 제시했나요?',
    '상담을 신청하면 연락받을 시점과 방법이 보이나요?',
  ],
  [
    'food',
    '매장 방문 전 확인할 조건',
    '광고에서 본 메뉴와 매장에서 주문할 수 있는 메뉴가 일치하나요?',
    '지점별 영업시간과 마지막 주문 시간이 구분되나요?',
  ],
  [
    'education',
    '수강 신청 전 결정할 과정',
    '대상과 수업 방식, 시작일을 한눈에 비교할 수 있나요?',
    '신청 버튼을 누른 뒤 선택한 과정명이 유지되나요?',
  ],
  [
    'realestate',
    '관심 고객의 방문 예약',
    '광고 속 현장명과 상담 신청 화면의 현장명이 일치하나요?',
    '현장과 견본주택의 주소를 구분해 제시했나요?',
  ],
  [
    'manufacturing',
    '사양 확인부터 견적 요청까지',
    '규격과 최소 주문 수량을 문의 전에 확인할 수 있나요?',
    '견적 요청서에 선택한 제품명과 모델이 이어지나요?',
  ],
] as const;
export type PublicRow = {
  id: string;
  label: string;
  size: number | null;
  metrics: { label: string; average: number; topTen: number }[];
  title: string;
  checks: string[];
};
export function publicRow(
  entry: (typeof sectors)[number],
  source: unknown[] | null,
  method: string,
  now = Date.now()
): PublicRow {
  const [id, title, ...checks] = entry;
  const stats = source ? benchmarkStatistics(source, '', method, now) : null;
  const ready = !!stats && stats.sampleSize >= 10;
  return {
    id,
    title,
    label: INDUSTRY_LABELS[id],
    size: ready ? stats.sampleSize : source ? 0 : null,
    checks,
    metrics: ready
      ? BENCHMARK_METRICS.map((k) => ({
          label: METRIC_LABELS[k],
          average: stats.metrics[k]!.average,
          topTen: stats.metrics[k]!.topTen,
        }))
      : [],
  };
}
export async function publicSnapshot() {
  const method = DIAGNOSIS_METHOD + ':' + (process.env.OPENAI_MODEL || 'gpt-4.1-mini');
  const r = getRedisClient(),
    at = Date.now();
  if (!r) return { at, rows: sectors.map((s) => publicRow(s, null, method, at)) };
  const counts = r.pipeline();
  sectors.forEach(([id]) => counts.zcard(benchmarkKeys(id, method)[1]));
  const n = await counts.exec<number[]>();
  const rows: PublicRow[] = [];
  for (let i = 0; i < sectors.length; i++) {
    const entry = sectors[i];
    const raw = n[i] >= 10 ? await r.hvals(benchmarkKeys(entry[0], method)[0]).catch(() => null) : [];
    rows.push(publicRow(entry, raw, method, at));
  }
  return { at, rows };
}
