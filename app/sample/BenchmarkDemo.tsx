'use client';

import React, { useId, useRef, useState } from 'react';
import { presentBenchmark } from '@/lib/benchmarkPresentation';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import type { Reading } from '@/lib/lab';
import type { IndustryBenchmark, IndustryMetric as Metric } from '@/lib/reportSchema';
import { history } from '../lab/examples';
import {caseInfo,type CaseId} from '@/lib/resultCases';
import { caseBenchmark, caseBenchmarkGuides } from './cases/benchmarks';
import './benchmark-demo.css';

const references = ['average','topTen'] as const;
type Reference = typeof references[number];
type Props = { benchmark?: IndustryBenchmark | null; guides?: Reading['guides']; scores?: Reading['scores'] };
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

// Scores are supplied in points. Subtract only after validation, excluding incomplete
// measurements instead of assigning zero or using the example as a fallback.
const validScore = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
const rounded = (n: number) => Number(n.toFixed(2));
const gap = (metric: Metric, ref: Reference) => rounded(metric.ours - metric[ref]);
const signed = (value: number) => (value > 0 ? '+' : '') + rounded(value) + '점';
const rotation = (value: number) => 'rotate(' + (value * 2.52 - 126) + 'deg)';
const arc = 'M88.58 224.42 A113 113 0 1 1 271.42 224.42';
const ticks = Array.from({ length: 51 }, (_, i) => i * 2);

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
        <g key={key} className="bmd-pin" data-active={key === against}
          visibility={metric.average === metric.topTen && key !== against ? 'hidden' : undefined}
          style={{ transform: rotation(metric[key]) }}>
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
        <text key={metric.key} x="180" y="185" className="bmd-figure" data-compact={String(metric.ours).length > 3}>{metric.ours}</text>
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
  const demo = history.at(-1)!.bench!;
  return <Dashboard benchmark={demo} metrics={demo.metrics!} demo />;
}

export function CaseBenchmark({id}: {id: CaseId}) {
  const example = caseBenchmark(id);
  return <Dashboard key={id} benchmark={example} metrics={example.metrics!} guides={caseBenchmarkGuides(id)} caseName={caseInfo[id].name}/>;
}

function Missing({title, message, count}: {title: string; message: string; count?: number}) {
  return (
    <div className="sv-hero bmd-empty" role="status">
      <div className="sv-kicker">업종 벤치마크</div>
      <div className="sv-stat">{title}</div>
      {count !== undefined && (
        <div className="bmd-progress">
          <progress max={10} value={count} aria-label="비교 표본 확보 현황" />
          <b>{count} / 10곳</b>
        </div>
      )}
      <p className="sv-text">{message}</p>
    </div>
  );
}

// An unavailable reference sample should never become zero, a case study, or
// the last successful measurement from another visit. Keep only this site's scores.
function OwnScores({scores, guides}: Pick<Props, 'scores' | 'guides'>) {
  const [focus, select] = useState<string>();
  if (!scores) return null;
  const axes = diagnosisAxes.filter(a => validScore(scores[a.key]));
  if (!axes.length) return null;
  const axis = axes.find(a => a.key === focus)
    ?? axes.reduce((a,b) => scores[a.key] <= scores[b.key] ? a : b);
  const guide = guides?.[axis.key];
  return (
    <section className="sv-paper bmd-own" aria-label="이번 진단의 점수">
      <h3>내 사이트 점수 <span>100점 기준</span></h3>
      <p>업종 비교 없이 이번 진단만 표시합니다. 항목을 선택해 점검 방법을 확인하세요.</p>
      <div className="bmd-own-grid" role="group" aria-label="점검할 항목">
        {axes.map(a => (
          <button key={a.key} type="button" aria-pressed={a.key===axis.key}
            aria-label={a.label+' '+scores[a.key]+'점'} onClick={()=>select(a.key)}>
            <span>{a.label}</span><strong>{scores[a.key]}점</strong>
            <span className="bmd-own-track" aria-hidden="true"><i style={{width:scores[a.key]+'%'}}/></span>
          </button>
        ))}
      </div>
      <div className="bmd-own-guide" aria-live="polite" aria-atomic="true">
        <strong>{axis.label} · {scores[axis.key]}점</strong>
        <p>{guide?.edit || axis.action}</p>
        <p><b>{guide?.owner && guide.owner+' '}검수</b> · {guide?.check || axis.check+'?'}</p>
      </div>
    </section>
  );
}

