'use client';

import React, { useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { dimensions, rate, type Comparison, type SiteScore } from '@/lib/lab';
import { comparison } from '../lab/examples';
import './rival-demo.css';

type Signal = SiteScore['axes'][number]['facts'][number];
type Fact = { id: string; axis: number; label: string; values: Signal[] };

// Keep the denominator identical for all lanes, even with a partial or reordered result.
// An absent measurement is different from a completed check with found=false.
function align(sites: SiteScore[]) {
  const rows: Fact[] = [];
  for (const [axis, group] of (sites[0]?.axes ?? []).entries()) {
    for (const { label } of group.facts) {
      const values = sites.map((site) => site.axes[axis]?.facts.find((f) => f.label === label));
      if (values.every((f): f is Signal => typeof f?.found === 'boolean')) {
        rows.push({ id: axis + ':' + label, axis, label, values });
      }
    }
  }
  return rows;
}
const section = (i: number) => dimensions[i] || '영역 ' + (i + 1);
const sampleRoute = ['행동 버튼', '문의·예약 경로'];
const sampleFixes: Record<string, [string, string]> = {
  '행동 버튼': [
    '예약 가능한 날짜 보기',
    '첫 화면에 예약 버튼을 두고, 누르면 날짜 선택 화면이 열리는지 확인하세요.',
  ],
  '문의·예약 경로': [
    '날짜 선택 화면',
    '예약 버튼과 일정을 연결하세요. 날짜를 고르기 전에 예약 완료로 표시되지 않아야 해요.',
  ],
  '메타 설명': [
    '해온치과 초진 예약과 진료 시간 안내',
    '검색 설명에 첫 방문자가 찾는 예약 방법을 넣고 실제 진료 안내와 대조하세요.',
  ],
  '소제목 H2': [
    '처음 오시는 분의 예약 순서',
    '예약 절차를 소제목으로 묶으세요. 제목만 훑어도 첫 방문 안내를 찾을 수 있어야 해요.',
  ],
  '화면별 이미지': [
    '화면 폭에 맞는 접수처 사진',
    '접수처 사진에 화면별 크기를 지정하고 휴대폰에서 안내판이 잘리지 않는지 보세요.',
  ],
  '공유 설명': [
    '부산 서면 해온치과 위치와 예약 안내',
    '공유 설명에 지점과 예약 정보를 넣고 메신저 미리보기에서 확인하세요.',
  ],
};
const short: Record<string, string> = {
  '주제 제목 H1': '주제 H1',
  '소제목 H2': '소제목',
  '기기 너비 대응': '기기 너비',
  '확대 허용 설정': '확대 설정',
  '화면별 이미지': '이미지',
  '문의·예약 경로': '예약 경로',
  '문의·구매 경로': '문의·구매 경로',
  '이용·개인정보 안내': '이용 안내',
  '연락처 단서': '연락처',
  '개인정보 안내': '개인정보',
  '공유 이미지': '공유 사진',
};
const axisIcons = ['search', 'storage', 'scan', 'focus', 'lock', 'send'] as const;
const samplePath = [
  ['clinic', '주제 제목 H1', '치과 소개'],
  ['focus', '행동 버튼', '예약 버튼'],
  ['clock', '문의·예약 경로', '날짜 선택'],
] as const;
const rankOf = (counts: number[], value: number) => counts.filter((count) => count > value).length + 1;
const ordinal = (counts: number[], value: number) =>
  (counts.filter((count) => count === value).length > 1 ? '공동 ' : '') + rankOf(counts, value) + '위';

function Standings({
  total,
  peer,
  sites,
  original,
  facts,
}: {
  total: number;
  peer: number;
  sites: SiteScore[];
  original: number[];
  facts: Fact[];
}) {
  const [points, showPoints] = useState(false);
  const counts = [total, ...original.slice(1)];
  const score = (n: number) => (points ? rate(n, facts.length) : n);
  const unit = points ? '점' : '개';
  const target = peer || counts.indexOf(Math.max(...counts.slice(1)), 1);
  const gap = score(total) - score(counts[target]);
  const direction = points ? (gap > 0 ? ' 높음' : ' 낮음') : gap > 0 ? ' 많음' : ' 적음';
  return (
    <div className="rv-race">
      <div className="rv-between">
        <b>
          {total > original[0] ? '가정 · ' : ''}
          {points ? '100점 환산' : facts.length + '개 항목 비교'}
        </b>
        <div className="rv-switch" role="group" aria-label="순위표 표시 단위">
          {['확인 수', '점수'].map((label, i) => (
            <button type="button" key={label} aria-pressed={points === !!i} onClick={() => showPoints(!!i)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div
        className="rv-lanes"
        role="list"
        aria-label={sites.length + '개 사이트의 확인 항목 순위'}
        style={{ '--lane-count': sites.length, '--rv-signals': facts.length } as React.CSSProperties}
      >
        {sites.map(({ name }, i) => {
          const n = counts[i];
          const position = rankOf(counts, n) - 1 + counts.slice(0, i).filter((value) => value === n).length;
          return (
            <div
              className="rv-lane"
              role="listitem"
              data-site={i}
              data-muted={!!peer && i !== 0 && i !== peer}
              key={i}
              style={{ transform: 'translateY(' + position * 100 + '%)' }}
            >
              <span className="rv-medal" role="img" aria-label={ordinal(counts, n)}>
                {rankOf(counts, n)}
              </span>
              <b title={name}>{name}</b>
              <span className="rv-rail" aria-hidden="true">
                <span className="rv-fill" style={{ width: (100 * n) / facts.length + '%' }} />
                {!i && total > original[0] && (
                  <i className="rv-origin" style={{ left: (100 * original[0]) / facts.length + '%' }} />
                )}
              </span>
              <strong key={score(n)}>
                {score(n)}
                <span>{unit}</span>
              </strong>
            </div>
          );
        })}
      </div>
      <div className="rv-standing" aria-live="polite" aria-atomic="true">
        <span title={sites[0].name}>
          {sites[0].name} <b>{ordinal(counts, total)}</b>
        </span>
        <span title={sites[target].name}>
          {sites[target].name}
          {gap === 0 ? ' · 동률' : '보다 ' + Math.abs(gap) + unit + direction}
        </span>
      </div>
    </div>
  );
}

// Preview the outcome of the next batch against the selected competitor, without
// changing the measured ranking or implying anything about conversion.
function GapPreview({
  original,
  total,
  batch,
  sites,
  peer,
  maximum,
}: {
  original: number[];
  total: number;
  batch: Fact[];
  sites: SiteScore[];
  peer: number;
  maximum: number;
}) {
  const next = total + batch.length;
  const competitor = peer || original.indexOf(Math.max(...original.slice(1)), 1);
  const target = original[competitor];
  const gap = next - target;
  const lead = gap > 0 ? gap + '개 앞섬' : gap < 0 ? -gap + '개 뒤짐' : '동률';
  const baseline = original[0];
  const offset = (n: number) => (n / maximum) * 100 + '%';
  return (
    <div className="rv-forecast">
      <div className="rv-prediction">
        <span>
          {batch.length
            ? '다음 ' + batch.length + '개 보완 시'
            : total > baseline
              ? '모두 보완한 경우'
              : '자사 확인 수'}
        </span>
        <strong>
          {total}개
          {batch.length > 0 && (
            <>
              <ScannerIcon name="arrow" size={17} />
              <em key={next}>{next}개</em>
            </>
          )}
        </strong>
      </div>
      <div className="rv-forecast-chart" aria-hidden="true">
        <div className="rv-forecast-label">
          <span>원본 {baseline}개</span>
          {total > baseline && <span data-stage="present">가정 +{total - baseline}</span>}
          {!!batch.length && <span data-stage="next">다음 +{batch.length}</span>}
        </div>
        <div className="rv-forecast-track">
          <i style={{ width: offset(baseline) }} />
          <i style={{ width: offset(total - baseline) }} />
          <i style={{ width: offset(batch.length) }} />
          <b style={{ left: offset(target) }} />
        </div>
      </div>
      <div className="rv-forecast-peer">
        <span title={sites[competitor].name}>
          {sites[competitor].name} · {target}개
        </span>
        <strong>{lead}</strong>
      </div>
    </div>
  );
}

function SourceTable({
  sites,
  rows,
  peer,
  inspect,
}: {
  sites: SiteScore[];
  rows: Fact[];
  peer: number;
  inspect: (row: Fact) => void;
}) {
  return (
    <div className="rv-source">
      <p>보완 전 원문 기준입니다. 항목 이름을 누르면 해당 근거와 점검 방법으로 이동합니다.</p>
      <table>
        <caption className="sr-only">사이트별 원본 확인 내역</caption>
        <thead>
          <tr>
            <th scope="col">점검 항목</th>
            {sites.map(({ name }, i) => (
              <th data-active={i === peer} key={i} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                <button type="button" onClick={() => inspect(row)}>
                  <span>{section(row.axis)}</span>
                  {row.label}
                  <ScannerIcon name="arrow" size={14} />
                </button>
              </th>
              {row.values.map((v, i) => (
                <td key={i} data-active={i === peer} data-ok={v.found}>
                  <b aria-hidden="true">{sites[i].name}</b>
                  <span>{v.found ? v.value || '확인' : '미확인'}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RivalDemo() {
  return <RivalView data={comparison} demo />;
}

export function RivalView({ data, demo = false }: { data: Comparison; demo?: boolean }) {
  const sites = data.sites.map((site, i, all) => {
    const name = site.name.trim() || (i ? '경쟁사 ' + i : '우리 사이트');
    return {
      ...site,
      name: all.some((s, j) => j !== i && s.name.trim() === name)
        ? (i ? '경쟁사 ' + i : '우리') + ' · ' + name
        : name,
    };
  });
  const facts = align(sites);
  if (sites.length < 2 || !facts.length) {
    return (
      <p className="ml-tip" role="status">
        같은 기준으로 비교할 항목이 부족합니다. 두 사이트의 공개 페이지가 정상적으로 열리는지 확인하세요.
      </p>
    );
  }
  return (
    <RivalBoard key={JSON.stringify(data.sites)} sites={sites} facts={facts} demo={demo} tasks={data.tasks} />
  );
}

function RivalBoard({ sites, facts, demo, tasks }: Comparison & { facts: Fact[]; demo: boolean }) {
  const original = sites.map((_, i) => facts.filter((f) => f.values[i].found).length);
  const missing = facts.filter((f) => !f.values[0].found);
  const [peer, choosePeer] = useState(0);
  const [changes, setChanges] = useState<string[][]>([]);
  const [onlyGaps, filter] = useState(false);
  const [showTable, setTable] = useState(false);
  const [selected, select] = useState('');
  const inspector = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const added = changes.at(-1) ?? [];
  const total = original[0] + added.length;
  const gaps = missing.filter((f) => (peer ? f.values[peer].found : f.values.slice(1).every((v) => v.found)));
  const open = gaps.filter((f) => !added.includes(f.id));
  const pending = missing.filter((f) => !added.includes(f.id));
  const actionRoute = demo ? sampleRoute : ['행동 버튼', '문의·구매 경로'];
  const booking = open.filter((f) => actionRoute.includes(f.label));
  const batch = booking.length ? booking : open.length ? open : pending;
  const visible = onlyGaps && gaps.length ? gaps : facts;
  const item =
    visible.find((f) => f.id === selected) ??
    booking[0] ??
    open[0] ??
    (!onlyGaps ? pending[0] : undefined) ??
    visible[0];
  const index = visible.indexOf(item);
  const applied = added.includes(item.id);
  const task = tasks.find((t) => t.axis === item.axis && t.label === item.label);
  const correction = item.values[0].found
    ? undefined
    : demo
      ? sampleFixes[item.label]
      : [
          '보완 후 확인으로 가정',
          task?.edit || item.label + ' 항목의 표시 여부를 실제 페이지에서 확인하세요.',
        ];
  const simulated = demo ? '예시 적용' : '보완 가정';
  const status = (f: Fact) => (f.values[0].found ? '확인' : added.includes(f.id) ? simulated : '미확인');
  const focusPath: readonly (readonly [React.ComponentProps<typeof ScannerIcon>['name'], string, string])[] =
    demo
      ? samplePath
      : [
          ['scan', '주제 제목 H1', '페이지 주제'],
          ['focus', '행동 버튼', '행동 버튼'],
          ['link', '문의·구매 경로', '문의·구매 경로'],
        ];
  const path = focusPath.flatMap(([icon, label, title]) => {
    const fact = facts.find((f) => f.label === label);
    return fact ? [{ icon, title, fact }] : [];
  });
  const journey = path.length
    ? path
    : facts.slice(0, 3).map((fact) => ({ icon: axisIcons[fact.axis] ?? 'scan', title: fact.label, fact }));
  const source = sites[0].name;
  const lead =
    demo && booking.length === 2
      ? '예약 버튼과 연결 경로를 찾지 못했어요.'
      : open.length
        ? (booking[0] ?? open[0]).label + ' 항목부터 점검해 보세요.'
        : pending.length
          ? !peer && sites.length === 3
            ? '두 경쟁사가 모두 갖춘 추가 항목은 없습니다. 각 경쟁사를 선택해 따로 비교하세요.'
            : '상대만 갖춘 항목은 없습니다. 나머지 미확인 항목도 점검해 보세요.'
          : added.length
            ? '모든 미확인 항목을 보완한 경우입니다. 실제 반영 후 다시 진단해 주세요.'
            : '모든 비교 항목에서 단서를 확인했습니다. 실제 화면에서도 동작을 확인하세요.';
  function inspect(f: Fact, reveal = false) {
    select(f.id);
    setTable(false);
    if (reveal)
      requestAnimationFrame(() => {
        if (showTable) inspector.current?.focus({ preventScroll: true });
        inspector.current?.scrollIntoView({ block: 'nearest' });
      });
  }
  function changeScope(i: number) {
    choosePeer(i);
    filter(false);
    select('');
  }
  function reset() {
    setChanges([]);
    setTable(false);
    select('');
    filter(false);
  }
  function preview() {
    if (!batch.length) return reset();
    if (!open.length) filter(false);
    setChanges([...changes, [...added, ...batch.map((f) => f.id)]]);
    inspect(batch[0]);
  }
  function toggleItem() {
    select(item.id);
    const next = applied ? added.filter((id) => id !== item.id) : [...added, item.id];
    setChanges([...changes, next]);
  }
  function step(delta: number) {
    inspect(visible[(index + delta + visible.length) % visible.length]);
  }
  function navigate(event: React.KeyboardEvent<HTMLButtonElement>, fact: Fact) {
    const column = visible.indexOf(fact);
    const destinations: Record<string, number> = {
      ArrowRight: column + 1,
      ArrowLeft: column - 1,
      Home: 0,
      End: visible.length - 1,
    };
    if (!(event.key in destinations)) return;
    event.preventDefault();
    const next = (destinations[event.key] + visible.length) % visible.length;
    inspect(visible[next]);
    event.currentTarget.closest('.rv-grid')?.querySelectorAll('button')[next]?.focus();
  }
  return (
    <>
      <div className="sv-hero rv-hero" ref={stage} tabIndex={-1}>
        <div className="sv-split rv-stage">
          <div>
            {sites.length > 2 ? (
              <div className="rv-scope" role="group" aria-label={source + ' 비교 대상'}>
                {['두 곳 공통', ...sites.slice(1).map((s) => s.name)].map((label, i) => (
                  <button
                    type="button"
                    key={i}
                    title={label}
                    aria-pressed={peer === i}
                    onClick={() => changeScope(i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="sv-kicker rv-pair">{sites[1].name} 비교</p>
            )}
            <div className="sv-stat rv-stat" aria-live="polite">
              {!!added.length && <small className="rv-if">시뮬레이션 중</small>}
              {peer || sites.length === 2 ? '상대만 갖춘 항목' : '우리만 놓친 항목'}{' '}
              <em key={open.length}>{open.length}개</em>
            </div>
            <p className="rv-lead">{lead}</p>
            <div className="rv-journey" role="group" aria-label={source + ' 항목별 근거 보기'}>
              {journey.map(({ icon, title, fact }, i) => {
                const ready = status(fact) !== '미확인';
                return (
                  <React.Fragment key={fact.id}>
                    {i > 0 && (
                      <span
                        className="rv-wire"
                        data-linked={ready && status(journey[i - 1].fact) !== '미확인'}
                      />
                    )}
                    <button
                      type="button"
                      data-ready={ready}
                      aria-label={title + ' · ' + status(fact) + ' 근거 보기'}
                      onClick={() => {
                        filter(false);
                        inspect(fact, true);
                      }}
                    >
                      <span>
                        <ScannerIcon name={icon} size={18} />
                      </span>
                      {title}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="rv-tools">
              <button
                type="button"
                className="sv-primary rv-run"
                disabled={!missing.length}
                onClick={preview}
              >
                {batch.length
                  ? (booking.length
                      ? demo
                        ? '예약 동선'
                        : '행동 유도'
                      : open.length
                        ? '남은 차이'
                        : '나머지 항목') +
                    ' ' +
                    batch.length +
                    (demo ? '개 적용해 보기' : '개 보완해 보기')
                  : missing.length
                    ? '원본으로 돌아가기'
                    : '모든 항목 확인'}
                <ScannerIcon name={batch.length ? 'arrow' : 'reset'} size={17} />
              </button>
              <button
                type="button"
                className="rv-undo"
                disabled={!changes.length}
                onClick={() => setChanges(changes.slice(0, -1))}
              >
                <ScannerIcon name="reset" size={16} />
                되돌리기
              </button>
            </div>
          </div>
          <Standings total={total} peer={peer} sites={sites} original={original} facts={facts} />
        </div>
        <GapPreview {...{ total, peer, sites, original, batch }} maximum={facts.length} />
      </div>
      <section className="rv-panel" aria-label="항목별 확인 근거와 수정 시뮬레이션">
        <div className="rv-between rv-heading">
          <h3>어떤 항목에서 갈렸을까요?</h3>
          <button
            type="button"
            className="rv-table-toggle"
            aria-pressed={showTable}
            onClick={() => setTable(!showTable)}
          >
            <ScannerIcon name={showTable ? 'edit' : 'compare'} size={16} />
            {showTable ? '항목별 점검으로' : '원문 비교표 보기'}
          </button>
          <div className="rv-switch" role="group" aria-label="원본에서 살펴볼 항목">
            <button type="button" aria-pressed={!onlyGaps} onClick={() => filter(false)}>
              전체 {facts.length}
            </button>
            <button
              type="button"
              disabled={!gaps.length}
              aria-pressed={onlyGaps}
              onClick={() => {
                filter(true);
                select(gaps.includes(item) ? item.id : gaps[0].id);
              }}
            >
              원본에서 놓친 {gaps.length}개
            </button>
          </div>
        </div>
        {showTable ? (
          <SourceTable rows={visible} sites={sites} peer={peer} inspect={(f) => inspect(f, true)} />
        ) : (
          <div className="rv-workspace">
            <div className="rv-grid">
              <div className="rv-key">
                <b title={source}>{source}</b>
                {['확인', '미확인', simulated].map((s, i) => (
                  <span key={s}>
                    <i data-status={s}>{['✓', '−', '+'][i]}</i>
                    {s}
                  </span>
                ))}
              </div>
              <div className="rv-sites">
                {sites.map((site, i) => (
                  <span data-who={i} key={i} title={site.name}>
                    <i aria-hidden="true" />
                    {site.name}
                  </span>
                ))}
              </div>
              {sites[0].axes.map((_, a) => {
                const axis = section(a);
                const row = visible.filter((f) => f.axis === a);
                if (!row.length) return null;
                return (
                  <div className="rv-dimension" key={axis} role="group" aria-label={axis}>
                    <b>
                      <ScannerIcon name={axisIcons[a] ?? 'scan'} size={16} />
                      {axis}
                    </b>
                    {row.map((f) => (
                      <button
                        type="button"
                        key={f.id}
                        aria-pressed={f === item}
                        aria-label={
                          f.label +
                          ' · ' +
                          status(f) +
                          f.values
                            .slice(1)
                            .map((v, i) => ' · ' + sites[i + 1].name + ' ' + (v.found ? '확인' : '미확인'))
                            .join('')
                        }
                        onKeyDown={(event) => navigate(event, f)}
                        onClick={() => inspect(f, true)}
                        data-status={status(f)}
                      >
                        <span className="rv-chip">
                          <i key={status(f)} data-status={status(f)}>
                            {f.values[0].found ? '✓' : added.includes(f.id) ? '+' : '−'}
                          </i>
                          {short[f.label] ?? f.label}
                        </span>
                        <span className="rv-mini" aria-hidden="true">
                          {f.values.map((value, c) => (
                            <span
                              key={c}
                              data-who={c}
                              data-found={value.found}
                              data-simulated={c === 0 && added.includes(f.id)}
                              title={sites[c].name + ' · ' + (value.found ? value.value || '확인' : '미확인')}
                            />
                          ))}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })}
              <p className="rv-map-note">
                각 칸의 막대는 위의 사이트 순서와 같습니다. 점선은 미확인, 줄무늬는 {simulated}입니다.
              </p>
            </div>
            <div className="rv-detail" tabIndex={-1} ref={inspector}>
              <div className="rv-between">
                <div>
                  <div className="rv-axis">{section(item.axis)}</div>
                  <h4 aria-live="polite">{item.label}</h4>
                </div>
                <div className="rv-turn">
                  <button type="button" aria-label="이전 항목" onClick={() => step(-1)}>
                    <ScannerIcon name="arrow" size={16} />
                  </button>
                  <span>
                    {index + 1} / {visible.length}
                  </span>
                  <button type="button" aria-label="다음 항목" onClick={() => step(1)}>
                    <ScannerIcon name="arrow" size={16} />
                  </button>
                </div>
              </div>
              <div key={item.id} className="rv-evidence">
                {sites.map(({ name }, i) => {
                  const fact = item.values[i];
                  const value =
                    !i && applied && correction ? correction[0] : fact.found ? fact.value || '확인' : '';
                  return (
                    <div key={i} data-peer={peer === i && i > 0} data-added={!i && applied}>
                      <b title={name}>{name}</b>
                      <span data-empty={!value}>{value || '원본에서 미확인'}</span>
                    </div>
                  );
                })}
              </div>
              {correction ? (
                <>
                  <p className="rv-tip">
                    {task && <b>{task.owner} · </b>}
                    {correction[1]}
                  </p>
                  {task?.check && (
                    <p className="rv-check">
                      <b>검수</b> {task.check}
                    </p>
                  )}
                  <button type="button" className="rv-add" aria-pressed={applied} onClick={toggleItem}>
                    <ScannerIcon name={applied ? 'reset' : 'edit'} size={17} />
                    {applied ? '이 수정 되돌리기' : demo ? '예시에 적용하기' : '보완 시뮬레이션'}
                    <span>
                      {total} → {total + (applied ? -1 : 1)}개
                    </span>
                  </button>
                </>
              ) : (
                <p className="rv-keep">
                  <ScannerIcon name="check" size={18} />
                  원본에서 확인한 항목입니다. 표시 내용과 실제 동작도 점검하세요.
                </p>
              )}
            </div>
          </div>
        )}
        <div className="rv-foot">
          <span role="status">
            {added.length ? simulated + ' ' + added.length + '개' : '원본'} · {source} {total}개 확인 ·{' '}
            {ordinal([total, ...original.slice(1)], total)}
          </span>
          <button
            type="button"
            className="rv-return"
            onClick={() => {
              stage.current?.focus({ preventScroll: true });
              stage.current?.scrollIntoView({ block: 'start' });
            }}
          >
            순위표 보기 <ScannerIcon name="down" size={15} />
          </button>
          <button type="button" disabled={!added.length} onClick={reset}>
            수정 초기화
          </button>
        </div>
        <p className="rv-note">
          공개 HTML에서 공통으로 점검한 {facts.length}개 항목 기준입니다. 미확인 항목도 실제 화면에 보일 수
          있어요. 시뮬레이션은 실제 페이지와 원본 점수를 변경하지 않습니다.
        </p>
      </section>
    </>
  );
}
