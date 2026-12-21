'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { groupReadings, signed, stamp, type Reading } from '@/lib/lab';
import { history as sampleHistory } from '../lab/examples';
import './trend-demo.css';

type Axis = (typeof diagnosisAxes)[number];
const sampleChecks: Record<Axis['key'], string> = {
  firstView: '첫 화면을 처음 보는 사람에게 사진과 제목만 보고 어떤 제품인지 설명해 달라고 해보세요.',
  cta: '구매 버튼 문구가 클릭 직후의 화면과 맞는지 확인하세요. 옵션 선택이 먼저라면 버튼에도 알려주세요.',
  copywriting: '두 버전의 상품 설명을 나란히 놓고, 첫 구매 할인 대상과 혜택이 모두 보이는지 확인하세요.',
  trust: '상품 가격 근처에서 배송 예정일과 반품 조건을 찾을 수 있는지 확인하세요.',
  conversionFlow: '구매 버튼부터 결제까지 직접 진행해 보고, 같은 정보를 두 번 입력하는 곳을 줄이세요.',
  adLanding: '광고에 나온 첫 구매 혜택이 상품명 옆에도 같은 조건으로 적혀 있는지 대조하세요.',
  mobileUx: '휴대폰에서 수량을 바꿔 보세요. 키보드가 열려도 총액과 구매 버튼을 볼 수 있나요?',
  seo: '검색 제목과 본문의 대표 제목을 대조해 상품명과 용량이 서로 일치하는지 확인하세요.',
};

const trend = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
const points = (n: number) => Number(n.toFixed(1));
const change = (n: number) => (n === 0 ? '유지' : Math.abs(n) + (n > 0 ? '점 상승' : '점 하락'));

function makeSeries(rows: Reading[]) {
  return diagnosisAxes.map((axis) => {
    const scores = rows.map((row) => points(row.scores[axis.key]));
    const steps = scores.map((score, i) => (i ? points(score - scores[i - 1]) : 0));
    // Prefer the most recent of equal peaks. There is no peak on a flat or single history.
    const peak = steps.reduce(
      (best, d, i) => (d !== 0 && Math.abs(d) >= Math.abs(steps[best]) ? i : best),
      0,
    );
    return { ...axis, scores, steps, peak };
  });
}
type Series = ReturnType<typeof makeSeries>;

function dateLabels(rows: Reading[]) {
  const times = rows.map((r) => stamp(r.at));
  return times.map((time, i) => {
    const date = time.slice(0, 5);
    const sameDate = [times[i - 1], times[i + 1]].some((t) => t?.startsWith(date));
    const sameMinute = time === times[i - 1] || time === times[i + 1];
    const clock = sameDate ? time.slice(6) : '';
    return {
      date,
      clock,
      text: (sameDate ? time : date) + (sameMinute ? ' (' + (i + 1) + '회차)' : ''),
      sameMinute,
    };
  });
}

function describe(
  series: Series,
  item: Series[number],
  day: number,
  base: number,
  dates: ReturnType<typeof dateLabels>,
  totals: number[],
) {
  if (totals.length === 1)
    return '비교 가능한 진단이 한 건이에요. 7일 안에 같은 주소와 방식의 기록이 더 쌓이면 변화를 볼 수 있어요.';
  if (day === 0) return '첫 진단에서 출발해요. 다음 시점을 누르면 어떤 항목이 달라졌는지 볼 수 있어요.';
  const first = item.scores[base];
  const reference = base === 0 ? '첫 진단' : base === day - 1 ? '직전 진단' : dates[base].text;
  const current = item.scores[day];
  const low = Math.min(...item.scores.slice(base, day + 1));
  if (current > low && current < first) {
    return `${dates[item.scores.indexOf(low, base)].text}에 ${low}점까지 떨어졌어요. 이후 ${points(current - low)}점을 회복했지만 ${reference}보다 ${points(first - current)}점 낮아요.`;
  }
  const delta = points(current - first);
  if (delta === 0) return `${reference} 대비 점수는 그대로예요. 같은 기간 다른 항목의 변화를 비교해 보세요.`;
  const changes = series.map((a) => points(a.scores[day] - a.scores[base]));
  const gap = points(current - totals[day]);
  if (
    changes.filter((n) => n === delta).length === 1 &&
    (delta > 0 ? delta === Math.max(...changes) : delta === Math.min(...changes))
  ) {
    return `${reference} 대비 ${change(delta)}. ${series.length}개 항목 중 ${delta > 0 ? '상승' : '하락'} 폭이 가장 커요.`;
  }
  return `${reference} 대비 ${change(delta)}. 종합점수와 ${gap ? Math.abs(gap) + '점 차이예요.' : '같아요.'}`;
}

