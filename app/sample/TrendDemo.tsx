'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { signed, stamp } from '@/lib/lab';
import { history } from '../lab/examples';
import './trend-demo.css';

type Axis = (typeof diagnosisAxes)[number];
const checks: Record<Axis['key'], string> = {
  firstView: '첫 화면을 처음 보는 사람에게 사진과 제목만 보고 어떤 제품인지 설명해 달라고 해보세요.',
  cta: '구매 버튼 문구가 클릭 직후의 화면과 맞는지 확인하세요. 옵션 선택이 먼저라면 버튼에도 알려주세요.',
  copywriting: '두 버전의 상품 설명을 나란히 놓고, 첫 구매 할인 대상과 혜택이 모두 보이는지 확인하세요.',
  trust: '상품 가격 근처에서 배송 예정일과 반품 조건을 찾을 수 있는지 확인하세요.',
  conversionFlow: '구매 버튼부터 결제까지 직접 진행해 보고, 같은 정보를 두 번 입력하는 곳을 줄이세요.',
  adLanding: '광고에 나온 첫 구매 혜택이 상품명 옆에도 같은 조건으로 적혀 있는지 대조하세요.',
  mobileUx: '휴대폰에서 수량을 바꿔 보세요. 키보드가 열려도 총액과 구매 버튼을 볼 수 있나요?',
  seo: '검색 제목과 본문의 대표 제목을 대조해 상품명과 용량이 서로 일치하는지 확인하세요.',
};

const dates = history.map((row) => stamp(row.at).slice(0, 5));
const totals = history.map((row) => row.total);
const last = history.length - 1;
const series = diagnosisAxes.map((axis) => {
  const scores = history.map((row) => row.scores[axis.key]);
  const steps = scores.map((score, i) => i ? score - scores[i - 1] : 0);
  const peak = steps.reduce((best, d, i) => Math.abs(d) > Math.abs(steps[best]) ? i : best, 1);
  return { ...axis, scores, steps, peak };
});
const trend = (n: number) => n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
const change = (n: number) => n === 0 ? '유지' : Math.abs(n) + (n > 0 ? '점 상승' : '점 하락');
const x = (i: number) => ((i + 0.5) * 100) / history.length;

function describe(item: (typeof series)[number], day: number) {
  if (day === 0) return '첫 진단에서 출발해요. 다음 날짜를 누르면 어떤 항목이 달라졌는지 볼 수 있어요.';
  const first = item.scores[0];
  const current = item.scores[day];
  const low = Math.min(...item.scores.slice(0, day + 1));
  if (current > low && current < first) {
    return `${dates[item.scores.indexOf(low)]}에 ${low}점까지 떨어졌어요. 이후 ${current - low}점을 회복했지만 첫 진단보다 ${first - current}점 낮아요.`;
  }
  const group = series.map((a) => a.steps[day]);
  if (item.steps[day] === 0) return '직전과 같은 점수예요. 같은 기간 다른 항목의 변화를 비교해 보세요.';
  const big = Math.max(...group) === item.steps[day] && item.steps[day] > 0;
  const gap = current - totals[day];
  return big
    ? `직전보다 ${item.steps[day]}점 올라 8개 항목 중 상승 폭이 가장 커요.`
    : `직전 대비 ${change(item.steps[day])}. 종합점수와 ${gap ? Math.abs(gap) + '점 차이예요.' : '같아요.'}`;
}

function Spark({ scores, day }: { scores: number[]; day: number }) {
  const y = (n: number) => 43 - (n - 30) * 0.62;
  const points = scores.map((n, i) => `${6 + (i * 124) / last},${y(n)}`).join(' ');
  return (
    <svg className="sv-trend-spark" viewBox="0 0 136 44" aria-hidden="true">
      <path d={`M6 ${y(scores[0])}H130`} stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 4" />
      <polygon points={`6,44 ${points} 130,44`} fill="currentColor" opacity=".075" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      {scores.map((n, i) => (
        <circle key={i} cx={6 + (i * 124) / last} cy={y(n)} r={day === i ? 4.5 : 2.4}
          fill={day === i ? 'currentColor' : '#fff'} stroke={day === i ? '#fff' : 'currentColor'} strokeWidth="1.7" />
      ))}
    </svg>
  );
}