// Share the validation with the expandable original table as well.
export function benchmarkMetrics(data: IndustryBenchmark, scores?: Reading['scores']) {
  const keys = new Set<string>();
  return (Array.isArray(data.metrics) ? data.metrics : []).filter(m => {
    if (typeof m?.key !== 'string' || !m.key.trim() || typeof m.label !== 'string' || !m.label.trim()) return false;
    if (keys.has(m.key) || ![m.ours, m.average, m.topTen].every(validScore)) return false;
    if (scores && !diagnosisAxes.some(a => a.key === m.key && scores[a.key] === m.ours)) return false;
    keys.add(m.key);
    return true;
  });
}

export function BenchmarkView({benchmark, guides, scores}: Props) {
  const data = presentBenchmark(benchmark);
  const missing = (title: string, message: string, count?: number) => (
    <>
      <Missing title={title} message={message} count={count}/>
      <OwnScores scores={scores} guides={guides}/>
    </>
  );
  if (!data) return missing('비교 자료가 없습니다', '이번 진단에는 업종 표본이 저장되지 않았어요. 비교 자료가 있는 진단에서 평균과의 차이를 볼 수 있습니다.');
  if (data.methodVersion !== 2) return missing('새 진단이 필요합니다', data.summary);
  if (!data.category || data.category === 'etc' || typeof data.categoryLabel !== 'string' || !data.categoryLabel.trim()) {
    return missing('업종을 확인할 수 없습니다', '주요 제품이나 서비스가 분명하게 드러나는 상세 페이지로 다시 진단해 보세요.');
  }
  if (Number.isInteger(data.sampleSize) && data.sampleSize >= 0 && data.sampleSize < 10) {
    return missing(data.categoryLabel + ' 표본 수집 중',
      '진단 당시 자사를 제외한 표본입니다. 같은 업종과 진단 방식의 표본이 10곳 이상 쌓이면 새 진단에서 비교할 수 있습니다.', data.sampleSize);
  }
  const metrics = benchmarkMetrics(data, scores);
  if (data.hasSufficientSample !== true || !Number.isInteger(data.sampleSize) || data.sampleSize < 10 || !metrics.length) {
    return missing('비교 수치를 확인할 수 없습니다', '이번 진단의 점수와 일치하고 표본 기준이 확인된 항목만 비교할 수 있습니다.');
  }
  // A new result must not inherit another site's simulated targets.
  const signature = JSON.stringify([data.category, data.categoryLabel, data.sampleSize,
    metrics.map(m => [m.key, m.ours, m.average, m.topTen])]);
  return <Dashboard key={signature} benchmark={data} metrics={metrics} guides={guides} />;
}

