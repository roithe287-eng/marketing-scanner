'use client';

import React, { useId, useState } from 'react';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { signed, stamp } from '@/lib/lab';
import { history } from '../lab/examples';
import './trend-demo.css';

const metrics = [{ key: 'total', label: '종합점수', short: '종합' }, ...diagnosisAxes] as const;
type Metric = (typeof metrics)[number]['key'];

const nextCheck: Record<Metric, string> = {
  total: '8개 항목 중 카피만 첫 진단보다 낮아요. 카피를 눌러 어느 날 점수가 떨어졌는지 확인하세요.',
  firstView: '두 번째 진단에서 17점 올랐어요. 당시 제목과 사진만 보고도 어떤 제품인지 알 수 있는지 물어보세요.',
  cta: '12월 14일에 25점 올랐어요. 당시 구매 버튼 문구와 클릭 후 첫 화면을 대조하세요.',
  copywriting: '종합은 16점 올랐지만 카피는 12월 12일에 4점 떨어졌어요. 당시 상품 설명에서 혜택이 빠졌는지 확인하세요.',
  trust: '두 번째 진단부터 꾸준히 올랐어요. 구매를 결정할 때 배송일과 반품 조건이 함께 보이는지 확인하세요.',
  conversionFlow: '구매 버튼은 78점인데 전환 흐름은 69점이에요. 버튼을 누른 뒤 결제까지 필수 입력란을 세어 보세요.',
  adLanding: '마지막 진단에서 가장 낮은 항목이에요. 광고의 첫 구매 할인 조건을 상품명 옆에서도 확인할 수 있나요?',
  mobileUx: '12월 14일에 6점 올랐어요. 작은 화면에서도 옵션을 고를 때 구매 버튼이 가려지지 않는지 확인하세요.',
  seo: '12월 14일에 3점 떨어졌다가 회복했어요. 그날과 지금의 검색 제목에서 상품명을 비교하세요.',
};

const dates = history.map((row) => stamp(row.at).slice(0, 5));
const totals = history.map((row) => row.total);
const x = (i: number) => 32 + (312 * i) / (history.length - 1);

export default function TrendDemo() {
  const [key, select] = useState<Metric>('copywriting');
  const gradient = useId();
  const metric = metrics.find((item) => item.key === key)!;
  const compare = key !== 'total';
  const scores = history.map((row) => key === 'total' ? row.total : row.scores[key]);
  const start = scores[0], end = scores[scores.length - 1];
  const min = Math.floor(Math.min(...scores, ...totals) / 10) * 10;
  const max = Math.ceil(Math.max(...scores, ...totals) / 10) * 10;
  const y = (n: number) => 113 - ((n - min) * 86) / Math.max(1, max - min);
  const line = (values: number[]) => values.map((n, i) => `${x(i)},${y(n)}`).join(' ');
  const chartLabel = scores.map((n, i) =>
    `${dates[i]} ${metric.short} ${n}점${compare ? `, 종합 ${totals[i]}점` : ''}`
  ).join('. ');

  return (
    <div className="sv-split sv-trend">
      <div>
        <div aria-live="polite" aria-atomic="true">
          <div className="sv-kicker">{metric.label} · 첫 진단 대비 {signed(end - start)}점</div>
          <div className="sv-stat">{start}점 → <em>{end}점</em></div>
          <p className="sv-text">{nextCheck[key]}</p>
        </div>
        <div className="sv-tabs sv-trend-tabs" role="group" aria-label="점수 변화 항목 선택">
          {metrics.map((item) => (
            <button key={item.key} type="button" title={item.label} aria-pressed={item.key === key}
              onClick={() => select(item.key)}>
              {item.short}
            </button>
          ))}
        </div>
      </div>
      <div className="sv-paper sv-trend-chart">
        <div className="sv-trend-legend" aria-hidden="true">
          <b>진단일별 점수</b>
          {compare && <span className="sv-trend-ref">종합</span>}
          <span>{metric.short}</span>
        </div>
        <svg viewBox="0 0 376 160" role="img" aria-label={chartLabel}>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#18b69c" stopOpacity=".24" />
              <stop offset="1" stopColor="#18b69c" stopOpacity="0" />
            </linearGradient>
          </defs>
          {scores.map((_, i) => (
            <path key={i} d={`M${x(i)} 10V133`} stroke="#d9e4f2" strokeDasharray="3 4" />
          ))}
          <polygon points={`32,134 ${line(scores)} 344,134`} fill={`url(#${gradient})`} />
          {compare && <polyline points={line(totals)} stroke="#446aba" strokeWidth="2.5"
            fill="none" strokeDasharray="5 5" strokeLinejoin="round" />}
          <polyline points={line(scores)} stroke="#008579" strokeWidth="3.5" fill="none" strokeLinejoin="round" />
          {scores.map((n, i) => {
            const above = !compare || n >= totals[i];
            return (
              <g key={dates[i]} textAnchor="middle">
                {compare && (
                  <>
                    <circle cx={x(i)} cy={y(totals[i])} r="4" fill="#446aba" stroke="white" strokeWidth="2" />
                    <text x={x(i)} y={y(totals[i]) + (above ? 20 : -11)} fill="#365897">{totals[i]}</text>
                  </>
                )}
                <circle cx={x(i)} cy={y(n)} r="5.5" fill="#008579" stroke="white" strokeWidth="2.5" />
                <text x={x(i)} y={y(n) + (above ? -11 : 20)} fill="#006a61">{n}</text>
                <text x={x(i)} y="155" fill="#506988" fontSize="14" fontWeight="600">{dates[i]}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