export default function TrendDemo() {
  const [key, select] = useState<Axis['key']>('copywriting');
  const [day, setDay] = useState(last);
  const [previous, comparePrevious] = useState(false);
  const [playing, play] = useState(false);
  const [order, reorder] = useState('default');
  const root = useRef<HTMLDivElement>(null);
  const datesRef = useRef<HTMLDivElement>(null);
  const gradient = useId();
  const item = series.find((entry) => entry.key === key)!;
  const { scores, steps, peak } = item;
  const base = previous ? Math.max(0, day - 1) : 0;
  const delta = scores[day] - scores[base];
  const totalDelta = totals[day] - totals[base];
  const floor = Math.floor(Math.min(...scores, ...totals) / 10) * 10;
  const ceil = Math.ceil(Math.max(...scores, ...totals) / 10) * 10;
  const y = (n: number) => 81 - ((n - floor) * 62) / Math.max(1, ceil - floor);
  const line = (values: number[]) => values.map((n, i) => `${x(i)},${y(n)}`).join(' ');
  const ordered = [...series];
  if (order === 'lowest') ordered.sort((a, b) => a.scores[day] - b.scores[day]);
  if (order === 'change') ordered.sort((a, b) => a.scores[day] - a.scores[base] - (b.scores[day] - b.scores[base]));
  const rises = series.filter((a) => a.scores[day] > a.scores[base]).length;
  const dips = series.filter((a) => a.scores[day] < a.scores[base]).length;

  useEffect(() => {
    if (!playing) return;
    const motion = root.current?.closest('[data-motion]');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => {
      if (document.hidden || reduce.matches || motion?.getAttribute('data-motion') === 'off') play(false);
    };
    const stop = (event: KeyboardEvent) => {
      if (event.key === 'Escape') play(false);
    };
    const observer = new MutationObserver(pause);
    if (motion) observer.observe(motion, { attributes: true, attributeFilter: ['data-motion'] });
    document.addEventListener('visibilitychange', pause);
    document.addEventListener('keydown', stop);
    reduce.addEventListener('change', pause);
    const tick = window.setInterval(() => setDay((d) => Math.min(last, d + 1)), 1800);
    return () => {
      window.clearInterval(tick);
      observer.disconnect();
      document.removeEventListener('visibilitychange', pause);
      document.removeEventListener('keydown', stop);
      reduce.removeEventListener('change', pause);
    };
  }, [playing]);

  useEffect(() => {
    if (day === last) play(false);
  }, [day]);

  function chooseDay(i: number) {
    play(false);
    setDay(i);
  }
  function move(event: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const keys: Record<string, number> = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: last };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, keys[event.key]));
    chooseDay(next);
    datesRef.current?.querySelectorAll('button')[next]?.focus();
  }
  function replay() {
    if (!playing && day === last) setDay(0);
    play(!playing);
  }

  return (
    <div ref={root} className="sv-trend">
      <div className="sv-hero sv-split sv-trend-hero">
        <div className="sv-trend-summary">
          <div className="sv-kicker sv-trend-pulse">
            <svg viewBox="0 0 40 20" width="40" height="20" aria-hidden="true">
              <path d="M1 11H10L14 6L19 18L24 2L28 11H39" pathLength="1" fill="none" stroke="currentColor"
                strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {item.label} · {dates[day]} {day ? '진단' : '첫 진단'}
          </div>
          <div aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
            <div className="sv-stat sv-trend-stat" key={day + key}>
              {day > 0 && <><span>{scores[base]}</span><ScannerIcon name="arrow" size={29} /></>}
              <em>{scores[day]}점</em>
              {day > 0 && <b className="sv-trend-delta" data-sign={trend(delta)}>{signed(delta)}점</b>}
            </div>
            <div className="sv-trend-total">
              <span>종합점수</span>
              <strong>{day > 0 && `${totals[base]} → `}{totals[day]}점</strong>
              {day > 0 && <b>{signed(totalDelta)}점</b>}
            </div>
            <p className="sv-text sv-trend-story">{describe(item, day)}</p>
          </div>
          <div className="sv-tabs sv-trend-tabs" role="group" aria-label="비교 기준 선택">
            {[false, true].map((isPrevious) => (
              <button key={String(isPrevious)} type="button" aria-pressed={previous === isPrevious}
                onClick={() => { play(false); comparePrevious(isPrevious); }}>
                {isPrevious ? '직전 진단 대비' : '첫 진단 대비'}
              </button>
            ))}
          </div>
        </div>
        <div className="sv-trend-chart">
          <div className="sv-trend-head">
            <div className="sv-trend-legend">
              <span>{item.short}</span><span className="sv-trend-ref">종합</span>
            </div>
            <button type="button" className="sv-trend-replay" onClick={replay}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                <path d={playing ? 'M2 2h3v10H2zm7 0h3v10H9z' : 'M3 1L13 7L3 13Z'} />
              </svg>
              {playing ? '일시정지' : day === last ? '다시 보기' : '재생'}
            </button>
          </div>
          <div ref={datesRef} className="sv-trend-plot" role="group" aria-label="날짜를 선택해 진단 확인">
            <div className="sv-trend-cursor" style={{ left: x(day) + '%' }} aria-hidden="true" />
            <svg className="sv-trend-lines" key={key} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#59f7d4" stopOpacity=".23" />
                  <stop offset="1" stopColor="#59f7d4" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={`${x(0)},100 ${line(scores)} ${x(last)},100`} fill={`url(#${gradient})`} />
              <polyline points={line(totals)} stroke="#8db8ff" strokeWidth="2.5" strokeDasharray="5 5"
                fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              <polyline className="sv-trend-stroke" points={line(scores)} pathLength="1" stroke="#74f4dc"
                strokeWidth="3.2" fill="none" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
            {scores.map((n, i) => (
              <button type="button" key={dates[i]} className="sv-trend-day" aria-pressed={day === i}
                aria-label={`${dates[i]} ${item.label} ${n}점, 종합 ${totals[i]}점`}
                onClick={() => chooseDay(i)} onKeyDown={(event) => move(event, i)}>
                <span className="sv-trend-track" aria-hidden="true">
                  <span className="sv-trend-dot sv-trend-total-dot" style={{ top: y(totals[i]) + '%' }}
                    data-top={n < totals[i]}><b>{totals[i]}</b></span>
                  <span className="sv-trend-dot" style={{ top: y(n) + '%' }} data-top={n >= totals[i]}>
                    <b>{n}</b>
                  </span>
                </span>
                <span className="sv-trend-date">{dates[i]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="sv-paper sv-trend-board" aria-label="항목별 진단 변화">
        <div className="sv-trend-toolbar">
          <div className="sv-trend-title">
            <h3>항목별 변화</h3>
            <span>{dates[day]} · {day ? (previous ? '직전 대비' : '처음 대비') : '첫 진단'}</span>
          </div>
          <select aria-label="진단 항목 정렬" value={order} onChange={(e) => { play(false); reorder(e.target.value); }}>
            <option value="default">기본 순서</option>
            <option value="lowest">낮은 점수순</option>
            <option value="change">하락 우선</option>
          </select>
        </div>
        <div className="sv-trend-balance">
          <div aria-hidden="true" className="sv-trend-meter">
            <span style={{ width: (rises / series.length) * 100 + '%' }} />
            <span style={{ width: (dips / series.length) * 100 + '%' }} />
          </div>
          <div className="sv-trend-counts">
            {day === 0 ? '비교 기준일' : (
              <>
                <span>상승 {rises}</span>
                {rises + dips < series.length && <span>유지 {series.length - rises - dips}</span>}
                <span>하락 {dips}</span>
              </>
            )}
          </div>
        </div>
        <div className="sv-trend-grid" role="group" aria-label="항목을 선택해 그래프와 점검 방법 확인">
          {ordered.map((axis) => {
            const diff = axis.scores[day] - axis.scores[base];
            return (
              <button key={axis.key} type="button" aria-pressed={key === axis.key} data-sign={trend(diff)}
                onClick={() => { play(false); select(axis.key); }}>
                <span className="sv-trend-label">
                  {axis.label}
                  {key === axis.key && <ScannerIcon name="check" size={17} />}
                </span>
                <span className="sv-trend-value">
                  <b>{axis.scores[day]}점</b>
                  <span>{!day ? '첫 진단' : diff ? signed(diff) + '점' : '유지'}</span>
                </span>
                <Spark scores={axis.scores} day={day} />
              </button>
            );
          })}
        </div>
        <div className="sv-trend-detail" key={key}>
          <div className="sv-trend-action">
            <strong><ScannerIcon name="focus" size={18} />{item.short} 점검 포인트</strong>
            <p>{checks[key]}</p>
          </div>
          <button className="sv-trend-jump" type="button" onClick={() => {
            comparePrevious(true);
            chooseDay(peak);
            const point = datesRef.current?.querySelectorAll('button')[peak];
            point?.focus({ preventScroll: true });
            root.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
          }}>
            <span>가장 크게 바뀐 구간</span>
            <strong>{dates[peak - 1]} → {dates[peak]} · {change(steps[peak])}</strong>
            <ScannerIcon name="arrow" size={18} />
          </button>
        </div>
      </section>
    </div>
  );
}
