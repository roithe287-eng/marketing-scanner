'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import type { Match, MatchRow } from '@/lib/lab';
import { match } from '../lab/examples';
import type { CaseId } from '@/lib/resultCases';
import { caseMatch, caseDraft } from './cases/ads';
import './ad-demo.css';

const guidance = [
  {
    label: '첫 구매 할인',
    focus: ['최대', '쿠폰'],
    question: '첫 구매라면 누구나 30% 할인일까요?',
    reason: '할인율의 상한과 쿠폰 혜택이라는 점을 함께 알려야 해요.',
    replacement: '첫 구매 최대 30% 할인 쿠폰',
    action: '할인 조건 넣기',
  },
  {
    label: '무료배송',
    focus: ['5만 원 이상 결제 시'],
    question: '4만 원만 결제해도 배송비가 무료일까요?',
    reason: '무료배송 기준은 결제 금액 5만 원이에요. 금액을 혜택 앞에 적어 주세요.',
    replacement: match.rows[1].evidence,
    action: '배송 기준 넣기',
  },
  {
    label: '발송 일정',
    focus: ['발송 예정일이 없습니다'],
    question: '오늘 주문하면 오늘 출발할까요?',
    reason: '수집한 본문만으로는 알 수 없어요. 발송 기준을 확인할 때까지 광고에서 빼 두세요.',
    replacement: '',
    action: '발송 문구 빼기',
  },
  {
    label: '적립 대상',
    focus: ['회원 전용'],
    question: '적립금은 누가 받을 수 있을까요?',
    reason: '광고와 상품 페이지에 모두 회원 전용이라고 적혀 있어요. 이 표현은 그대로 써도 돼요.',
    replacement: match.rows[3].claim,
    action: '',
  },
];

// A review can be a partial word overlap or a numeric mismatch. Only show
// a short, direct quote with a qualifier as a starting draft. Never insert
// landing-page instructions, unrelated snippets or missing messages as copy.
function guideFor({ claim, evidence, status, task }: MatchRow) {
  const quote = evidence.trim();
  const markers =
    quote.match(
      /(?:[\d,.]+\s*(?:만\s*원|원|%|일|개월|명|시|개|회)\s*(?:이상|미만|이하|초과|한정|부터|까지)?|최대|선착순|첫 구매|회원만|한정|제외|종료|별도|조건|일부|평일|쿠폰|신규|불가)/g,
    ) ?? [];
  const focus = status === 'found' ? [claim] : markers.slice(0, 6);
  // The server keeps only the last 42 characters before each matching claim.
  const at = quote.indexOf(claim);
  const suffix = quote.slice(at + claim.length).trimStart();
  const partialNumber =
    (/^\d/.test(claim) && /[\d,.]/.test(quote.charAt(at - 1))) ||
    (/\d$/.test(claim) && /[\d,.]/.test(quote.charAt(at + claim.length))) ||
    (/\d\s*개$/.test(claim) && /^[월입]/.test(suffix)) ||
    (/\d\s*시$/.test(claim) && /^간/.test(suffix));
  const qualified =
    status === 'review' &&
    at >= 0 &&
    at < 42 &&
    claim.trim().length > 0 &&
    !partialNumber &&
    quote !== claim &&
    quote.length <= 110 &&
    markers.some((word) => !claim.includes(word)) &&
    !/[\n\r<>…]|\.{3}|불가|아님|없습|아닙|종료|미제공|제공하지|않|제외|미적용|안(?:함|됨|돼|됩|해|합)|중단|품절|마감/.test(
      quote.replace(/[ \t]/g, ''),
    );
  if (status === 'found') {
    return {
      label: '표현 일치',
      question: '광고 문구를 페이지에서 확인했어요.',
      reason: task?.edit || '실제 적용 기간과 대상이 현재도 같은지 확인하세요.',
      replacement: claim,
      action: '',
      focus,
    };
  }
  return {
    label: status === 'review' ? '조건 검토' : '근거 미확인',
    question:
      status === 'review' ? '광고와 페이지의 조건이 같은가요?' : '광고에서 약속한 내용을 확인할 수 있나요?',
    reason:
      task?.edit ||
      (status === 'review'
        ? '원문과 발췌문에서 금액과 적용 대상을 확인하세요.'
        : '제공 여부가 확인될 때까지 광고에서 빼 두세요.'),
    replacement: qualified ? quote : '',
    action: '초안에 반영',
    focus,
  };
}