function Dashboard({benchmark, metrics, guides, demo = false,caseName}: {
  benchmark: IndustryBenchmark; metrics: Metric[]; guides?: Reading['guides']; demo?: boolean; caseName?:string;
}) {
  const criteria = demo ? { average:'업종 평균', topTen:'상위 10% 진입선' } : { average:'표본 평균', topTen:'표본 90백분위' };
  const gapScale = Math.ceil(Math.max(...metrics.flatMap(m => [Math.abs(gap(m, 'average')), Math.abs(gap(m, 'topTen'))])) / 5) * 5 || 5;
  const [against, setAgainst] = useState<Reference>('average');
  const [order, setOrder] = useState<Order>('improve');
  const ranked = [...metrics].sort((a, b) => gap(a, against) - gap(b, against));
  const rows = order === 'page' ? metrics : order === 'strength' ? [...ranked].reverse() : ranked;
  const [id, select] = useState(ranked[0].key);
  const [targets, setTargets] = useState<Record<string, number>>({});
  const slider = useRef<HTMLInputElement>(null);
  const groupId=useId();
  const viewId=groupId+'-guide';
  const board = useRef<HTMLDivElement>(null);
  const index = rows.findIndex(m => m.key === id);
  const metric = rows[index];
  const delta = gap(metric, against);
  const example = demo ? edits[id] : undefined;
  const axis = diagnosisAxes.find(a => a.key === id);
  const guide = guides?.[id];
  const hint = example?.[0] ?? (delta === 0 ? '비교 기준과 같은 점수입니다.'
    : criteria[against] + '보다 ' + Math.abs(delta) + '점 ' + (delta > 0 ? '높습니다.' : '낮습니다.'));
  const check = example?.[3] || guide?.check || (axis && axis.check + '?') || '같은 주소를 다시 진단해 이 항목의 점수 변화를 비교하세요.';
  const action = guide?.edit || axis?.action || '해당 영역의 진단 근거를 확인하고 변경한 부분을 기록하세요.';
  const planKey = id + '-' + against;
  const defaultGoal = metric[against] > metric.ours ? metric[against] : Math.max(metric.ours, metric.topTen);
  const goal = targets[planKey] ?? defaultGoal;
  const distance = rounded(goal - metric[against]);
  const alternate=against==='average'?'topTen':'average';
  const nearby=ranked.filter(m=>gap(m,against)<0).at(-1);
  const widest=ranked[0];
  const best=ranked.at(-1)!;
  // Give a short path from the largest gap to a realistic next target.
  const quick = [
    ...(gap(widest,against)<0 ? [{item:widest,note:'가장 큰 부족분'}] : []),
    ...(nearby && nearby.key!==widest.key ? [{item:nearby,note:'기준에 가장 가까운 보완점'}]:[]),
    ...(gap(best,against)>=0 ? [{item:best,note:gap(best,against)>0?'가장 앞선 영역':'기준 도달'}]:[])
  ];
  const focusRow=(next:number)=>{
    const i=(next+rows.length)%rows.length;
    select(rows[i].key);
    board.current?.querySelectorAll<HTMLButtonElement>('.bmd-row')[i]?.focus();
  };
  const missing = ranked.filter(m => gap(m, against) < 0).length;
  const updateGoal = (value: number) => setTargets(current => ({ ...current, [planKey]: value }));
  const cycle = (step: number) => select(rows[(index + step + rows.length) % rows.length].key);
  const perfect = metric.ours === 100;
  const step = [metric.ours, metric.average, metric.topTen].some(n => rounded(n * 10) % 1 !== 0) ? 0.01 : 0.1;
  return (
    <div className="bmd-shell" data-live={!demo && !caseName} data-reference={against}>
      <div className="sv-hero bmd-hero">
        <div className="bmd-head">
          <div className="sv-kicker bmd-source">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
              <rect x="1" y="8" width="3" height="7" rx="1" /><rect x="6.5" y="4" width="3" height="11" rx="1" />
              <rect x="12" y="1" width="3" height="14" rx="1" />
            </svg>
            {caseName && <span className="bmd-fiction">가상 사례</span>}
            {benchmark.categoryLabel} {benchmark.sampleSize}곳 · {criteria[against]} 대비
          </div>
          <div className="sv-stat bmd-title" aria-live="polite" aria-atomic="true">
            <span className="bmd-reader">{criteria[against]} 대비 </span>{metric.label} <em key={planKey}>{signed(delta)}</em>
          </div>
          <p className="sv-text bmd-hint">{caseName || guide?.edit ? action : hint}</p>
          <div className="sv-tabs bmd-choices" role="group" aria-label="벤치마크 비교 기준">
            {(['average', 'topTen'] as const).map(key => (
              <button type="button" key={key} aria-pressed={against === key} onClick={() => setAgainst(key)}
                aria-label={criteria[key] + ' ' + metric[key] + '점'} aria-describedby={groupId+'-'+key}>
                <span id={groupId+'-'+key} className="bmd-reader">현재 차이 {signed(gap(metric,key))}</span>
                <span className="bmd-ref-label"><i data-marker={key} aria-hidden="true" />{key === 'average' ? criteria.average : demo ? '상위 10%' : '90백분위'} <b>{metric[key]}점</b></span>
                <span key={id} className="bmd-ref-difference" data-gap={key}>{signed(gap(metric,key))}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="bmd-instrument">
          <Dial metric={metric} against={against} goal={goal} />
          <div className="bmd-nav" role="group" aria-label="영역 넘기기">
            <button type="button" aria-label="이전 영역" disabled={rows.length === 1} onClick={() => cycle(-1)}><Arrow back /></button>
            <span><b>{index + 1}</b> / {rows.length}</span>
            <button type="button" aria-label="다음 영역" disabled={rows.length === 1} onClick={() => cycle(1)}><Arrow /></button>
          </div>
        </div>
        <div className="bmd-simulator">
          <div className="bmd-goal">
            <span>목표 <strong>{goal}점</strong></span>
            <span className="bmd-status">{distance === 0 ? criteria[against] + (against === 'topTen' && !demo ? '와' : '과') + ' 같은 점수' :
              criteria[against] + '보다 ' + Math.abs(distance) + '점 ' + (distance < 0 ? '낮음' : '높음')}</span>
          </div>
          {perfect ? <div className="bmd-ceiling">100점 만점입니다. 다음 진단에서 유지되는지 확인하세요.</div> : <>
            <div className="bmd-control">
              <input ref={slider} type="range" min={metric.ours} max={100} step={demo ? 1 : step} value={goal}
                aria-label={metric.label + ' 목표 점수 조정'}
                aria-valuetext={goal === metric.ours ? goal + '점, 현재 점수 유지' : goal + '점, 현재보다 ' + rounded(goal - metric.ours) + '점 높은 목표'}
                style={{ '--bmd-progress': ((goal - metric.ours) / (100 - metric.ours)) * 100 + '%' } as React.CSSProperties}
                onChange={e => updateGoal(Number(e.target.value))} />
              <button type="button" onClick={() => updateGoal(defaultGoal)} className="bmd-reset"
                aria-label="추천 목표로 되돌리기" title="추천 목표로 되돌리기" disabled={goal === defaultGoal}>
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8a7 7 0 1 1 .7 6M3 3v5h5" />
                </svg>
              </button>
            </div>
            <div className="bmd-presets" role="group" aria-label="목표 점수 바로 설정">
              <button type="button" aria-pressed={goal===metric.ours} onClick={()=>updateGoal(metric.ours)}>현재 점수</button>
              {references.filter(key=>metric[key]>metric.ours && !(key==='topTen' && metric.topTen===metric.average)).map(key=>
                <button key={key} type="button" aria-pressed={metric[key]===goal} onClick={()=>updateGoal(metric[key])}>
                  {key==='average'?'평균':demo?'상위 10%':'90백분위'} {metric[key]}점
                </button>
              )}
              {Math.max(metric.topTen,metric.average)<=metric.ours && <button type="button" aria-pressed={goal===100} onClick={()=>updateGoal(100)}>만점 100점</button>}
            </div>
            <div className="bmd-caption"><b>{goal > metric.ours ? '현재 대비 ' + signed(goal - metric.ours) : '현재 점수 유지'}</b> · {demo ? '목표를 직접 조절해 보세요.' : '목표를 조절해도 진단 점수는 바뀌지 않습니다.'}</div>
          </>}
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
          {rows.length>1 && quick.length>0 && <div className="bmd-quick" role="group" aria-label="우선 살펴볼 격차">
            {quick.map(({item,note})=>(
              <button key={item.key} type="button" onClick={()=>select(item.key)} aria-pressed={item.key===id} data-ahead={gap(item,against)>=0}>
                <span>{note}</span>
                <b>{item.label}</b><em>{signed(gap(item,against))}</em>
              </button>
            ))}
          </div>}
          <div className="bmd-columns">
            <span>영역</span><span>우리</span>
            <span className="bmd-scale" aria-hidden="true"><span>−{gapScale}</span><span>0</span><span>+{gapScale}</span></span>
            {references.map(key=>
              <button key={key} type="button" aria-pressed={key===against} onClick={()=>setAgainst(key)}
                aria-label={criteria[key]+' 대비 차이 강조'}>{key==='average'?'평균':demo?'상위 10%':'90백분위'}</button>
            )}
          </div>
          <div role="group" aria-label={demo ? '영역을 선택해 수정 예시 보기' : '영역을 선택해 점검 방법 보기'} className="bmd-rows" ref={board}>
            {rows.map((m,pos) => {
              const diff = gap(m, against);
              return (
                <button type="button" className="bmd-row" key={m.key} aria-pressed={m.key === id}
                  data-ahead={diff >= 0} onClick={() => select(m.key)}
                  onKeyDown={e=>{
                    const next=e.key==='ArrowUp'?pos-1:e.key==='ArrowDown'?pos+1:e.key==='Home'?0:e.key==='End'?rows.length-1:null;
                    if(next===null || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();focusRow(next);
                  }}
                  aria-controls={viewId} aria-describedby={groupId+'-ref-'+pos}
                  aria-label={m.label + ' 우리 ' + m.ours + '점, ' + criteria[against] + ' ' + m[against] + '점, 차이 ' + signed(diff)}>
                  <span className="bmd-label">{m.label}</span><b>{m.ours}</b>
                  <span className="bmd-axis" aria-hidden="true">
                    {references.map(key=>(
                      <span key={key} data-level={key} data-active={key===against}>
                        <i data-ahead={gap(m,key)>=0} style={{width:Math.abs(gap(m,key))*50/gapScale+'%'}}/>
                      </span>
                    ))}
                  </span>
                  {references.map(key=>(
                    <span key={key} className="bmd-cell" data-gap={key} data-ahead={gap(m,key)>=0} data-active={key===against}>
                      {key===against?<strong>{signed(gap(m,key))}</strong>:signed(gap(m,key))}
                    </span>
                  ))}
                  <span className="bmd-reader" id={groupId+'-ref-'+pos}>{criteria[alternate]} {m[alternate]}점, 차이 {signed(gap(m,alternate))}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="bmd-case" id={viewId}>
          <div className="bmd-case-header">
            <span>{example ? '수정 예시' : '점검 방법'}</span>
            {!perfect && <button type="button" onClick={() => slider.current?.focus()}>목표 {goal}점 조정 ↑</button>}
          </div>
          <div className="bmd-story" data-ahead={delta >= 0} key={planKey} aria-live="polite">
            <h3>{metric.label} <span>{signed(delta)}</span></h3>
            <p>{hint}</p>
            <div className="bmd-ruler" role="group" aria-label={metric.label+' 절대 점수 비교'}>
              {(['ours', ...references] as const).map(key=>(
                <div key={key} data-line={key} data-active={key===against}>
                  <span>{key==='ours'?'우리':key==='average'?'평균':demo?'상위 10%':'90백분위'}</span>
                  <span className="bmd-line" aria-hidden="true"><i style={{width:metric[key]+'%'}}/></span>
                  <b>{metric[key]}점</b>
                </div>
              ))}
            </div>
            {example ? <>
              <div className="bmd-old"><span>수정 전</span>{example[1]}</div>
              <div className="bmd-new"><span>수정 후</span>{example[2]}</div>
            </> : <>
              <div className="bmd-old"><span>목표를 달성하면</span>
                {distance===0? criteria[against]+' 도달':distance>0?criteria[against]+'보다 '+distance+'점 높음': criteria[against]+'까지 '+Math.abs(distance)+'점 남음'}
              </div>
              <div className="bmd-new"><span>권장 작업{guide?.owner ? ' · ' + guide.owner : ''}</span>{action}</div>
            </>}
            <div className="bmd-check">
              <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="1.6" />
                <path d="m6 10 3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>{check}
            </div>
          </div>
        </div>
      </div>
      {caseName ? <p className="bmd-method">{caseName}의 점수와 비교 표본은 체험용 가상 데이터입니다. 90백분위는 표본을 낮은 점수부터 나열했을 때 90% 위치의 값입니다.</p> : !demo && <div className="bmd-method">
        {metrics.length !== benchmark.metrics?.length && <p>이번 진단의 점수와 비교 기준을 확인할 수 있는 {metrics.length}개 항목만 표시합니다.</p>}
        <p>{benchmark.windowDays ? '진단일 기준 최근 ' + benchmark.windowDays + '일 동안 ' : ''}같은 업종과 진단 방식으로 수집한 표본에서 자사를 제외했습니다. 90백분위는 표본 점수를 낮은 순으로 정렬했을 때 90% 위치의 값입니다. 동점이 있을 수 있으며 매출이나 업계 순위는 판단할 수 없습니다.</p>
      </div>}
    </div>
  );
}
