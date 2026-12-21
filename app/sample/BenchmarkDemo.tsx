'use client';

import React, { useId, useRef, useState } from 'react';
import { history } from '../lab/examples';
import './benchmark-demo.css';

const sample = history.at(-1)!.bench!;
const metrics = sample.metrics!;
type Metric = (typeof metrics)[number];
const criteria = { average: '업종 평균', topTen: '상위 10% 진입선' } as const;
type Reference = keyof typeof criteria;
const orders = { improve: '보완 먼저', strength: '강점 먼저', page: '진단 순서' } as const;
type Order = keyof typeof orders;

// Editorial examples, independent of the measured scores.
const edits: Record<string, [string, string, string, string]> = {
  adLanding: [
    '광고와 첫 화면의 할인 조건을 맞춰 보세요.',
    '첫 구매 30% 할인',
    '첫 구매 시 최대 30% 할인 쿠폰',
    '광고를 누른 뒤 스크롤 없이 할인 대상과 한도를 모두 찾을 수 있나요?',
  ],
  copywriting: [
    '추상적인 표현을 구체적인 사용 장면으로 바꿔 보세요.',
    '매일 만나는 특별한 순간',
    '세안 뒤, 온결 수분 크림으로 마무리하세요.',
    '문구만 읽고 무엇을 언제 쓰는지 설명할 수 있나요?',
  ],
  conversionFlow: [
    '옵션을 고르기 전에 결제 조건을 알려주세요.',
    '결제 단계에서 배송비 확인',
    '옵션 위에 ‘5만 원 이상 결제 시 무료배송’ 표시',
    '장바구니에 넣기 전에 무료배송 기준을 알 수 있나요?',
  ],
  cta: [
    '버튼을 누르면 일어날 일을 적어 보세요.',
    '자세히 보기',
    '첫 구매 쿠폰 받기',
    '버튼을 누르면 실제로 쿠폰 발급 화면이 열리나요?',
  ],
  firstView: [
    '브랜드와 제품 종류를 첫 줄에 모아 보세요.',
    '매일 만나는 촉촉함',
    '온결 수분 크림 · 첫 구매 혜택',
    '첫 화면을 잠깐 본 뒤에도 브랜드와 제품 종류를 함께 기억하나요?',
  ],
  trust: [
    '혜택 곁에 적용 조건을 확인할 길을 두세요.',
    '회원 혜택 제공',
    '회원 전용 적립금 · 적립 조건 보기',
    '회원 혜택 옆에서 적립 대상과 사용 조건을 열어 볼 수 있나요?',
  ],
  mobileUx: [
    '작은 화면에서는 구매 버튼을 쉽게 닿는 곳에 두세요.',
    '긴 상품 설명 아래 구매 버튼',
    '화면 아래에 고정한 ‘옵션 선택’ 버튼',
    '휴대폰에서 옵션을 펼쳐도 고정 버튼이 마지막 항목을 가리지 않나요?',
  ],
  seo: [
    '검색 제목과 상품명에 같은 핵심어를 쓰세요.',
    '온결 스토어 | 상품 상세',
    '온결 수분 크림 | 온결 스토어',
    '브라우저 탭과 상품 상세 제목에 모두 ‘온결 수분 크림’이 보이나요?',
  ],
};

const gap = (metric: Metric, ref: Reference) => metric.ours - metric[ref];
const signed = (value: number) => (value > 0 ? '+' : '') + value + '점';
const rotation = (value: number) => 'rotate(' + (value * 2.52 - 126) + 'deg)';
const arc = 'M88.58 224.42 A113 113 0 1 1 271.42 224.42';
const ticks = Array.from({ length: 51 }, (_, i) => i * 2);
const gapScale = Math.ceil(Math.max(...metrics.flatMap(m => [Math.abs(gap(m, 'average')), Math.abs(gap(m, 'topTen'))])) / 5) * 5 || 5;