const numberOf = (index: number) => String(index + 1).padStart(2, '0');

const icons = {
  check: 'M4 12l5 5L20 6',
  warning: 'M12 5v9m0 4v.2',
  unknown: 'M7.5 8a4.5 4.5 0 1 1 7 3.8C13 12.7 12 13 12 15m0 4v.2',
  next: 'M4 12h16m-6-6 6 6-6 6',
  undo: 'M4 10h10a6 6 0 0 1 0 12h-3M9 5l-5 5 5 5',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  page: 'M3 4h18v16H3zM3 9h18M7 13h10M7 16h6',
  edit: 'M4 16 16 4l4 4L8 20H4zM13 7l4 4',
  minus: 'M5 12h14',
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function Highlight({ text, words }: { text: string; words: string[] }) {
  const [first, ...rest] = words;
  if (!first || !text.includes(first)) return text;
  const at = text.indexOf(first);
  return (
    <>
      {text.slice(0, at)}
      <mark>{first}</mark>
      <Highlight text={text.slice(at + first.length)} words={rest} />
    </>
  );
}

function AdCopy({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<'idle' | 'copying' | 'done' | 'manual'>('idle');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (status === 'manual') {
      field.current?.focus();
      field.current?.select();
    }
    if (status !== 'done') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2200);
    return () => window.clearTimeout(timer);
  }, [status]);
  async function copy() {
    setStatus('copying');
    try {
      await navigator.clipboard.writeText(text);
      setStatus('done');
    } catch {
      setStatus('manual');
    }
  }
  return (
    <>
      <button
        className="sv-copy adx-copy"
        type="button"
        onClick={copy}
        disabled={status === 'copying'}
        aria-live="polite"
      >
        <Icon name={status === 'done' ? 'check' : 'copy'} />
        {status === 'done' ? '복사했어요' : status === 'copying' ? '복사 중…' : label}
      </button>
      {status === 'manual' && (
        <label className="adx-fallback">
          자동 복사가 어려워요. 아래 문구를 직접 복사하세요.
          <textarea ref={field} rows={5} readOnly value={text} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

export default function AdDemo() {
  return <AdEditor data={match} sample />;
}

export function CaseAds({ id }: { id: CaseId }) {
  return <AdEditor key={id} data={caseMatch(id)} caseId={id} />;
}

type AdProps = { data: Match; image?: string; trial?: boolean };
const segments = [
  { status: 'found', label: '일치', color: '#76f4d9' },
  { status: 'review', label: '조건 검토', color: '#ffd48c' },
  { status: 'missing', label: '미확인', color: '#ffafa4' },
] as const;
type Filter = MatchRow['status'] | 'all';
const filters: { status: Filter; label: string }[] = [{ status: 'all', label: '전체' }, ...segments];

// Always show the immutable source assessment. Rewriting a draft never increases this score.
function MatchDial({ data, filter }: { data: Match; filter: Filter }) {
  let offset = 0;
  return (
    <div className="adx-ring" role="img" aria-label={'원문 표현 일치율 ' + data.score + '%'}>
      <svg viewBox="0 0 108 108" width="108" height="108" aria-hidden="true">
        <circle cx="54" cy="54" r="46" stroke="#ffffff18" fill="none" strokeWidth="8" />
        {segments.map(({ status, color }) => {
          const count = data.rows.filter((r) => r.status === status).length;
          if (!count) return null;
          const span = (100 * count) / data.rows.length;
          const start = offset;
          offset += span;
          return (
            <circle
              key={status}
              cx="54"
              cy="54"
              r="46"
              stroke={color}
              strokeWidth="8"
              fill="none"
              pathLength="100"
              transform={'rotate(' + (start * 3.6 - 90) + ' 54 54)'}
              strokeDasharray={(span === 100 ? span : span - 1.5) + ' 100'}
              opacity={filter === 'all' || filter === status ? 1 : 0.23}
              data-slice={status}
            />
          );
        })}
      </svg>
      <div aria-hidden="true">
        <strong>
          {data.score}
          <span>%</span>
        </strong>
        <b>원문 일치</b>
      </div>
    </div>
  );
}

export function AdView({ data, image, trial }: AdProps) {
  if (!data.rows.length) {
    return (
      <div className="sv-hero adx-hero" role="status">
        대조할 문구가 없어요. 광고 문구를 입력해 다시 분석해 주세요.
      </div>
    );
  }
  return (
    <AdEditor
      key={JSON.stringify(data)}
      data={data}
      trial={trial}
      image={!trial && image?.startsWith('data:image/jpeg;base64,') ? image : undefined}
    />
  );
}

function AdEditor({
  data,
  image,
  sample = false,
  caseId,
  trial,
}: AdProps & { sample?: boolean; caseId?: CaseId }) {
  const [filter, setFilter] = useState<Filter>('all');
  const editor = useRef<HTMLDivElement>(null);
  const [compareMode, compare] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const source = trial ? '테스트' : '광고';
  const rows = data.rows.map((row, id) => {
    const guide = sample ? guidance[id] : guideFor(row);
    const draft =
      drafts[id] ??
      (caseId && row.status === 'review' ? caseDraft(caseId, row.claim) : undefined) ??
      guide.replacement;
    const replacement = draft.trim();
    return {
      ...row,
      ...guide,
      id,
      draft,
      replacement,
      suggested: guide.replacement,
      unchanged: row.status !== 'found' && replacement === row.claim,
    };
  });
  const visible = filter === 'all' ? rows : rows.filter((row) => row.status === filter);
  const changes = rows.filter((r) => r.status !== 'found');
  const first = changes[0]?.id ?? 0;
  const [active, setActive] = useState(first);
  const [applied, setApplied] = useState<number[]>([]);
  const [original, setOriginal] = useState(false);
  const panel = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = rows[active];
  const done = applied.includes(active);
  const pending = changes.filter((r) => !applied.includes(r.id));
  const remaining = pending.length;
  const next = pending.find((r) => r.id > active) ?? pending[0];
  const showBefore = original || !applied.length;
  const revised = rows.map((r) => (applied.includes(r.id) ? r.replacement : r.claim));
  const copy = (sample ? [data.headline, ...revised, data.cta] : revised).filter(Boolean).join('\n');
  const excluded = pending.filter((r) => !r.replacement).length;
  const hasChanges = applied.length > 0 || Object.keys(drafts).length > 0;

  function updateDraft(value: string) {
    setDrafts({ ...drafts, [active]: value });
    if (done && applied.length === 1) compare(false);
    if (done) edit(applied.filter((id) => id !== active));
    setOriginal(false);
  }

  function edit(ids: number[]) {
    if (!ids.length) compare(false);
    setApplied(ids);
    setOriginal(false);
  }
  function choose(id: number) {
    if (filter !== 'all' && rows[id].status !== filter) setFilter('all');
    setActive(id);
    setOriginal(false);
  }
  function navigate(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const index = visible.findIndex((r) => r.id === i);
    const target = (
      {
        ArrowDown: (index + 1) % visible.length,
        ArrowUp: (index + visible.length - 1) % visible.length,
        Home: 0,
        End: visible.length - 1,
      } as Record<string, number>
    )[e.key];
    if (target === undefined) return;
    e.preventDefault();
    choose(visible[target].id);
    buttons.current[visible[target].id]?.focus();
  }
  return (
    <>
      <div className="sv-hero adx-hero">
        <div className="adx-head">
          <div className="adx-lead">
            <MatchDial data={data} filter={filter} />
            <div>
              <div className="sv-kicker">
                {sample ? (
                  remaining ? (
                    '문구를 눌러 수정안을 확인하세요'
                  ) : (
                    '미리보기에서 수정 문구를 복사하세요'
                  )
                ) : (
                  <>
                    {caseId ? '가상 광고 · ' : trial ? '테스트 문구 · ' : ''}
                    {data.name || '도착 페이지'}
                    <span className="sr-only"> · 원문 표현 일치율 {data.score}%</span>
                  </>
                )}
              </div>
              <div className="sv-stat adx-stat" aria-live="polite" aria-atomic="true">
                {remaining ? (
                  <>
                    확인이 필요한 문구 <em key={remaining}>{remaining}개</em>
                  </>
                ) : !changes.length ? (
                  <em>문구 {rows.length}개 모두 일치</em>
                ) : (
                  <em>{sample ? '광고 수정안 완성' : copy ? source + ' 초안 검토' : '모든 문구 제외'}</em>
                )}
              </div>
            </div>
          </div>
          <div className="adx-meter">
            <div className="adx-meter-label">
              <span>
                {changes.length ? (
                  <>
                    {applied.length} / {changes.length}개 {sample ? '수정' : '초안 반영'}
                  </>
                ) : (
                  <>{rows.length}개 대조 완료</>
                )}
              </span>
              {changes.length > 0 && (
                <button
                  type="button"
                  className="adx-reset"
                  disabled={!hasChanges}
                  onClick={() => {
                    setDrafts({});
                    edit([]);
                    setFilter('all');
                    compare(false);
                    choose(first);
                  }}
                >
                  <Icon name="undo" />
                  처음으로
                </button>
              )}
            </div>
            <div className="adx-steps" aria-hidden="true">
              {(changes.length ? changes : rows).map(({ id }) => (
                <i key={id} data-done={!changes.length || applied.includes(id)} />
              ))}
            </div>
          </div>
        </div>
        <div className="adx-filters" role="group" aria-label="원문 판정별 문구 보기">
          {filters.map(({ status, label }) => {
            const group = status === 'all' ? rows : rows.filter((row) => row.status === status);
            return (
              <button
                key={status}
                type="button"
                data-status={status}
                aria-pressed={filter === status}
                disabled={!group.length}
                onClick={() => {
                  setFilter(status);
                  setActive(group.find((row) => row.id === active)?.id ?? group[0].id);
                  setOriginal(false);
                }}
              >
                <span>{label}</span>
                <strong>{group.length}</strong>
              </button>
            );
          })}
        </div>
        <div className="adx-caption">
          <span>
            {sample ? '원문 판정으로 문구를 골라 보세요.' : '초안에서 수정해도 원문 일치율은 유지됩니다.'}
          </span>
          <button
            type="button"
            onClick={() => {
              editor.current?.focus({ preventScroll: true });
              editor.current?.scrollIntoView({ block: 'nearest' });
            }}
          >
            {numberOf(active)}번 {selected.status === 'found' ? '근거 확인' : '수정하기'} <Icon name="next" />
          </button>
        </div>
        <div className="adx-grid adx-columns" aria-hidden="true">
          <div className="adx-brand">
            {sample ? <span className="mss-photo" data-site="beauty" /> : <Icon name="edit" />}
            {source} {applied.length ? '수정안' : '원문'}
          </div>
          <span className="adx-link-title">대조 결과</span>
          <div className="adx-source">
            <Icon name="page" />
            {sample ? '상품' : '도착'} 페이지 근거
          </div>
        </div>
        <div className="adx-links" role="group" aria-label={source + ' 문구별 페이지 근거와 수정안'}>
          {visible.map((r) => {
            const changed = applied.includes(r.id);
            const removed = changed && !r.replacement;
            const state = removed ? 'removed' : changed ? 'edited' : r.status;
            const label = {
              removed: '제외',
              edited: '수정',
              review: sample ? '조건 누락' : '조건 검토',
              missing: '미확인',
              found: '일치',
            }[state];
            return (
              <button
                type="button"
                className="adx-grid adx-row"
                key={r.id}
                data-state={state}
                data-assessment={r.status}
                aria-pressed={active === r.id}
                aria-controls={panel}
                ref={(node) => {
                  buttons.current[r.id] = node;
                }}
                onClick={() => choose(r.id)}
                onKeyDown={(e) => navigate(e, r.id)}
              >
                <span className="adx-claim">
                  <span className="adx-idx" aria-hidden="true">
                    {numberOf(r.id)}
                  </span>
                  <span key={state} className="adx-words">
                    {removed ? (
                      <del>{r.claim}</del>
                    ) : changed ? (
                      <Highlight text={r.replacement} words={r.focus} />
                    ) : (
                      r.claim
                    )}
                  </span>
                </span>
                <span className="adx-bridge">
                  <span className="adx-beam" key={state} aria-hidden="true" />
                  <span className="adx-badge">
                    <Icon
                      name={
                        removed
                          ? 'minus'
                          : state === 'review'
                            ? 'warning'
                            : state === 'missing'
                              ? 'unknown'
                              : 'check'
                      }
                    />
                    {label}
                  </span>
                </span>
                <span className="adx-proof">
                  <span className="adx-where">{r.where === '미확인' ? '검토' : r.where}</span>
                  <span>
                    <Highlight text={r.evidence} words={r.focus} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="adx-lab"
        id={panel}
        ref={editor}
        tabIndex={-1}
        role="region"
        aria-label="선택 문구 검토"
      >
        {rows.length > 1 && (
          <div className="adx-pick" role="group" aria-label="문구 바로 선택">
            <b>문구별 검토</b>
            <div>
              {rows.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  aria-pressed={active === r.id}
                  aria-label={
                    numberOf(r.id) +
                    '번 ' +
                    r.claim +
                    ' · ' +
                    (applied.includes(r.id) ? '반영 완료' : r.label)
                  }
                  data-resolved={applied.includes(r.id) || r.status === 'found'}
                  onClick={() => choose(r.id)}
                >
                  {numberOf(r.id)}
                </button>
              ))}
            </div>
            <button type="button" className="adx-back" onClick={() => buttons.current[active]?.focus()}>
              근거로 이동 <Icon name="next" />
            </button>
          </div>
        )}
        <div className="adx-guide">
          <div aria-live="polite" aria-atomic="true">
            <div key={active} className="adx-insight">
              <div className="adx-topic">
                <Icon name="edit" />
                {numberOf(active)} · {selected.label}
              </div>
              <h3>{trial ? '테스트 문구가 현재 페이지와 일치하나요?' : selected.question}</h3>
              <div className="adx-quote">
                <span>{selected.status === 'missing' ? '수집 결과' : selected.where}</span>
                <span>
                  <Highlight text={selected.evidence} words={selected.focus} />
                </span>
              </div>
              <p>{trial ? '현재 페이지에서 수집한 표현과 적용 조건을 확인해 보세요.' : selected.reason}</p>
              {!sample && !trial && selected.task?.check && (
                <p className="adx-check">
                  <b>검수</b> {selected.task.check}
                </p>
              )}
            </div>
            {selected.status !== 'found' && (
              <div className="adx-diff" data-done={done}>
                <del>{selected.claim}</del>
                <Icon name="next" />
                <strong>
                  {selected.replacement ? (
                    <Highlight text={selected.replacement} words={selected.focus} />
                  ) : (
                    '확인 전까지 제외'
                  )}
                </strong>
              </div>
            )}
          </div>
          {!sample && selected.status !== 'found' && (
            <div className="adx-editor">
              <label>
                {source} 문구 초안
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={110}
                  value={selected.draft}
                  placeholder="확인한 문구를 넣거나 비워 두세요"
                  aria-describedby={panel + '-note'}
                  onChange={(e) => updateDraft(e.target.value)}
                />
              </label>
              <p id={panel + '-note'}>
                {selected.unchanged
                  ? '조건을 보완하거나 빈칸으로 두세요.'
                  : caseId && selected.replacement && drafts[active] === undefined
                    ? '예시 페이지에 맞춰 다듬은 문구입니다. 직접 바꿔 보세요.'
                    : selected.suggested && drafts[active] === undefined
                      ? '페이지 발췌문이에요. 실제 혜택 조건을 확인한 뒤 반영하세요.'
                      : '빈칸으로 반영하면 해당 문구를 초안에서 제외합니다.'}
              </p>
            </div>
          )}
          <div className="adx-actions">
            {selected.status !== 'found' && (
              <button
                type="button"
                className="sv-apply adx-fix"
                data-done={done}
                disabled={selected.unchanged}
                onClick={() => edit(done ? applied.filter((id) => id !== active) : [...applied, active])}
              >
                <Icon name={done ? 'undo' : 'check'} />
                {done
                  ? '이 수정 되돌리기'
                  : !sample && !selected.replacement
                    ? '초안에서 제외'
                    : selected.action}
              </button>
            )}
            {next && next.id !== active && (
              <button type="button" className="adx-next" onClick={() => choose(next.id)}>
                다음 검토 문구
                <Icon name="next" />
              </button>
            )}
            {selected.status === 'found' && !remaining && (
              <span className="adx-keep">
                <Icon name="check" />
                원문 유지
              </span>
            )}
          </div>
        </div>

        <div className="adx-preview">
          <div className="adx-preview-head">
            <b>{sample ? '광고 미리보기' : '문구 미리보기'}</b>
            {applied.length > 0 && (
              <div role="group" className="adx-toggle" aria-label={source + ' 미리보기 버전'}>
                <button
                  type="button"
                  aria-pressed={!compareMode && original}
                  onClick={() => {
                    compare(false);
                    setOriginal(true);
                  }}
                >
                  원문
                </button>
                <button
                  type="button"
                  aria-pressed={!compareMode && !original}
                  onClick={() => {
                    compare(false);
                    setOriginal(false);
                  }}
                >
                  수정안
                </button>
              </div>
            )}
          </div>
          {applied.length > 0 && (
            <button
              type="button"
              className="adx-review"
              aria-pressed={compareMode}
              onClick={() => {
                compare((v) => !v);
                setOriginal(false);
              }}
            >
              <Icon name="page" />
              {compareMode ? '미리보기로 돌아가기' : '변경한 ' + applied.length + '개만 비교'}
            </button>
          )}
          {compareMode && applied.length > 0 ? (
            <div className="adx-deltas">
              {rows
                .filter((row) => applied.includes(row.id))
                .map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    aria-pressed={active === row.id}
                    onClick={() => choose(row.id)}
                  >
                    <b>{numberOf(row.id)}</b>
                    <del>{row.claim}</del>
                    <strong>{row.replacement || '초안에서 제외'}</strong>
                  </button>
                ))}
            </div>
          ) : (
            <div className="adx-creative">
              {sample ? (
                <span
                  className="mss-photo adx-image"
                  data-site="beauty"
                  role="img"
                  aria-label="온결 수분 크림"
                />
              ) : caseId ? (
                <span className="case-photo adx-swatch" data-case={caseId} aria-hidden="true" />
              ) : (
                image && <img className="adx-original-image" alt="입력한 원본 광고" src={image} />
              )}
              <div className="adx-content" aria-live="polite">
                {data.headline && <b>{data.headline}</b>}
                {!showBefore && !copy && (
                  <p className="adx-empty">
                    남은 {source} 문구가 없습니다. 조건을 확인하고 초안을 입력하세요.
                  </p>
                )}
                {rows.map(({ id, claim }) => {
                  const line = showBefore ? claim : revised[id];
                  return (
                    line && (
                      <p
                        key={id + '/' + line}
                        className="adx-line"
                        data-new={line !== claim}
                        data-active={active === id}
                      >
                        {line}
                      </p>
                    )
                  );
                })}
                {data.cta && (
                  <span className="adx-buy">
                    {data.cta}
                    <Icon name="next" />
                  </span>
                )}
              </div>
            </div>
          )}
          {!sample && (
            <p className="adx-note">
              {image && '이미지는 원본입니다. '}
              {(data.headline || data.cta) && '도착 페이지의 제목과 버튼은 복사에서 제외합니다.'}
            </p>
          )}
          <div className="adx-export">
            {remaining ? (
              <button
                className="adx-all"
                type="button"
                disabled={pending.some((r) => r.unchanged)}
                onClick={() => edit(changes.map((r) => r.id))}
              >
                {sample ? (
                  <>남은 수정안 {remaining}개 모두 반영</>
                ) : (
                  <>
                    남은 {remaining}개 반영{excluded > 0 && ' · ' + excluded + '개 제외'}
                  </>
                )}
                <Icon name="next" />
              </button>
            ) : original ? (
              <button
                className="adx-all"
                type="button"
                onClick={() => {
                  compare(false);
                  setOriginal(false);
                }}
              >
                수정안으로 돌아가기
                <Icon name="next" />
              </button>
            ) : (
              copy && (
                <AdCopy
                  key={copy}
                  text={copy}
                  label={
                    sample ? '수정한 문구 복사' : source + (applied.length ? ' 초안 복사' : ' 원문 복사')
                  }
                />
              )
            )}
          </div>
        </div>
      </div>
    </>
  );
}
