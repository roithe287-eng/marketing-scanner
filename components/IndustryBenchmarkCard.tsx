"use client";

/**
 * v45-W3: 수집 표본 비교 리더보드 카드
 * - 자동 감지된 업종에 대한 익명 집계 비교
 * - 표본 10개 미만이면 안내 메시지 표시
 * - 지표별 3열 비교 (수집 표본 평균 · 표본 90백분위 · 우리)
 * - 데이터 없으면 자동 숨김
 */

import {presentBenchmark} from "@/lib/benchmarkPresentation";
import type {
  IndustryBenchmark,
  IndustryMetric,
} from "../lib/reportSchema";

type Props = {
  benchmark?: IndustryBenchmark | null;
};

const metricStatus:Record<IndustryMetric['status'],{text:string;label:string}>={
  above_top:{text:'text-emerald-700',label:'90백분위 이상'},
  above_avg:{text:'text-sky-700',label:'평균 이상'},
  below_avg:{text:'text-amber-700',label:'평균 미달'},
  critical:{text:'text-rose-700',label:'평균보다 낮음'},
};

function MetricRow({ metric }: { metric: IndustryMetric }) {
  const c = metricStatus[metric.status];
  const gapSign = metric.gapVsAverage >= 0 ? "+" : "";

  const values = [
    {key:'average', label:'수집 표본 평균', value:metric.average},
    {key:'p90', label:'표본 90백분위', value:metric.topTen},
    {key:'own', label:'우리', value:metric.ours},
  ];
  const inScoreRange = values.every(item=>Number.isFinite(item.value)&&item.value>=0&&item.value<=100);

  return (
    <article className="benchmark-comparison" data-reading-graphic="benchmark-bullet">
      <header><h4>{metric.label}</h4><span className={c.text}>{c.label}</span></header>
      {inScoreRange&&<div className="benchmark-plot" aria-hidden="true">
        <div className="benchmark-track">
          <span className="benchmark-own-bar" style={{width:metric.ours+'%'}}/>
          <i data-marker="average" style={{left:metric.average+'%'}}/>
          <i data-marker="p90" style={{left:metric.topTen+'%'}}/>
        </div><div className="benchmark-limits"><span>0</span><span>100점</span></div>
      </div>}
      <dl>{values.map(item=><div key={item.key}><dt><i data-marker={item.key} aria-hidden="true"/>{item.label}</dt>
        <dd>{item.value}{item.key==='own'&&<small>평균 대비 {gapSign}{metric.gapVsAverage}</small>}</dd></div>)}</dl>
    </article>
  );

}

