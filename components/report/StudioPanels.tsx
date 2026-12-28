'use client';
import ReadingText from './ReadingText';
import React, { useRef, useEffect, useState } from 'react';
import { shareText, type ScannerBrief } from '@/lib/briefText';
import {
  acceptance,
  blank,
  direction,
  gates,
  phases,
  roles,
  scenario,
  scenarioFields,
  states,
  ticket,
  type EventRow,
  type Pin,
  type Scenario,
} from '@/lib/studio';
import type { MarketingReport } from '@/lib/reportSchema';
import { taskSource, type TaskQuote } from '@/lib/taskSource';
import { requestJson } from '@/lib/client/request';
import ScannerIcon from './ScannerIcon';
import type { BriefDrafts } from './BriefEditor';
import { retentionTime } from '@/lib/reportRetention';

function Choices({
  labels,
  value,
  set,
  name,
}: {
  labels: readonly string[];
  value: number;
  set: (i: number) => void;
  name: string;
}) {
  return (
    <div className="studio-choices" role="group" aria-label={name}>
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          className="studio-choice"
          aria-pressed={value === i}
          onClick={() => set(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Landing({
  report,
  drafts,
  update,
  open,
  src,
}: {
  report: MarketingReport;
  drafts: BriefDrafts;
  update: (key: string, action?: string) => void;
  open: (id: string) => void;
  src: string;
}) {
  const { heroHeadline, subHeadline, ctaText } = report.exampleCopy;
  const model = direction(report);
  const [mode, setMode] = useState(0),
    [layout, setLayout] = useState(0);
  const variant = layout === 0 ? model.layout : layout === 1 ? 'intro' : layout === 2 ? 'action' : 'guide';
  const [sub, setSub] = useState<string>();
  const title = drafts['edit-hero']?.action ?? heroHeadline,
    button = drafts['edit-cta']?.action ?? ctaText;
  const original = taskSource(report);
  const sections = model.sections.length
    ? model.sections.map((s) => ({ title: shareText(s.title), detail: shareText(s.detail) }))
    : [...new Set(report.pageEvidence?.h2 ?? [])]
        .filter((v) => v.trim() && v.length < 45)
        .slice(0, 3)
        .map((title) => ({ title: shareText(title), detail: '' }));
  const action = (
    <span className="studio-mock-action">
      {button || '버튼 문구 입력'} <ScannerIcon name="arrow" size={18} />
    </span>
  );
  const blocks = sections.length > 0 && (
    <div className="studio-blocks">
      {sections.map(({ title, detail }, i) => (
        <div key={i}>
          <span>0{i + 1}</span>
          <strong>{title}</strong>
          {detail && <p><ReadingText>{detail}</ReadingText></p>}
        </div>
      ))}
    </div>
  );
  return (
    <>
      <div className="studio-tools">
        <Choices labels={['기본 폭', '모바일', '원본과 비교']} value={mode} set={setMode} name="시안 보기" />
        <Choices
          labels={[model.generated ? 'AI 추천' : '기본 배치', '소개 우선', '행동 우선', '조건 우선']}
          value={layout}
          set={setLayout}
          name="시안 배치"
        />
      </div>
      <div className="studio-drafts" data-mode={mode}>
        {mode === 2 && (
          <div className="studio-before">
            {src ? (
              <>
                <b>선택한 화면</b>
                <img src={src} alt="직접 선택한 원본 화면" />
              </>
            ) : (
              <>
                <b>수집 문구 · HTML 기준</b>
                <strong>{original?.heading || '대표 제목 미확인'}</strong>
                {!original?.heading && original?.title && <p>문서 제목 · {original.title}</p>}
                {original?.description && <p>{original.description}</p>}
                {original?.item && <p>수집 상품 · {original.item}</p>}
                <span>{original?.button || '버튼 문구 미확인'}</span>
              </>
            )}
          </div>
        )}
        <div className="studio-mock" data-accent={model.accent} data-layout={variant}>
          <div className="studio-brand">
            <b>{original?.name || '랜딩페이지'}</b>
            <span>시안</span>
          </div>
          <div className="studio-hero">
            <strong>{title || '대표 제목 입력'}</strong>
            {variant === 'action' && action}
            <p>{sub ?? subHeadline}</p>
            {variant === 'intro' && action}
          </div>
          {blocks}
          {variant === 'guide' && <div className="studio-action-bottom">{action}</div>}
        </div>
      </div>
      <p className="msb-hint">
        {model.generated
          ? 'AI가 추천한 구성과 문구를 적용했습니다.'
          : '기존 진단의 개선 문구를 화면에 배치했습니다.'}{' '}
        버튼은 시안용입니다. 게시 전 조건과 표현을 확인하세요.
      </p>
      <details className="studio-fold">
        <summary>시안 문구 편집</summary>
        <div className="studio-fields">
          <label>
            대표 제목
            <textarea
              maxLength={220}
              rows={2}
              value={title}
              onChange={(e) => update('edit-hero', e.target.value)}
            />
          </label>
          <label>
            보조 설명
            <textarea
              maxLength={350}
              rows={2}
              value={sub ?? subHeadline}
              onChange={(e) => setSub(e.target.value)}
            />
          </label>
          <label>
            버튼 문구
            <textarea
              maxLength={100}
              rows={2}
              value={button}
              onChange={(e) => update('edit-cta', e.target.value)}
            />
          </label>
        </div>
        <p>제목과 버튼 편집은 이 화면의 지시서에 반영됩니다. 재진단 때는 보관한 원래 제안과 비교합니다.</p>
        <button
          type="button"
          className="msb-btn"
          onClick={() => {
            update('edit-hero');
            update('edit-cta');
            setSub(undefined);
          }}
        >
          원래 문구로
        </button>
      </details>
      <div className="msb-buttons">
        {!!heroHeadline.trim() && (
          <button type="button" className="msb-btn" disabled={!title.trim()} onClick={() => open('edit-hero')}>
            대표 제목 작업 지시서
          </button>
        )}
        {!!ctaText.trim() && (
          <button type="button" className="msb-btn" disabled={!button.trim()} onClick={() => open('edit-cta')}>
            버튼 작업 지시서
          </button>
        )}
      </div>
    </>
  );
}
const number = (n: number, places = 2) => n.toLocaleString('ko-KR', { maximumFractionDigits: places });
const count = (n: number) =>
  n !== 0 && Math.abs(n) < 0.0001 ? (n < 0 ? '−' : '') + '0.0001건 미만' : number(n, 4) + '건';
const won = (n: number | null) =>
  n === null
    ? '산출 불가'
    : n > Number.MAX_SAFE_INTEGER
      ? '표시 범위 초과'
      : n > 0 && n < 1
        ? '1원 미만'
        : number(n, 0) + '원';
const sign = (n: number) => (n > 0 ? '+' : '');
export function Impact() {
  const [values, set] = useState(blank);
  const { errors, data } = scenario(values);
  return (
    <div className="studio-impact">
      <strong>유입과 광고비가 같을 때 전환이 얼마나 달라질까요?</strong>
      <p>같은 기간, 같은 전환 기준으로 입력하세요. 유입은 방문 수, 전환율은 전환한 방문의 비율입니다.</p>
      <div className="studio-inputs">
        {(Object.keys(scenarioFields) as (keyof Scenario)[]).map((k) => (
          <label key={k}>
            {scenarioFields[k]}
            <input
              inputMode={k === 'rate' || k === 'goal' ? 'decimal' : 'numeric'}
              onBlur={(e) => {
                if (k === 'rate' || k === 'goal') return;
                const raw = e.currentTarget.value.trim();
                if (/^\d{1,13}$/.test(raw) && Number(raw) <= 1e12)
                  set((prev) => ({ ...prev, [k]: Number(raw).toLocaleString('ko-KR') }));
              }}
              autoComplete="off"
              maxLength={22}
              placeholder={k === 'spend' ? '원' : k === 'visits' ? '방문 수' : '%'}
              aria-invalid={!!errors[k]}
              value={values[k]}
              onChange={(e) => {
                const v = e.target.value;
                set((prev) => ({ ...prev, [k]: v }));
              }}
            />
            {errors[k] && <span role="alert">{errors[k]}</span>}
          </label>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {data ? (
          <>
            <div className="studio-metrics">
              {(
                [
                  ['현재 기준', data.base, data.baseCpa],
                  ['목표 가정', data.target, data.targetCpa],
                ] as const
              ).map(([label, n, cpa]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{count(n)}</strong>
                  <div className="studio-meter" aria-hidden>
                    <div style={{ width: (100 * n) / Math.max(data.base, data.target, 0.000001) + '%' }} />
                  </div>
                  <p>전환당 비용 · {won(cpa)}</p>
                </div>
              ))}
              <div>
                <span>전환 수 차이</span>
                <strong>{sign(data.extra) + count(data.extra)}</strong>
                <p>전환율 {sign(data.delta) + number(data.delta, 4)}%p</p>
                <p>방문당 비용 {won(data.cost)}</p>
              </div>
            </div>
            <p>
              {data.base === 0 || data.target === 0 ? '전환이 0건인 경우 전환당 비용을 계산할 수 없습니다. ' : ''}
              목표 전환율을 달성했을 때의 계산값입니다. 실제 개선 효과는 같은 조건에서 전후 실적을 비교하세요.
            </p>
          </>
        ) : (
          <p>네 값을 입력하면 전환 수와 전환당 비용을 비교합니다.</p>
        )}
      </div>
      <details className="studio-fold">
        <summary>계산 기준과 입력값 관리</summary>
        <p>
          전환 수는 방문 수 × 전환율 ÷ 100입니다. 전환당 비용은 광고비를 반올림 전 전환 수로 나눕니다. 소수점
          건수는 비율로 계산한 기대값입니다. 광고 계정과 연동하지 않으며 입력값은 공유하거나 저장하지 않습니다.
        </p>
      </details>
      <button className="msb-btn" type="button" onClick={() => set(blank)}>
        입력 초기화
      </button>
    </div>
  );
}

export function Handoff({ item, pin, reference, review }: { item: ScannerBrief; pin?: Pin; reference?: TaskQuote; review: (gate: number) => void }) {
  const [role, setRole] = useState(() => Math.max(0,roles.findIndex(r => r===item.role))),
    [phase, setPhase] = useState(0);
  const { title, rows, full, group } = ticket(item, role, phase, pin, reference);
  const [offer, set] = useState<{ text: string; manual: boolean }>();
  const request = useRef(0);
  useEffect(() => {
    request.current++;
    set(undefined);
  }, [full]);
  async function copy(all: boolean) {
    const text = all ? roles.map((_, i) => ticket(item, i, phase, pin, reference).full).join('\n\n──────────\n\n') : full;
    const seq = ++request.current;
    try {
      await navigator.clipboard.writeText(text);
      if (seq === request.current) set({ text, manual: false });
    } catch {
      if (seq === request.current) set({ text, manual: true });
    }
  }
  return (
    <div className="studio-handoff">
      <div className="studio-tools">
        <Choices
          name="지시서 담당자"
          labels={roles}
          value={role}
          set={(i) => {
            request.current++;
            setRole(i);
            set(undefined);
          }}
        />
        <Choices
          name="작업 단계"
          labels={phases}
          value={phase}
          set={(i) => {
            request.current++;
            setPhase(i);
            set(undefined);
          }}
        />
      </div>
      <div className="studio-task">
        <strong>{title}</strong>
        <span>
          {phases[phase]}
          {item.verify ? ' · 먼저 사실 확인' : ''}
        </span>
        <dl>
          {rows.map(([label, value]) => (
            <div key={label} data-field={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="studio-copy-note">공유 전 민감 정보를 확인하세요. 캡처는 제외됩니다.</p>
      <div className="msb-buttons">
        <button className="msb-btn is-primary" type="button" disabled={!item.action} onClick={() => copy(false)}>
          {roles[role]} 지시서 복사
        </button>
        <button className="msb-btn" type="button" disabled={!item.action} onClick={() => copy(true)}>
          세 직무 한 번에 복사
        </button>
        <button className="msb-btn" type="button" onClick={() => review(group)}>
          재검수로 이동 <ScannerIcon name="arrow" />
        </button>
      </div>
      {offer && (
        <p role="status">{offer.manual ? '아래 문구를 선택해 직접 복사하세요.' : '지시서를 복사했습니다.'}</p>
      )}
      {offer?.manual && (
        <textarea aria-label="직접 복사할 지시서" readOnly value={offer.text} onFocus={(e) => e.target.select()} />
      )}
    </div>
  );
}

export function Journal({
  saved,
  initial,
  canSave,
}: {
  saved?: { id: string; expiresAt: number };
  initial: { value: number };
  canSave: boolean;
}) {
  const [gate, setGate] = useState(initial.value),
    [events, setEvents] = useState<EventRow[]>([]);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [sync, setSync] = useState(0);
  const id = saved?.id,
    expires = saved?.expiresAt;
  const task = useRef<AbortController | null>(null);
  async function change(state?: number) {
    if (!id || !expires || task.current || Date.now() >= expires) return;
    setBusy(true);
    setError('');
    const job = new AbortController();
    task.current = job;
    try {
      const data = await requestJson<{ events: EventRow[] }>('/api/report-changes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: job.signal,
        body: JSON.stringify({
          action: 'journal',
          id,
          ...(state === undefined ? {} : { entry: { gate, state } }),
        }),
      });
      if (!job.signal.aborted && Date.now() < expires) setEvents(data.events);
    } catch (e) {
      if (!job.signal.aborted) setError((e as Error).message);
    } finally {
      if (!job.signal.aborted) {
        setBusy(false);
        task.current = null;
      }
    }
  }
  useEffect(() => {
    setGate(initial.value);
  }, [initial]);
  useEffect(() => {
    setEvents([]);
    setError('');
    setBusy(false);
    if (!id || !expires) return;
    const timer = setTimeout(() => void change(), 80);
    return () => {
      clearTimeout(timer);
      task.current?.abort();
      task.current = null;
    };
  }, [id, expires, sync]);
  const current = events.find((row) => row.gate === gate)?.state ?? 0;
  const done = gates.filter((_, i) => events.find((row) => row.gate === i)?.state === 3).length;
  return (
    <div className="studio-journal">
      <strong>
        직접 검수 · {done} / {gates.length}개 영역 확인 완료
      </strong>
      <p>자동 비교와 별도로 실제 화면을 확인한 뒤 상태를 선택하세요.</p>
      <Choices name="검수할 영역" labels={gates} value={gate} set={setGate} />
      <div className="studio-question">
        <b>{acceptance[gate]}</b>
        <div className="studio-choices" role="group" aria-label="검수 상태">
          {states.map((s, i) => (
            <button
              key={s}
              type="button"
              className="studio-choice"
              aria-pressed={current === i}
              disabled={busy || !!error || current === i || (!saved && canSave)}
              onClick={() =>
                saved ? change(i) : setEvents([{ gate, state: i, at: Date.now() }, ...events].slice(0, 100))
              }
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <p role="status">
        {busy
          ? '검수 이력을 확인하고 있습니다.'
          : saved
            ? '보관함에 기록 · ' + retentionTime(saved.expiresAt) + '까지'
            : canSave
              ? '아래에서 비교용으로 보관한 뒤 상태를 기록하세요.'
              : '이용 중인 진단권에서는 현재 화면에서만 검수할 수 있습니다.'}
      </p>
      {error && (
        <p role="alert">
          {error}{' '}
          <button type="button" className="msb-btn" onClick={() => setSync(sync + 1)}>
            다시 불러오기
          </button>
        </p>
      )}
      {!!events.length && (
        <details className="studio-fold">
          <summary>직접 검수 이력 · 최근 {events.length}건</summary>
          <ol>
            {events.map((e, i) => (
              <li key={i}>
                {retentionTime(e.at)} · {gates[e.gate]} · {states[e.state]}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
