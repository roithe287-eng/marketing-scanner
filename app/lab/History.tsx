'use client';
import React, { useState, useEffect } from 'react';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { groupReadings, stamp, signed, type Reading } from '@/lib/lab';
import { postLab, message } from '@/lib/labClient';
import { RequestError } from '@/lib/client/request';
import { nextChecks } from '@/lib/nextChecks';
import { Empty, Locked, Track, Tasks } from './Parts';
import { Badge, Reminder, ShareCard, type Emblem } from './Share';
import { history } from './examples';
import { TrendView } from '../sample/TrendDemo';
import { BenchmarkView, benchmarkMetrics } from '../sample/BenchmarkDemo';
import ResultStage from './ResultStage';
import type { MarketingReport } from '@/lib/reportSchema';
import { reportHistory } from '@/lib/reportTools';
function FollowUp({ row, keys }: { row: Reading; keys: string[] }) {
  const items = keys.flatMap((key) => {
    const task = row.guides?.[key];
    const axis = diagnosisAxes.find((a) => a.key === key);
    return task && axis ? [{ ...task, title: axis.label + ' · ' + row.scores[axis.key] + '점' }] : [];
  });
  return items.length ? <Tasks items={items} /> : null;
}

function Health({ group, demo }: { group: Reading[]; demo: boolean }) {
  const [idx, set] = useState(0),
    [active, select] = useState(-1);
  const current = group[group.length - 1],
    base = group[idx],
    axis = diagnosisAxes[active];
  const y = (row: Reading) => (axis ? row.scores[axis.key] : row.total);
  const series = group.slice(idx);
  const change = y(current) - y(base);
  const actions = [...diagnosisAxes].sort((a, b) => current.scores[a.key] - current.scores[b.key]);
  const points = series.map((row, i) => [
    series.length === 1 ? 180 : 20 + (i * 320) / (series.length - 1),
    136 - y(row) * 1.05,
  ]);
  return (
    <>
      <section className="sf-night ml-viz ml-trend">
        <div>
          <div className="ml-kicker">
            {axis?.label || '종합점수'} · {group.length}회 진단
          </div>
          <h3>
            {group.length > 1 && <>{y(base)}점 → </>}
            <em>{y(current)}점</em>
          </h3>
          <p>
            {group.length === 1
              ? '첫 진단을 기록했습니다. 같은 주소를 다시 진단하면 추이가 표시됩니다.'
              : '기준일 대비 ' + signed(change) + '점 · ' + stamp(current.at) + ' 기준'}
          </p>
          {group.length > 1 && (
            <label>
              비교 기준
              <select value={idx} onChange={(e) => set(+e.target.value)}>
                {group.slice(0, -1).map((r, i) => (
                  <option key={r.at} value={i}>
                    {stamp(r.at)} · {y(r)}점
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div>
          <svg
            viewBox="0 0 360 154"
            role="img"
            aria-label={series.map((r) => stamp(r.at) + ' ' + y(r) + '점').join(', ')}
          >
            {[31, 83, 136].map((n) => (
              <path key={n} d={'M18 ' + n + 'H342'} stroke="#ffffff38" strokeDasharray="3 4" />
            ))}
            <polyline
              fill="none"
              stroke="#78f0db"
              points={points.map((p) => p.join(',')).join(' ')}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            {points.map(([x, y1], i) => (
              <g key={i}>
                <circle cx={x} cy={y1} r="4" fill="#78f0db" stroke="#173e75" strokeWidth="2" />
                {(series.length < 8 || !i || i === series.length - 1) && (
                  <text x={x} y={y1 - 13} textAnchor="middle" fontSize="14" fontWeight="700" fill="white">
                    {y(series[i])}
                  </text>
                )}
              </g>
            ))}
          </svg>
          <div className="ml-between">
            {series.length > 1 && <small>{stamp(base.at)}</small>}
            <small>{stamp(current.at)}</small>
          </div>
        </div>
      </section>
      <section className="sf-panel ml-card">
        <div className="ml-between">
          <h3>항목별 변화</h3>
          <button className="ml-chip" aria-pressed={active === -1} onClick={() => select(-1)}>
            종합점수 보기
          </button>
        </div>
        <div className="ml-scoregrid">
          {diagnosisAxes.map((a, i) => (
            <button className="ml-score" key={a.key} onClick={() => select(i)} aria-pressed={active === i}>
              <b>{a.label}</b>
              <span>
                {group.length > 1 ? base.scores[a.key] + ' → ' : ''}
                {current.scores[a.key]}
              </span>
              <strong>
                {group.length > 1 ? signed(current.scores[a.key] - base.scores[a.key]) + '점' : '첫 기록'}
              </strong>
              <Track value={current.scores[a.key]} />
            </button>
          ))}
        </div>
        <p className="ml-mute">
          항목을 선택해 추이를 확인하세요. 같은 URL과 최종 주소, 같은 진단 방식끼리만 연결합니다. 점수
          변화만으로 수정 효과를 확정할 수 없습니다.
        </p>
      </section>
      <ShareCard
        data={{
          title: '마케팅 건강검진',
          metric: current.total + '점',
          caption:
            group.length > 1
              ? '종합점수 · 기준일 대비 ' + signed(current.total - base.total) + '점'
              : '첫 진단 · 종합점수',
          lines: actions.slice(0, 4).map((a) => [a.label, current.scores[a.key]]),
          demo,
          note: '점수가 낮은 네 항목 · 최근 진단 기준',
        }}
      />
      <Reminder />
      {demo && (
        <details className="sf-panel ml-accessory">
          <summary>진단 배지 미리보기</summary>
          <div className="ml-badge">
            <span className="ml-badge-example">
              <b>마케팅스캐너</b>
              <span>진단 기록 · 가상 사례</span>
            </span>
            <div>
              <b>내 사이트의 최근 진단일을 공유하세요</b>
              <small>월 이용권의 건강검진에서 도메인과 날짜만 최대 7일 공개합니다.</small>
            </div>
          </div>
        </details>
      )}
      {demo ? (
        <Locked title="우선 점검 항목과 재검수 방법" />
      ) : (
        <>
          <FollowUp row={current} keys={axis ? [axis.key] : actions.slice(0, 3).map((a) => a.key)} />
          <a
            className="sf-btn"
            href="/#scanner-start"
            onClick={() => {
              try {
                if (current.rescan)
                  sessionStorage.setItem(
                    'ms:lab:rescan',
                    JSON.stringify({ url: current.rescan, until: Date.now() + 60000 }),
                  );
              } catch {}
            }}
          >
            {current.rescan ? '같은 주소로 다시 진단하기' : '메인에서 주소 입력하기'} · 진단 시작 시 1회 사용
          </a>
        </>
      )}
    </>
  );
}
function Bench({ row, demo }: { row: Reading; demo: boolean }) {
  const [top, setTop] = useState(false);
  const b = row.bench;
  if (!b || b.category === 'etc')
    return (
      <Empty
        title="비교할 업종을 확인하지 못했습니다"
        description="서비스나 상품이 분명한 상세 페이지를 진단해 주세요."
      />
    );
  if (!b.hasSufficientSample || b.sampleSize < 10 || !b.metrics?.length)
    return (
      <section className="sf-panel ml-card ml-sparse">
        <span className="ml-chip">{b.categoryLabel} · 표본 수집 중</span>
        <h3>{b.sampleSize} / 10곳</h3>
        <Track value={b.sampleSize * 10} />
        <p>
          {stamp(row.at)} 진단 당시 자사를 제외한 표본입니다. 10곳 이상 확보된 시점의 새 진단에서 비교할 수
          있습니다.
        </p>
      </section>
    );
  const metrics = b.metrics
    .map((m) => {
      const ref = top ? m.topTen : m.average;
      return { ...m, ref, gap: m.ours - ref };
    })
    .sort((a, b) => a.gap - b.gap);
  const best = metrics[metrics.length - 1],
    weak = metrics[0],
    label = top ? '상위 10% 기준' : '표본 평균';

  return (
    <>
      <div className="sf-night ml-bench">
        <div>
          <div className="ml-kicker">{b.categoryLabel} · 최근 90일</div>
          <h3>
            <em>{b.sampleSize.toLocaleString('ko-KR')}곳</em>과 비교
          </h3>
          <p>{stamp(row.at)} 진단 기준</p>
        </div>
        {[best, weak].map((m, i) => (
          <div key={i}>
            <small>{i ? '상대적으로 낮은 항목' : '상대적으로 높은 항목'}</small>
            <b>{m.label}</b>
            <strong>{signed(m.gap)}점</strong>
          </div>
        ))}
      </div>
      <section className="sf-panel ml-card">
        <div className="ml-between">
          <h3>우리 사이트와 {label}</h3>
          <div className="ml-switch">
            {['표본 평균', '상위 10%'].map((s, i) => (
              <button key={i} aria-pressed={top === !!i} onClick={() => setTop(!!i)}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="ml-legend">
          <span>우리 사이트</span>
          <span>{label}</span>
        </div>
        {metrics.map((m) => (
          <div key={m.key} className="ml-metric">
            <b>{m.label}</b>
            <div>
              <Track value={m.ours} />
              <Track value={m.ref} color={1} />
            </div>
            <span>
              {m.ours} / {m.ref}
            </span>
            <strong data-loss={m.gap < 0}>{signed(m.gap)}점</strong>
          </div>
        ))}
        <p className="ml-mute">
          자사를 제외한 사이트·플랫폼 계정별 최신 1건, 최대 2,000건 기준입니다. 상위 10%는 90백분위 경계
          점수입니다. 업종 자동 분류와 진단 표본에는 편향이 있을 수 있습니다.
        </p>
      </section>
      <ShareCard
        data={{
          title: '업종 벤치마크',
          metric: b.sampleSize + '곳',
          caption: label + '과 비교한 우리 사이트 점수',
          lines: metrics.slice(0, 4).map((m) => [m.label, m.ours]),
          demo,
          note: '상대 점수가 낮은 네 항목 · 최근 90일 표본 기준',
        }}
      />
      {demo ? (
        <Locked title="격차가 큰 항목의 실행안과 검수 기준" />
      ) : (
        <FollowUp row={row} keys={metrics.slice(0, 3).map((m) => m.key)} />
      )}
    </>
  );
}
// This panel is mounted only after ToolPanel grants access. While a saved
// history is absent, the current report is the only source of score values.
export function HistoryNotice({
  report,
  error,
  loading,
  retry,
}: {
  report?: MarketingReport;
  error?: Error;
  loading: boolean;
  retry: () => void;
}) {
  const at = Date.parse(report?.pageEvidence?.capturedAt || '');
  const transient =
    error instanceof RequestError && (error.status === 0 || error.status === 408 || error.status >= 500);
  const snapshot: Reading | undefined =
    report && Number.isFinite(at) && (!error || transient)
      ? {
          group: 'snapshot',
          label: '현재 보고서',
          at,
          total: report.overallScore,
          scores: report.diagnosis,
          guides: nextChecks(),
        }
      : undefined;
  return (
    <div className="ml-stack">
      {error ? (
        <div className="ml-tip" role="alert">
          {message(error)} {snapshot && '이력 조회가 지연되어 현재 보고서의 점수만 표시합니다. '}
          <button type="button" className="sf-btn" onClick={retry}>
            이력 다시 확인
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="ml-tip">
          보관된 진단을 확인하고 있습니다.{snapshot && ' 현재 보고서의 점수를 먼저 확인하세요.'}
        </p>
      ) : (
        <p className="ml-tip" role="status">
          {snapshot
            ? '일치하는 보관 이력이 없어 이 보고서의 AI 참고 점수만 표시합니다.'
            : '최근 7일 동안 같은 주소와 진단 방식으로 저장된 기록을 찾지 못했어요.'}{' '}
          <a href="/lab#health/run">보관된 진단에서 찾기 →</a>
        </p>
      )}
      {snapshot && (
        <ResultStage tool="health">
          <TrendView group={[snapshot]} />
        </ResultStage>
      )}
    </div>
  );
}

export default function History({
  demo,
  benchmark,
  report,
}: {
  demo: boolean;
  benchmark: boolean;
  report?: MarketingReport;
}) {
  const [badges, refresh] = useState<Emblem[] | null>(null);
  const [rows, set] = useState<Reading[] | null>(demo ? history : null),
    [error, fail] = useState<Error>(),
    [groupId, select] = useState(''),
    [rev, retry] = useState(0);
  useEffect(() => {
    if (demo) return;
    let live = true;
    fail(undefined);
    const t = setTimeout(
      () =>
        void postLab<{ rows: Reading[]; badges?: Emblem[]; guides: Reading['guides'] }>({
          action: 'history',
          tool: benchmark ? 'bench' : 'health',
        })
          .then(async (data) => {
            const scoped = report ? await reportHistory(data.rows, report) : data.rows;
            if (!live) return;
            const guides = data.guides ?? nextChecks();
            refresh(data.badges ?? null);
            set(scoped.map((row) => ({ ...row, guides })));
          })
          .catch((e) => {
            if (live) fail(e instanceof Error ? e : new Error(message(e)));
          }),
      0,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [rev, demo, benchmark]);
  if (error || !rows || (report && !rows.length))
    return (
      <HistoryNotice
        report={benchmark ? undefined : report}
        loading={!rows}
        error={error}
        retry={() => retry((r) => r + 1)}
      />
    );
  if (!rows.length)
    return (
      <div className="ml-stack">
        <Empty
          title="최근 7일간 비교할 진단이 없습니다"
          description="종합 진단 뒤 점수 요약이 쌓입니다. 로그인 없이 허용된 네트워크에서는 직접 공유한 보고서만 확인합니다."
        />
        {!benchmark && (
          <>
            <Reminder />
            {badges?.length ? <Badge at={0} group="" host="" issued={badges} refresh={refresh} /> : null}
          </>
        )}
      </div>
    );
  const groups = report ? [rows] : groupReadings(rows),
    group = groups.find((g) => g[0].group === groupId) || groups[0];
  const current = group[group.length - 1];
  const source = current.bench;
  const completeBenchmark =
    benchmark &&
    source?.methodVersion === 2 &&
    source.hasSufficientSample === true &&
    Number.isInteger(source.sampleSize) &&
    source.sampleSize >= 10 &&
    !!source.category &&
    source.category !== 'etc' &&
    typeof source.categoryLabel === 'string' &&
    !!source.categoryLabel.trim() &&
    source.metrics?.length === diagnosisAxes.length &&
    benchmarkMetrics(source, current.scores).length === diagnosisAxes.length;
  return (
    <div className="ml-stack">
      <div className="ml-history">
        {groups.length === 1 ? (
          <b>{current.label}</b>
        ) : (
          <label>
            진단한 사이트
            <select value={current.group} onChange={(e) => select(e.target.value)}>
              {groups.map((g) => (
                <option key={g[0].group} value={g[0].group}>
                  {g[0].label} · {stamp(g[g.length - 1].at)} · {g.length}회
                </option>
              ))}
            </select>
          </label>
        )}
        <small>{demo ? '가상 사례 · ' : ''}최근 7일 · 한국 시간</small>
      </div>
      {benchmark && (
        <a className="ml-public" href="/lab/industry">
          업종별 공개 리포트 보기 →
        </a>
      )}
      {!demo && (
        <small>
          진단 시점의 AI 참고 점수입니다. 실제 유입이나 전환율을 측정한 값은 아닙니다.
          {!benchmark && group.length > 1 && ' 수집된 원문이나 AI 판단이 달라져도 점수가 바뀝니다. 비교 전에 두 진단 모두 정상 페이지를 읽었는지 확인하세요.'}
        </small>
      )}
      {benchmark ? (
        demo ? (
          <Bench key={current.group} row={current} demo />
        ) : (
          <ResultStage
            tool="bench"
            key={current.group}
            original={completeBenchmark ? <Bench row={current} demo={false} /> : undefined}
          >
            <BenchmarkView benchmark={current.bench} guides={current.guides} scores={current.scores} />
          </ResultStage>
        )
      ) : (
        <>
          {demo ? (
            <Health key={current.group} group={group} demo />
          ) : (
            <ResultStage tool="health" key={current.group} original={<Health group={group} demo={false} />}>
              <TrendView group={group} />
            </ResultStage>
          )}
          {!demo && badges && (
            <Badge
              key={'badge-' + current.group}
              group={current.group}
              at={current.at}
              host={current.label.split('/')[0].split(' · ')[0]}
              issued={
                report
                  ? badges.filter(
                      (b) =>
                        b.host === current.label.split('/')[0].split(' · ')[0] &&
                        group.some((r) => r.at === b.at),
                    )
                  : badges
              }
              refresh={refresh}
            />
          )}
        </>
      )}
    </div>
  );
}