function Dial({ metric, against, goal }: { metric: Metric; against: Reference; goal: number }) {
  const paint = useId();
  return (
    <svg className="bmd-dial" viewBox="0 0 360 254" role="img"
      aria-label={metric.label + ' 100점 만점에 ' + metric.ours + '점, 비교 기준 ' + metric[against] + '점, 설정 목표 ' + goal + '점'}>
      <defs>
        <linearGradient id={paint} x1="0" y1="1" x2="1" y2=".3">
          <stop stopColor="#528bff" /><stop offset=".54" stopColor="#46d3ff" /><stop offset="1" stopColor="#7effdc" />
        </linearGradient>
      </defs>
      <circle cx="180" cy="158" r="94" className="bmd-lens" />
      {ticks.map(n => (
        <path key={n} d={n % 10 ? 'M180 25v5' : 'M180 20v10'}
          className="bmd-tick" data-major={n % 10 === 0} data-lit={n <= metric.ours}
          style={{ transform: rotation(n) }} />
      ))}
      <g className="bmd-arcs">
        <path d={arc} className="bmd-base" />
        <path d={arc} pathLength="100" strokeDasharray={goal + ' 100'} className="bmd-plan" />
        <path d={arc} pathLength="100" strokeDasharray={metric.ours + ' 100'} className="bmd-actual"
          stroke={'url(#' + paint + ')'} />
      </g>
      {(['average', 'topTen'] as const).map(key => (
        <g key={key} className="bmd-pin" data-active={key === against} style={{ transform: rotation(metric[key]) }}>
          {key === 'average' ? <path d="M173 7h14l-7 12z" /> : <path d="M180 3l7 8-7 8-7-8z" />}
        </g>
      ))}
      <g className="bmd-beacon" style={{ transform: rotation(metric.ours) }}>
        <circle cx="180" cy="45" r="14" className="bmd-glow" />
        <circle cx="180" cy="45" r="7" className="bmd-now" />
      </g>
      {goal > metric.ours && (
        <g className="bmd-target" style={{ transform: rotation(goal) }}>
          <circle cx="180" cy="45" r="6" />
        </g>
      )}
      <g textAnchor="middle">
        <text x="180" y="119" className="bmd-dial-title">우리 점수</text>
        <text key={metric.key} x="180" y="185" className="bmd-figure">{metric.ours}</text>
        <text x="180" y="215" className="bmd-denom">100점 만점</text>
        <text x="57" y="246" className="bmd-end">0</text>
        <text x="303" y="246" className="bmd-end">100</text>
      </g>
    </svg>
  );
}

