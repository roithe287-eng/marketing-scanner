'use client';

import React, { useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { dimensions, rate } from '@/lib/lab';
import { comparison } from '../lab/examples';
import './rival-demo.css';

const { sites } = comparison;
const facts = sites[0].axes.flatMap((axis, a) =>
  axis.facts.map(({ label }, i) => ({
    label, axis: a, values: sites.map(site => site.axes[a].facts[i]),
  })),
);
type Fact = (typeof facts)[number];
const original = sites.map((_, i) => facts.filter(f => f.values[i].found).length);
const missing = facts.filter(f => !f.values[0].found);
const route = ['행동 버튼', '문의·예약 경로'];
const fixes: Record<string, [string, string]> = {
  '행동 버튼': ['예약 가능한 날짜 보기', '첫 화면에 예약 버튼을 두고, 누르면 날짜 선택 화면이 열리는지 확인하세요.'],
  '문의·예약 경로': ['날짜 선택 화면', '예약 버튼과 일정을 연결하세요. 날짜를 고르기 전에 예약 완료로 표시되지 않아야 해요.'],
  '메타 설명': ['해온치과 초진 예약과 진료 시간 안내', '검색 설명에 첫 방문자가 찾는 예약 방법을 넣고 실제 진료 안내와 대조하세요.'],
  '소제목 H2': ['처음 오시는 분의 예약 순서', '예약 절차를 소제목으로 묶으세요. 제목만 훑어도 첫 방문 안내를 찾을 수 있어야 해요.'],
  '화면별 이미지': ['화면 폭에 맞는 접수처 사진', '접수처 사진에 화면별 크기를 지정하고 휴대폰에서 안내판이 잘리지 않는지 보세요.'],
  '공유 설명': ['부산 서면 해온치과 위치와 예약 안내', '공유 설명에 지점과 예약 정보를 넣고 메신저 미리보기에서 확인하세요.'],
};
const short: Record<string, string> = {
  '주제 제목 H1': '주제 H1', '소제목 H2': '소제목', '기기 너비 대응': '기기 너비',
  '확대 허용 설정': '확대 설정', '화면별 이미지': '이미지', '문의·예약 경로': '예약 경로',
  '연락처 단서': '연락처', '개인정보 안내': '개인정보', '공유 이미지': '공유 사진',
};
const axisIcons = ['search', 'storage', 'scan', 'focus', 'lock', 'send'] as const;
const pathSteps = [
  ['clinic', '주제 제목 H1', '치과 소개'],
  ['focus', '행동 버튼', '예약 버튼'],
  ['clock', '문의·예약 경로', '날짜 선택'],
] as const;
const rankOf = (counts: number[], value: number) => counts.filter(count => count > value).length + 1;
const ordinal = (counts: number[], value: number) =>
  (counts.filter(count => count === value).length > 1 ? '공동 ' : '') + rankOf(counts, value) + '위';

function Standings({ total, peer }: { total: number; peer: number }) {
  const [points, showPoints] = useState(false);
  const counts = [total, ...original.slice(1)];
  const score = (n: number) => points ? rate(n, facts.length) : n;
  const unit = points ? '점' : '개';
  const target = peer || counts.indexOf(Math.max(...counts.slice(1)), 1);
  const gap = score(total) - score(counts[target]);
  const direction = points ? (gap > 0 ? ' 높음' : ' 낮음') : (gap > 0 ? ' 많음' : ' 적음');
  return (
    <div className="rv-race">
      <div className="rv-between">
        <b>{points ? '100점 환산' : facts.length + '개 항목 비교'}</b>
        <div className="rv-switch" role="group" aria-label="순위표 표시 단위">
          {['확인 수', '점수'].map((label, i) => (
            <button type="button" key={label} aria-pressed={points === !!i} onClick={() => showPoints(!!i)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="rv-lanes" role="list" aria-label="세 치과의 확인 항목 순위">
        {sites.map(({ name }, i) => {
          const n = counts[i];
          const position = rankOf(counts, n) - 1 + counts.slice(0, i).filter(value => value === n).length;
          return (
            <div className="rv-lane" role="listitem" data-site={i} data-muted={!!peer && i !== 0 && i !== peer}
              key={name} style={{ transform: 'translateY(' + position * 100 + '%)' }}>
              <span className="rv-medal" role="img" aria-label={ordinal(counts, n)}>{rankOf(counts, n)}</span>
              <b>{name}</b>
              <span className="rv-rail" aria-hidden="true">
                <span className="rv-fill" style={{ width: (100 * n / facts.length) + '%' }} />
                {!i && total > original[0] && <i className="rv-origin" style={{left: (100 * original[0] / facts.length) + '%'}} />}
              </span>
              <strong key={score(n)}>{score(n)}<span>{unit}</span></strong>
            </div>
          );
        })}
      </div>
      <div className="rv-standing" aria-live="polite" aria-atomic="true">
        <span>{sites[0].name} <b>{ordinal(counts, total)}</b></span>
        <span>{sites[target].name}{gap === 0 ? '와 동률' : '보다 ' + Math.abs(gap) + unit + direction}</span>
      </div>
    </div>
  );
}

export default function RivalDemo() {
  const [peer, choosePeer] = useState(0);
  const [changes, setChanges] = useState<string[][]>([]);
  const [onlyGaps, filter] = useState(false);
  const [selected, select] = useState(route[0]);
  const inspector = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const added = changes.at(-1) ?? [];
  const total = original[0] + added.length;
  const gaps = missing.filter(f => peer ? f.values[peer].found : f.values.slice(1).every(v => v.found));
  const open = gaps.filter(f => !added.includes(f.label));
  const pending = missing.filter(f => !added.includes(f.label));
  const booking = open.filter(f => route.includes(f.label));
  const batch = booking.length ? booking : open.length ? open : pending;
  const visible = onlyGaps ? gaps : facts;
  const item = visible.find(f => f.label === selected) ?? visible[0];
  const index = visible.indexOf(item);
  const applied = added.includes(item.label);
  const correction = fixes[item.label];
  const status = (f: Fact) => f.values[0].found ? '확인' : added.includes(f.label) ? '예시 적용' : '미확인';
  function inspect(f: Fact, reveal = false) {
    select(f.label);
    if (reveal) requestAnimationFrame(() => inspector.current?.scrollIntoView({ block: 'nearest' }));
  }
  function changeScope(i: number) {
    choosePeer(i);
    select(route[0]);
  }
  function preview() {
    if (!batch.length) {
      setChanges([]);
      select(route[0]);
      return;
    }
    if (!open.length) filter(false);
    setChanges([...changes, [...added, ...batch.map(f => f.label)]]);
    inspect(batch[0]);
  }
  function toggleItem() {
    const next = applied ? added.filter(label => label !== item.label) : [...added, item.label];
    setChanges([...changes, next]);
  }
  function step(delta: number) {
    inspect(visible[(index + delta + visible.length) % visible.length]);
  }
  function navigate(event: React.KeyboardEvent<HTMLButtonElement>, fact: Fact) {
    const column = visible.indexOf(fact);
    const destinations: Record<string, number> = {
      ArrowRight: column + 1, ArrowLeft: column - 1,
      Home: 0, End: visible.length - 1,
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
            <div className="rv-scope" role="group" aria-label="해온치과와 비교할 대상">
              {['두 곳 공통', ...sites.slice(1).map(s => s.name)].map((label, i) => (
                <button type="button" key={label} aria-pressed={peer === i} onClick={() => changeScope(i)}>{label}</button>
              ))}
            </div>
            <div className="sv-stat rv-stat" aria-live="polite">
              {peer ? '상대만 갖춘 항목' : '우리만 놓친 항목'} <em key={open.length}>{open.length}개</em>
            </div>
            <p className="rv-lead">
              {booking.length === 2 ? '예약 버튼과 연결 경로를 찾지 못했어요.'
                : booking.length ? (booking[0].label === route[0] ? '날짜를 고르려면 먼저 예약 버튼이 필요해요.' : '예약 버튼에서 날짜 선택 화면까지 연결해 보세요.')
                : '예시에서 예약 버튼과 날짜 선택 화면이 연결됐어요.'}
            </p>
            <div className="rv-journey" role="group" aria-label="해온치과 예약 동선의 항목별 근거 보기">
              {pathSteps.map(([icon, label, title], i) => {
                const fact = facts.find(f => f.label === label)!;
                const ready = status(fact) !== '미확인';
                return (
                  <React.Fragment key={label}>
                    {i > 0 && <span className="rv-wire" data-linked={ready && (i === 1 || added.includes(route[0]))} />}
                    <button type="button" data-ready={ready} aria-label={title + ' · ' + status(fact) + ' 근거 보기'}
                      onClick={() => { filter(false); inspect(fact, true); }}>
                      <span><ScannerIcon name={icon} size={18} /></span>
                      {title}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
            <div className="rv-tools">
              <button type="button" className="sv-primary rv-run" onClick={preview}>
                {batch.length ? (booking.length ? '예약 동선' : open.length ? '남은 차이' : '나머지 항목') + ' ' + batch.length + '개 적용해 보기' : '원본으로 돌아가기'}
                <ScannerIcon name={batch.length ? 'arrow' : 'reset'} size={17} />
              </button>
              <button type="button" className="rv-undo" disabled={!changes.length} onClick={() => setChanges(changes.slice(0, -1))}>
                <ScannerIcon name="reset" size={16} />되돌리기
              </button>
            </div>
          </div>
          <Standings total={total} peer={peer} />
        </div>
      </div>
      <section className="rv-panel" aria-label="항목별 확인 근거와 수정 시뮬레이션">
        <div className="rv-between rv-heading">
          <h3>어떤 항목에서 갈렸을까요?</h3>
          <div className="rv-switch" role="group" aria-label="원본에서 살펴볼 항목">
            <button type="button" aria-pressed={!onlyGaps} onClick={() => filter(false)}>전체 {facts.length}</button>
            <button type="button" aria-pressed={onlyGaps} onClick={() => { filter(true); select(gaps.includes(item) ? item.label : gaps[0].label); }}>
              원본에서 놓친 {gaps.length}개
            </button>
          </div>
        </div>
        <div className="rv-workspace">
          <div className="rv-grid">
            <div className="rv-key">
              <b>{sites[0].name}</b>
              {['확인', '미확인', '예시 적용'].map((s, i) => <span key={s}><i data-status={s}>{['✓', '−', '+'][i]}</i>{s}</span>)}
            </div>
            {dimensions.map((axis, a) => {
              const row = visible.filter(f => f.axis === a);
              if (!row.length) return null;
              return (
                <div className="rv-dimension" key={axis} role="group" aria-label={axis}>
                  <b><ScannerIcon name={axisIcons[a]} size={16} />{axis}</b>
                  {row.map(f => (
                    <button type="button" key={f.label} aria-pressed={f === item} aria-label={f.label + ' · ' + status(f)}
                      onKeyDown={event => navigate(event, f)}
                      onClick={() => inspect(f, true)} data-status={status(f)}>
                      <i key={status(f)} data-status={status(f)}>{f.values[0].found ? '✓' : added.includes(f.label) ? '+' : '−'}</i>
                      {short[f.label] ?? f.label}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="rv-detail" ref={inspector}>
            <div className="rv-between">
              <div>
                <div className="rv-axis">{dimensions[item.axis]}</div>
                <h4 aria-live="polite">{item.label}</h4>
              </div>
              <div className="rv-turn">
                <button type="button" aria-label="이전 항목" onClick={() => step(-1)}><ScannerIcon name="arrow" size={16} /></button>
                <span>{index + 1} / {visible.length}</span>
                <button type="button" aria-label="다음 항목" onClick={() => step(1)}><ScannerIcon name="arrow" size={16} /></button>
              </div>
            </div>
            <div key={item.label} className="rv-evidence">
              {sites.map(({ name }, i) => {
                const value = !i && applied ? correction[0] : item.values[i].value;
                return (
                  <div key={name} data-peer={peer === i && i > 0} data-added={!i && applied}>
                    <b>{name}</b>
                    <span data-empty={!value}>{value || '원본에서 미확인'}</span>
                  </div>
                );
              })}
            </div>
            {correction ? (
              <>
                <p className="rv-tip">{correction[1]}</p>
                <button type="button" className="rv-add" aria-pressed={applied} onClick={toggleItem}>
                  <ScannerIcon name={applied ? 'reset' : 'edit'} size={17} />
                  {applied ? '이 수정 되돌리기' : '예시에 적용하기'}
                  <span>{total} → {total + (applied ? -1 : 1)}개</span>
                </button>
              </>
            ) : (
              <p className="rv-keep"><ScannerIcon name="check" size={18} />원본에서 확인한 항목입니다. 현재 내용을 유지하세요.</p>
            )}
          </div>
        </div>
        <div className="rv-foot">
          <span role="status">예시 적용 {added.length}개 · 해온치과 {total}개 확인 · {ordinal([total, ...original.slice(1)], total)}</span>
          <button type="button" className="rv-return" onClick={() => {
            stage.current?.focus({preventScroll:true});
            stage.current?.scrollIntoView({block:'start'});
          }}>순위표 보기 <ScannerIcon name="down" size={15} /></button>
          <button type="button" disabled={!added.length} onClick={() => setChanges([])}>수정 초기화</button>
        </div>
        <p className="rv-note">공개 HTML에서 확인한 항목 수로 비교합니다. 미확인 항목도 실제 화면에 보일 수 있어요. 예시 적용은 아래 원본 결과에 반영되지 않습니다.</p>
      </section>
    </>
  );
}