function Spark({ scores, day }: { scores: number[]; day: number }) {
  const last = scores.length - 1;
  const x = (i: number) => (last ? 6 + (i * 124) / last : 68);
  const y = (n: number) => 38 - n * 0.32;
  const path = scores.map((n, i) => `${x(i)},${y(n)}`).join(' ');
  return (
    <svg className="sv-trend-spark" viewBox="0 0 136 44" aria-hidden="true">
      {last > 0 ? (
        <>
          <path d={`M6 ${y(scores[0])}H130`} stroke="currentColor" strokeOpacity=".3" strokeDasharray="3 4" />
          <polygon points={`6,44 ${path} 130,44`} fill="currentColor" opacity=".075" />
          <polyline
            points={path}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <rect x="6" y="18" rx="4" width="124" height="8" fill="currentColor" opacity=".13" />
          <rect x="6" y="18" rx="4" width={scores[0] * 1.24} height="8" fill="currentColor" />
        </>
      )}
      {last > 0 &&
        scores.map(
          (n, i) =>
            (scores.length <= 16 || day === i) && (
              <circle
                key={i}
                cx={x(i)}
                cy={y(n)}
                r={day === i ? 4.5 : 2.4}
                fill={day === i ? 'currentColor' : '#fff'}
                stroke={day === i ? '#fff' : 'currentColor'}
                strokeWidth="1.7"
              />
            ),
        )}
    </svg>
  );
}

export default function TrendDemo() {
  return <Timeline rows={sampleHistory} demo />;
}

export function TrendView({ group }: { group: Reading[] }) {
  // Archive data can contain older records. Never fill absent scores with a sample or a zero.
  const valid = group.filter(
    (row) =>
      Number.isFinite(row?.at) &&
      Number.isFinite(new Date(row.at + 9 * 3600000).getTime()) &&
      [row.total, ...diagnosisAxes.map((axis) => row.scores?.[axis.key])].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 100,
      ),
  );
  const rows = groupReadings(valid)[0];
  if (!rows?.length)
    return (
      <div className="sv-paper" role="status">
        비교할 진단 점수가 없습니다. 종합 진단을 마치면 최근 기록이 표시됩니다.
      </div>
    );
  return <Timeline rows={rows} key={rows[0].group + ':' + rows.map((r) => r.at).join(',')} />;
}