export default function IndustryBenchmarkCard({ benchmark }: Props) {
  benchmark=presentBenchmark(benchmark);
  if (!benchmark) return null;

  const {
    categoryLabel,
    sampleSize,
    hasSufficientSample,
    summary,
    metrics,
    strongestArea,
    weakestArea,
    priorityActions,
  } = benchmark;

  // 표본 부족 시 안내 카드
  if (!hasSufficientSample) {
    return (
      <section className="report-benchmark jm-card p-5 md:p-7 lg:p-8">
        <div className="mb-3 md:mb-4">
          <div className="flex items-center gap-2 mb-2">
            <span aria-hidden="true" className="text-[20px] md:text-[22px]">🏆</span>
            <h3 className="text-[20px] md:text-[24px] lg:text-[26px] font-extrabold text-neutral-900 leading-tight">
              수집 표본 비교
            </h3>
          </div>
          <p className="text-[13px] md:text-[15px] text-neutral-500 leading-relaxed">
            자동 분류된 업종의 수집 표본을 같은 진단 방식으로 비교합니다.
          </p>
        </div>

        <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-5 md:p-6">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="text-[20px] md:text-[22px]">📊</span>
            <div className="min-w-0">
              <h4 className="text-[15px] md:text-[16px] font-bold text-amber-900 mb-1">
                {categoryLabel} 비교 표본 준비 중
              </h4>
              <p className="text-[13px] md:text-[14px] text-amber-800 leading-relaxed break-words">
                {summary}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="report-benchmark jm-card p-5 md:p-7 lg:p-8">
      {/* Header */}
      <div className="mb-5 md:mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span aria-hidden="true" className="text-[20px] md:text-[22px]">🏆</span>
          <h3 className="text-[20px] md:text-[24px] lg:text-[26px] font-extrabold text-neutral-900 leading-tight">
            수집 표본 비교
          </h3>
        </div>
        <p className="text-[13px] md:text-[15px] text-neutral-500 leading-relaxed">
          <span className="font-bold text-neutral-900">{categoryLabel}</span> 업종
          사이트 <span className="font-bold text-neutral-900">{sampleSize}개</span>{" "}
          수집 표본과 비교했습니다. 자사는 평균 계산에서 제외합니다.
        </p>
      </div>

      {/* Summary Strip */}
      <div className={`grid grid-cols-1 ${strongestArea || weakestArea ? "md:grid-cols-3" : ""} gap-3 md:gap-4 mb-5 md:mb-6`}>
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 md:p-5">
          <div className="text-[11px] md:text-[13px] font-semibold uppercase tracking-wide text-neutral-500 mb-1">
            업종 감지
          </div>
          <div className="text-[18px] md:text-[22px] font-extrabold text-neutral-900 leading-tight break-words">
            {categoryLabel}
          </div>
          <div className="text-[11px] md:text-[12px] text-neutral-500 mt-1">
            비교군 N={sampleSize} · 자동 분류 · 추정
          </div>
        </div>
        {strongestArea && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 md:p-5">
            <div className="text-[11px] md:text-[13px] font-semibold uppercase tracking-wide text-emerald-700 mb-1">
              강점 영역
            </div>
            <div className="text-[14px] md:text-[15px] font-bold text-emerald-800 leading-tight break-words">
              {strongestArea}
            </div>
          </div>
        )}
        {weakestArea && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 md:p-5">
            <div className="text-[11px] md:text-[13px] font-semibold uppercase tracking-wide text-rose-700 mb-1">
              최약 영역
            </div>
            <div className="text-[14px] md:text-[15px] font-bold text-rose-800 leading-tight break-words">
              {weakestArea}
            </div>
          </div>
        )}
      </div>

      {/* 지표별 비교 리스트 */}
      {metrics && metrics.length > 0 && (
        <div className="space-y-2 md:space-y-3 mb-5 md:mb-6" id="industry-benchmark-metrics" data-reading-topic="우리 점수와 업종 표본 비교" data-reading-terms="평균 표본 90백분위 벤치마크">
          {metrics.map((m) => (
            <MetricRow key={m.key} metric={m} />
          ))}
        </div>
      )}

      {/* 우선 액션 */}
      {priorityActions && priorityActions.length > 0 && (
        <div className="rounded-2xl border border-neutral-900 bg-neutral-900 text-white p-5 md:p-6">
          <div className="flex items-center gap-2 mb-3">
            <span aria-hidden="true" className="text-[18px]">💡</span>
            <h4 className="text-[16px] md:text-[18px] font-extrabold">
              벤치마크 기반 우선 액션
            </h4>
          </div>
          <ol className="space-y-2">
            {priorityActions.slice(0, 5).map((action, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-[14px] md:text-[15px] leading-relaxed"
              >
                <span className="shrink-0 w-6 h-6 rounded-full bg-white text-neutral-900 font-bold flex items-center justify-center text-[13px] tabular-nums">
                  {idx + 1}
                </span>
                <span className="break-words">{action}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <details open className="mt-4 rounded-xl border border-neutral-200 p-4"><summary className="simple-report-summary cursor-pointer font-bold"><span>표본 집계 기준</span></summary><p className="mt-3 text-sm leading-7">{benchmark.scopeNote || "집계 방법이 확인된 표본만 제공합니다."} 표본 90백분위는 점수를 오름차순으로 정렬했을 때 90% 위치의 값입니다.</p></details>
    </section>
  );
}
