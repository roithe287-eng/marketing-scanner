'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { match } from '../lab/examples';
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

const rows = match.rows.map((row, i) => ({ ...row, ...guidance[i], id: i }));
const changes = rows.filter((r) => r.status !== 'found');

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
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  );
}

function Highlight({ text, words }: { text: string; words: string[] }) {
  const [first, ...rest] = words;
  if (!first || !text.includes(first)) return text;
  const at = text.indexOf(first);
  return <>{text.slice(0, at)}<mark>{first}</mark><Highlight text={text.slice(at + first.length)} words={rest} /></>;
}

function AdCopy({ text }: { text: string }) {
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
  return <>
    <button className="sv-copy adx-copy" type="button" onClick={copy} disabled={status === 'copying'} aria-live="polite">
      <Icon name={status === 'done' ? 'check' : 'copy'} />
      {status === 'done' ? '복사했어요' : status === 'copying' ? '복사 중…' : '수정한 문구 복사'}
    </button>
    {status === 'manual' && <label className="adx-fallback">
      자동 복사가 어려워요. 아래 문구를 직접 복사하세요.
      <textarea ref={field} rows={5} readOnly value={text} onFocus={(e) => e.target.select()} />
    </label>}
  </>;
}

export default function AdDemo() {
  const [active, setActive] = useState(0);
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
  const revised = rows.map((r) => applied.includes(r.id) ? r.replacement : r.claim);
  const copy = [match.headline, ...revised, match.cta].filter(Boolean).join('\n');

  function edit(ids: number[]) {
    setApplied(ids);
    setOriginal(false);
  }
  function choose(id: number) {
    setActive(id);
    setOriginal(false);
  }
  function navigate(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    const target = ({
      ArrowDown: (i + 1) % rows.length,
      ArrowUp: (i + rows.length - 1) % rows.length,
      Home: 0,
      End: rows.length - 1,
    } as Record<string, number>)[e.key];
    if (target === undefined) return;
    e.preventDefault();
    choose(target);
    buttons.current[target]?.focus();
  }
  return <>
    <div className="sv-hero adx-hero">
      <div className="adx-head">
        <div>
          <div className="sv-kicker">{remaining ? '문구를 눌러 수정안을 확인하세요' : '미리보기에서 수정 문구를 복사하세요'}</div>
          <div className="sv-stat adx-stat" aria-live="polite" aria-atomic="true">
            {remaining ? <>확인이 필요한 문구 <em key={remaining}>{remaining}개</em></> : <em>광고 수정안 완성</em>}
          </div>
        </div>
        <div className="adx-meter">
          <div className="adx-meter-label">
            <span>{applied.length} / {changes.length}개 수정</span>
            <button type="button" className="adx-reset" disabled={!applied.length} onClick={() => { edit([]); choose(0); }}>
              <Icon name="undo" />처음으로
            </button>
          </div>
          <div className="adx-steps" aria-hidden="true">
            {changes.map(({ id }) => <i key={id} data-done={applied.includes(id)} />)}
          </div>
        </div>
      </div>
      <div className="adx-grid adx-columns" aria-hidden="true">
        <div className="adx-brand">
          <span className="mss-photo" data-site="beauty" />
          {applied.length ? '광고 수정안' : '광고 원문'}
        </div>
        <span className="adx-link-title">대조 결과</span>
        <div className="adx-source"><Icon name="page" />상품 페이지 근거</div>
      </div>
      <div className="adx-links" role="group" aria-label="광고 문구별 상품 페이지 근거와 수정안">
        {rows.map((r) => {
          const changed = applied.includes(r.id);
          const removed = changed && !r.replacement;
          const state = removed ? 'removed' : changed ? 'edited' : r.status;
          const label = { removed: '제외', edited: '수정', review: '조건 누락', missing: '미확인', found: '일치' }[state];
          return (
            <button type="button" className="adx-grid adx-row" key={r.claim} data-state={state}
              aria-pressed={active === r.id} aria-controls={panel} ref={(node) => { buttons.current[r.id] = node; }}
              onClick={() => choose(r.id)} onKeyDown={(e) => navigate(e, r.id)}>
              <span className="adx-claim">
                <span className="adx-idx" aria-hidden="true">0{r.id + 1}</span>
                <span key={state} className="adx-words">
                  {removed ? <del>{r.claim}</del> : changed ? <Highlight text={r.replacement} words={r.focus} /> : r.claim}
                </span>
              </span>
              <span className="adx-bridge">
                <span className="adx-beam" key={state} aria-hidden="true" />
                <span className="adx-badge">
                  <Icon name={removed ? 'minus' : state === 'review' ? 'warning' : state === 'missing' ? 'unknown' : 'check'} />
                  {label}
                </span>
              </span>
              <span className="adx-proof">
                <span className="adx-where">{r.where === '미확인' ? '검토' : r.where}</span>
                <span><Highlight text={r.evidence} words={r.focus} /></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>

    <div className="adx-lab" id={panel}>
      <div className="adx-guide">
        <div aria-live="polite" aria-atomic="true">
          <div key={active} className="adx-insight">
            <div className="adx-topic"><Icon name="edit" />0{active + 1} · {selected.label}</div>
            <h3>{selected.question}</h3>
            <p>{selected.reason}</p>
          </div>
          {selected.status !== 'found' && <div className="adx-diff" data-done={done}>
            <del>{selected.claim}</del>
            <Icon name="next" />
            <strong>{selected.replacement ? <Highlight text={selected.replacement} words={selected.focus} /> : '확인 전까지 제외'}</strong>
          </div>}
        </div>
        <div className="adx-actions">
          {selected.status !== 'found' && <button type="button" className="sv-apply adx-fix" data-done={done}
            onClick={() => edit(done ? applied.filter((id) => id !== active) : [...applied, active])}>
            <Icon name={done ? 'undo' : 'check'} />{done ? '이 수정 되돌리기' : selected.action}
          </button>}
          {next && next.id !== active && <button type="button" className="adx-next" onClick={() => choose(next.id)}>
            다음 검토 문구<Icon name="next" />
          </button>}
          {selected.status === 'found' && !remaining && <span className="adx-keep"><Icon name="check" />원문 유지</span>}
        </div>
      </div>

      <div className="adx-preview">
        <div className="adx-preview-head">
          <b>광고 미리보기</b>
          {applied.length > 0 && <div role="group" className="adx-toggle" aria-label="광고 미리보기 버전">
            <button type="button" aria-pressed={original} onClick={() => setOriginal(true)}>원문</button>
            <button type="button" aria-pressed={!original} onClick={() => setOriginal(false)}>수정안</button>
          </div>}
        </div>
        <div className="adx-creative">
          <span className="mss-photo adx-image" data-site="beauty" role="img" aria-label="온결 수분 크림" />
          <div className="adx-content" aria-live="polite">
            <b>{match.headline}</b>
            {rows.map(({ id, claim }) => {
              const line = showBefore ? claim : revised[id];
              return line && <p key={line} className="adx-line" data-new={line !== claim} data-active={active === id}>
                {line}
              </p>;
            })}
            <span className="adx-buy">{match.cta}<Icon name="next" /></span>
          </div>
        </div>
        <div className="adx-export">
          {remaining ? <button className="adx-all" type="button" onClick={() => edit(changes.map((r) => r.id))}>
            남은 수정안 {remaining}개 모두 반영<Icon name="next" />
          </button> : original ? <button className="adx-all" type="button" onClick={() => setOriginal(false)}>
            수정안으로 돌아가기<Icon name="next" />
          </button> : <AdCopy text={copy} />}
        </div>
      </div>
    </div>
  </>;
}