function Timeline({ rows, demo = false }: { rows: Reading[]; demo?: boolean }) {
  const dates = dateLabels(rows);
  const totals = rows.map((row) => points(row.total));
  const last = rows.length - 1;
  const x = (i: number) => ((i + 0.5) * 100) / rows.length;
  const series = makeSeries(rows);
  // Surface the largest drop, or the lowest current score when nothing has dropped.
  const [key, select] = useState<Axis['key']>(() => {
    const priority = (a: Series[number]) => Math.min(0, points(a.scores[last] - a.scores[0]));
    return [...series].sort((a, b) => priority(a) - priority(b) || a.scores[last] - b.scores[last])[0].key;
  });
  const [day, setDay] = useState(last);
  const [baseline, compare] = useState<'first' | 'previous' | number>('first');
  const [playing, play] = useState(false);
  const [order, reorder] = useState('default');
  const root = useRef<HTMLDivElement>(null);
  const datesRef = useRef<HTMLDivElement>(null);
  const gradient = useId();
  const item = series.find((entry) => entry.key === key)!;
  const { scores, steps, peak } = item;
  const base =
    baseline === 'previous'
      ? Math.max(0, day - 1)
      : typeof baseline === 'number' && baseline < day
        ? baseline
        : 0;
  const comparison = baseline === 'previous' ? '직전 대비' : base ? dates[base].text + ' 대비' : '처음 대비';
  const delta = points(scores[day] - scores[base]);
  const totalDelta = points(totals[day] - totals[base]);
  const guide = rows[day].guides?.[key];
  const floor = Math.floor(Math.min(...scores, ...totals) / 10) * 10;
  const ceil = Math.ceil(Math.max(...scores, ...totals) / 10) * 10;
  const y = (n: number) => (ceil === floor ? 50 : 81 - ((n - floor) * 62) / (ceil - floor));
  const line = (values: number[]) => values.map((n, i) => `${x(i)},${y(n)}`).join(' ');
  const ordered = [...series];
  if (order === 'lowest') ordered.sort((a, b) => a.scores[day] - b.scores[day]);
  if (order === 'change')
    ordered.sort((a, b) => a.scores[day] - a.scores[base] - (b.scores[day] - b.scores[base]));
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
  }, [playing, last]);

  useEffect(() => {
    if (day === last) play(false);
    const plot = datesRef.current;
    const viewport = plot?.parentElement;
    const active = plot?.querySelectorAll('button')[day];
    if (viewport && active && viewport.scrollWidth > viewport.clientWidth) {
      // Keep the selected reading visible without jumping the document.
      const left = active.offsetLeft,
        right = left + active.offsetWidth;
      if (left < viewport.scrollLeft || right > viewport.scrollLeft + viewport.clientWidth) {
        viewport.scrollLeft = left - (viewport.clientWidth - active.offsetWidth) / 2;
      }
    }
  }, [day, last]);

  function chooseDay(i: number) {
    play(false);
    if (typeof baseline === 'number' && i <= baseline + 1) {
      compare(i === baseline + 1 ? 'previous' : 'first');
    }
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
    if (!playing && day === last) {
      if (typeof baseline === 'number') compare('first');
      setDay(0);
    }
    play(!playing);
  }

  return (
    <div ref={root} className="sv-trend">
      <div className="sv-hero sv-split sv-trend-hero">
        <div className="sv-trend-summary">
          <div className="sv-kicker sv-trend-pulse">
            <svg viewBox="0 0 40 20" width="40" height="20" aria-hidden="true">
              <path
                d="M1 11H10L14 6L19 18L24 2L28 11H39"
                pathLength="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {item.label} · {dates[day].text} {day || !last ? '진단' : '첫 진단'}
          </div>
          <div aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
            <div className="sv-stat sv-trend-stat" key={day + key}>
              {day > 0 && (
                <>
                  <span>{scores[base]}</span>
                  <ScannerIcon name="arrow" size={29} />
                </>
              )}
              <em>{scores[day]}점</em>
              {day > 0 && (
                <b className="sv-trend-delta" data-sign={trend(delta)}>
                  {signed(delta)}점
                </b>
              )}
            </div>
            <div className="sv-trend-total">
              <span>종합점수</span>
              <strong>
                {day > 0 && `${totals[base]} → `}
                {totals[day]}점
              </strong>
              {day > 0 && <b data-sign={trend(totalDelta)}>{signed(totalDelta)}점</b>}
            </div>
            <p className="sv-text sv-trend-story">{describe(series, item, day, base, dates, totals)}</p>
          </div>
          {last > 0 && (
            <div className="sv-tabs sv-trend-tabs" role="group" aria-label="비교 기준 선택">
              {(['first', 'previous'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={baseline === mode}
                  onClick={() => {
                    play(false);
                    compare(mode);
                  }}
                >
                  {mode === 'previous' ? '직전 진단 대비' : '첫 진단 대비'}
                </button>
              ))}
              {day >= 3 && (
                <select
                  className="sv-trend-baseline"
                  aria-label="비교 기준 직접 선택"
                  value={typeof baseline === 'number' ? baseline : ''}
                  onChange={(e) => {
                    play(false);
                    compare(+e.target.value);
                  }}
                >
                  <option value="" disabled>
                    다른 기준일 선택
                  </option>
                  {dates.slice(1, day - 1).map((date, i) => (
                    <option key={rows[i + 1].at} value={i + 1}>
                      {date.text} 대비
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
        <div className="sv-trend-chart">
          <div className="sv-trend-head">
            <div className="sv-trend-legend">
              <span>{item.short}</span>
              <span className="sv-trend-ref">종합</span>
            </div>
            {last > 0 && (
              <button type="button" className="sv-trend-replay" onClick={replay}>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                  <path d={playing ? 'M2 2h3v10H2zm7 0h3v10H9z' : 'M3 1L13 7L3 13Z'} />
                </svg>
                {playing ? '일시정지' : day === last ? '다시 보기' : '재생'}
              </button>
            )}
          </div>
          <div className="sv-trend-scroll">
            <div
              ref={datesRef}
              className="sv-trend-plot"
              role="group"
              aria-label="시점별 진단 점수"
              style={{ minWidth: rows.length * (rows.length > 4 ? 84 : 50) }}
            >
              <div
                className="sv-trend-cursor"
                style={{ left: x(day) + '%', width: 84 / rows.length + '%' }}
                aria-hidden="true"
              />
              {last > 0 && (
                <svg
                  className="sv-trend-lines"
                  key={key}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                      <stop stopColor="#59f7d4" stopOpacity=".23" />
                      <stop offset="1" stopColor="#59f7d4" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon points={`${x(0)},100 ${line(scores)} ${x(last)},100`} fill={`url(#${gradient})`} />
                  <polyline
                    points={line(totals)}
                    stroke="#8db8ff"
                    strokeWidth="2.5"
                    strokeDasharray="5 5"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                  <polyline
                    className="sv-trend-stroke"
                    points={line(scores)}
                    pathLength="1"
                    stroke="#74f4dc"
                    strokeWidth="3.2"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {scores.map((n, i) => (
                <button
                  type="button"
                  key={rows[i].at}
                  className="sv-trend-day"
                  aria-pressed={day === i}
                  disabled={!last}
                  title={stamp(rows[i].at) + ' · ' + (i + 1) + '회차'}
                  aria-label={`${dates[i].text} ${item.label} ${n}점, 종합 ${totals[i]}점`}
                  onClick={() => chooseDay(i)}
                  onKeyDown={(event) => move(event, i)}
                >
                  <span className="sv-trend-track" aria-hidden="true">
                    <span
                      className="sv-trend-dot sv-trend-total-dot"
                      style={{ top: y(totals[i]) + '%' }}
                      data-top={n < totals[i]}
                    >
                      <b>{totals[i]}</b>
                    </span>
                    <span className="sv-trend-dot" style={{ top: y(n) + '%' }} data-top={n >= totals[i]}>
                      <b>{n}</b>
                    </span>
                  </span>
                  <span className="sv-trend-date">
                    {dates[i].date}
                    {dates[i].clock && <span>{dates[i].clock}</span>}
                    {dates[i].sameMinute && <span>{i + 1}회차</span>}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {rows.length > 4 && (
            <div className="sv-trend-navigation">
              <button type="button" disabled={!day} onClick={() => chooseDay(day - 1)}>
                ← 이전
              </button>
              <span>
                {day + 1} / {rows.length}회
              </span>
              <button type="button" disabled={day === last} onClick={() => chooseDay(day + 1)}>
                다음 →
              </button>
            </div>
          )}
        </div>
      </div>

      <section className="sv-paper sv-trend-board" aria-label="항목별 진단 변화">
        <div className="sv-trend-toolbar">
          <div className="sv-trend-title">
            <h3>{last ? '항목별 변화' : '항목별 점수'}</h3>
            <span>
              {dates[day].text} · {day ? comparison : last ? '첫 진단' : '이번 진단'}
            </span>
          </div>
          <select
            aria-label="진단 항목 정렬"
            value={order}
            onChange={(e) => {
              play(false);
              reorder(e.target.value);
            }}
          >
            <option value="default">기본 순서</option>
            <option value="lowest">낮은 점수순</option>
            {last > 0 && <option value="change">하락 우선</option>}
          </select>
        </div>
        {last > 0 && (
          <div className="sv-trend-balance">
            <div aria-hidden="true" className="sv-trend-meter">
              <span style={{ width: (rises / series.length) * 100 + '%' }} />
              <span style={{ width: (dips / series.length) * 100 + '%' }} />
            </div>
            <div className="sv-trend-counts">
              {day === 0 ? (
                '비교 기준일'
              ) : (
                <>
                  <span>상승 {rises}</span>
                  {rises + dips < series.length && <span>유지 {series.length - rises - dips}</span>}
                  <span>하락 {dips}</span>
                </>
              )}
            </div>
          </div>
        )}
        <div className="sv-trend-grid" role="group" aria-label="항목을 선택해 그래프와 점검 방법 확인">
          {ordered.map((axis) => {
            const diff = points(axis.scores[day] - axis.scores[base]);
            return (
              <button
                key={axis.key}
                type="button"
                aria-pressed={key === axis.key}
                data-sign={trend(diff)}
                onClick={() => {
                  play(false);
                  select(axis.key);
                }}
              >
                <span className="sv-trend-label">
                  {axis.label}
                  {key === axis.key && <ScannerIcon name="check" size={17} />}
                </span>
                <span className="sv-trend-value">
                  <b>{axis.scores[day]}점</b>
                  <span>{!day ? last ? '첫 진단' : '이번 진단' : diff ? signed(diff) + '점' : '유지'}</span>
                </span>
                <Spark scores={axis.scores} day={day} />
              </button>
            );
          })}
        </div>
        <div className="sv-trend-detail" key={key} data-jump={peak > 0}>
          <div className="sv-trend-action">
            <strong>
              <ScannerIcon name="focus" size={18} />
              {item.short} 점검 포인트
            </strong>
            <p>{demo ? sampleChecks[key] : guide?.edit || item.action}</p>
            {guide?.check && (
              <p>
                <b>{guide.owner && guide.owner + ' '}검수</b> · {guide.check}
              </p>
            )}
          </div>
          {peak > 0 && (
            <button
              className="sv-trend-jump"
              type="button"
              onClick={() => {
                chooseDay(peak);
                compare('previous');
                const point = datesRef.current?.querySelectorAll('button')[peak];
                point?.focus({ preventScroll: true });
                root.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
              }}
            >
              <span>가장 크게 바뀐 구간</span>
              <strong>
                {dates[peak - 1].text} → {dates[peak].text} · {change(steps[peak])}
              </strong>
              <ScannerIcon name="arrow" size={18} />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