function Arrow({ back = false }: { back?: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d={back ? 'm12 4-6 6 6 6' : 'm8 4 6 6-6 6'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

export default function BenchmarkDemo() {
  const [against, setAgainst] = useState<Reference>('average');
  const [order, setOrder] = useState<Order>('improve');
  const ranked = [...metrics].sort((a, b) => gap(a, against) - gap(b, against));
  const rows = order === 'page' ? metrics : order === 'strength' ? [...ranked].reverse() : ranked;
  const [id, select] = useState(ranked[0].key);
  const [targets, setTargets] = useState<Record<string, number>>({});
  const slider = useRef<HTMLInputElement>(null);
  const index = rows.findIndex(m => m.key === id);
  const metric = rows[index];
  const delta = gap(metric, against);
  const [hint, before, after, check] = edits[id];
  const planKey = id + '-' + against;
  const defaultGoal = metric[against] > metric.ours ? metric[against] : Math.max(metric.ours, metric.topTen);
  const goal = targets[planKey] ?? defaultGoal;
  const distance = goal - metric[against];
  const missing = ranked.filter(m => gap(m, against) < 0).length;
  const updateGoal = (value: number) => setTargets(current => ({ ...current, [planKey]: value }));
  const cycle = (step: number) => select(rows[(index + step + rows.length) % rows.length].key);
  return (
    <>
      <div className="sv-hero bmd-hero">
        <div className="bmd-head">
          <div className="sv-kicker bmd-source">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
              <rect x="1" y="8" width="3" height="7" rx="1" /><rect x="6.5" y="4" width="3" height="11" rx="1" />
              <rect x="12" y="1" width="3" height="14" rx="1" />
            </svg>
            {sample.categoryLabel} {sample.sampleSize}곳 · {criteria[against]} 대비
          </div>
          <div className="sv-stat bmd-title" aria-live="polite" aria-atomic="true">
            <span className="bmd-reader">{criteria[against]} 대비 </span>{metric.label} <em key={planKey}>{signed(delta)}</em>
          </div>
          <p className="sv-text bmd-hint">{hint}</p>
          <div className="sv-tabs bmd-choices" role="group" aria-label="벤치마크 비교 기준">
            {(['average', 'topTen'] as const).map(key => (
              <button type="button" key={key} aria-pressed={against === key} onClick={() => setAgainst(key)}
                aria-label={criteria[key] + ' ' + metric[key] + '점'}>
                <i data-marker={key} aria-hidden="true" />{key === 'average' ? '업종 평균' : '상위 10%'} <b>{metric[key]}점</b>
              </button>
            ))}
          </div>
        </div>
        <div className="bmd-instrument">
          <Dial metric={metric} against={against} goal={goal} />
          <div className="bmd-nav" role="group" aria-label="영역 넘기기">
            <button type="button" aria-label="이전 영역" onClick={() => cycle(-1)}><Arrow back /></button>
            <span><b>{index + 1}</b> / {rows.length}</span>
            <button type="button" aria-label="다음 영역" onClick={() => cycle(1)}><Arrow /></button>
          </div>
        </div>
        <div className="bmd-simulator">
          <div className="bmd-goal">
            <span>목표 <strong>{goal}점</strong></span>
            <span className="bmd-status">{distance === 0 ? criteria[against] + '과 같은 점수' :
              criteria[against] + '보다 ' + Math.abs(distance) + '점 ' + (distance < 0 ? '낮음' : '높음')}</span>
          </div>
          <div className="bmd-control">
            <input ref={slider} type="range" min={metric.ours} max={100} step={1} value={goal}
              aria-label={metric.label + ' 목표 점수 조정'}
              aria-valuetext={goal === metric.ours ? goal + '점, 현재 점수 유지' : goal + '점, 현재보다 ' + (goal - metric.ours) + '점 높은 목표'}
              style={{ '--bmd-progress': ((goal - metric.ours) / (100 - metric.ours || 1)) * 100 + '%' } as React.CSSProperties}
              onChange={e => updateGoal(Number(e.target.value))} />
            <button type="button" onClick={() => updateGoal(defaultGoal)} className="bmd-reset"
              aria-label="추천 목표로 되돌리기" title="추천 목표로 되돌리기" disabled={goal === defaultGoal}>
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 8a7 7 0 1 1 .7 6M3 3v5h5" />
              </svg>
            </button>
          </div>
          <div className="bmd-caption"><b>{goal > metric.ours ? '현재 대비 ' + signed(goal - metric.ours) : '현재 점수 유지'}</b> · 목표를 직접 조절해 보세요.</div>
        </div>
      </div>
      <div className="bmd-board">
        <div className="bmd-plot">
          <div className="bmd-toolbar">
            <h3>{rows.length}개 영역별 격차</h3>
            <select value={order} aria-label="영역 정렬" onChange={e => setOrder(e.target.value as Order)}>
              {Object.entries(orders).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <p className="bmd-summary" aria-live="polite">{criteria[against]}보다 낮은 영역 <b>{missing}개</b> · 기준 이상 <b>{rows.length - missing}개</b></p>
          <div className="bmd-columns" aria-hidden="true">
            <span>영역</span><span>우리</span><span>기준</span>
            <span className="bmd-scale"><span>−{gapScale}</span><span>0</span><span>+{gapScale}</span></span><span>차이</span>
          </div>
          <div role="group" aria-label="영역을 선택해 수정 예시 보기" className="bmd-rows">
            {rows.map(m => {
              const diff = gap(m, against);
              return (
                <button type="button" className="bmd-row" key={m.key} aria-pressed={m.key === id}
                  data-ahead={diff >= 0} onClick={() => select(m.key)}
                  aria-label={m.label + ' 우리 ' + m.ours + '점, ' + criteria[against] + ' ' + m[against] + '점, 차이 ' + signed(diff)}>
                  <span className="bmd-label">{m.label}</span><b>{m.ours}</b><span>{m[against]}</span>
                  <span className="bmd-axis" aria-hidden="true">
                    <i style={{ width: Math.abs(diff) * 50 / gapScale + '%' }} />
                  </span>
                  <strong>{signed(diff)}</strong>
                </button>
              );
            })}
          </div>
        </div>
        <div className="bmd-case">
          <div className="bmd-case-header">
            <span>수정 예시</span>
            <button type="button" onClick={() => slider.current?.focus()}>목표 {goal}점 조정 ↑</button>
          </div>
          <div className="bmd-story" data-ahead={delta >= 0} key={id}>
            <h3>{metric.label} <span>{signed(delta)}</span></h3>
            <p>{hint}</p>
            <div className="bmd-old"><span>수정 전</span>{before}</div>
            <div className="bmd-new"><span>수정 후</span>{after}</div>
            <div className="bmd-check">
              <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="1.6" />
                <path d="m6 10 3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>{check}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
