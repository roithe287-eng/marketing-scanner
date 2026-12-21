'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { tools, type Tool } from '@/lib/lab';
import ScannerIcon from '@/components/report/ScannerIcon';

export type DemoId = 'report' | Tool;
type Topics = ReadonlyArray<{ topic: string; items: ReadonlyArray<readonly [string, string, string]> }>;
const loadIdeas: Record<DemoId, () => Promise<Topics>> = {
  report: () => import('@/lib/sampleIdeas/report').then((m) => m.report),
  compare: () => import('@/lib/sampleIdeas/compare').then((m) => m.compare),
  recall: () => import('@/lib/sampleIdeas/recall').then((m) => m.recall),
  match: () => import('@/lib/sampleIdeas/match').then((m) => m.match),
  health: () => import('@/lib/sampleIdeas/health').then((m) => m.health),
  bench: () => import('@/lib/sampleIdeas/bench').then((m) => m.bench),
};

export function CopyText({ value, label }: { value: string; label: string }) {
  const [status, set] = useState<'idle' | 'copied' | 'manual'>('idle');
  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => set('idle'), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  return (
    <>
      <button
        type="button"
        className="sv-copy"
        disabled={!value}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set('copied');
          } catch {
            set('manual');
          }
        }}
      >
        <ScannerIcon name={status === 'copied' ? 'check' : 'copy'} size={16} />
        <span aria-live="polite">{status === 'copied' ? '복사 완료' : label}</span>
      </button>
      {status === 'manual' && (
        <label className="sv-manual">
          아래 내용을 선택해 복사하세요.
          <textarea readOnly rows={4} value={value} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

const pageSize = 5;
function Library({ topics, tool, start }: { topics: Topics; tool: DemoId; start: number }) {
  const title = tool === 'report' ? '업종별 진단' : tools[tool].name;
  const key = 'ms.sample.v1.' + tool;
  const [search, setSearch] = useState('');
  const [topic, select] = useState(start);
  const [cart, only] = useState(false);
  const [index, jump] = useState(0);
  const [saved, save] = useState<number[]>(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(raw)
        ? [...new Set<number>(raw.filter((i) => Number.isInteger(i) && i >= 0 && i < 100))]
        : [];
    } catch {
      return [];
    }
  });
  const [temporary, warn] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const rows = topics.flatMap(({ topic, items }, group) =>
    items.map(([problem, fix, check], i) => ({ topic, group, id: 10 * group + i, problem, fix, check })),
  );
  const picked = rows.filter((r) => saved.includes(r.id));
  const query = search.toLowerCase().trim().split(/\s+/);
  const filtered = cart
    ? picked
    : rows.filter(
        (r) =>
          (topic === -1 || r.group === topic) &&
          query.every((q) => [r.topic, r.problem, r.fix, r.check].join(' ').toLowerCase().includes(q)),
      );
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.max(0, Math.min(index, pages - 1));
  const brief = picked.length
    ? '[' +
      title +
      ' · 작업 요청서]\n아래 수정안을 실제 운영 조건과 대조한 뒤 적용하고, 확인 결과를 남겨 주세요.\n\n' +
      picked
        .map((r, i) =>
          [
            i + 1 + '. ' + r.topic,
            '점검 사항  ' + r.problem,
            '수정 요청  ' + r.fix,
            '검수 방법  ' + r.check,
          ].join('\n'),
        )
        .join('\n\n')
    : '';
  function toggle(id: number) {
    const next = saved.includes(id) ? saved.filter((n) => n !== id) : [...saved, id];
    save(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
    if (!next.length && cart) {
      only(false);
      jump(0);
    }
  }
  function reset() {
    only(false);
    setSearch('');
    select(-1);
    jump(0);
  }
  function changePage(n: number) {
    jump(n);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: 'start' });
  }
  return (
    <div ref={top} tabIndex={-1} className="sv-library">
      <div className="sv-filters">
        <select
          aria-label="개선안 주제 선택"
          value={cart ? -1 : topic}
          onChange={(e) => {
            reset();
            select(Number(e.target.value));
          }}
        >
          <option value={-1}>전체 주제 · {rows.length}개</option>
          {topics.map((t, i) => (
            <option value={i} key={t.topic}>
              {t.topic} · {t.items.length}개
            </option>
          ))}
        </select>
        <input
          type="search"
          value={cart ? '' : search}
          aria-label="전체 개선안 검색"
          placeholder="100개에서 키워드 검색"
          onChange={(e) => {
            reset();
            setSearch(e.target.value);
          }}
        />
        <button
          type="button"
          disabled={!picked.length}
          aria-pressed={cart}
          onClick={() => {
            only(!cart);
            jump(0);
          }}
        >
          {cart ? '목록으로' : '담은 항목'} · {picked.length}
        </button>
      </div>
      <div className="sv-strip">
        <strong role="status">
          {cart ? '선택한 항목' : '실전 개선안'} {filtered.length}개
        </strong>
        <button type="button" onClick={reset}>
          전체 보기
        </button>
      </div>
      {filtered.length === 0 && (
        <p className="sv-empty">일치하는 항목이 없습니다. 다른 키워드를 입력해 보세요.</p>
      )}
      {filtered.slice(page * pageSize, (page + 1) * pageSize).map((r) => (
        <article key={r.id} className="sv-idea" data-picked={saved.includes(r.id)}>
          <div className="sv-idea-id">
            <b>
              {String(r.id + 1).padStart(2, '0')} · {r.topic}
            </b>
            <button
              type="button"
              aria-label={r.id + 1 + '번 개선안 담기'}
              aria-pressed={saved.includes(r.id)}
              onClick={() => toggle(r.id)}
            >
              {saved.includes(r.id) ? '✓ 담음' : '+ 담기'}
            </button>
          </div>
          <div>
            <span>점검 사항</span>
            {r.problem}
          </div>
          <div>
            <span>수정 제안</span>
            {r.fix}
          </div>
          <div>
            <span>검수 방법</span>
            {r.check}
          </div>
        </article>
      ))}
      {pages > 1 && (
        <div className="sv-pages">
          <button type="button" onClick={() => changePage(page - 1)} disabled={!page}>
            이전
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button type="button" onClick={() => changePage(page + 1)} disabled={page + 1 >= pages}>
            다음
          </button>
        </div>
      )}
      <div className="sv-export">
        <div>
          <strong>
            {picked.length ? '작업 요청서 · ' + picked.length + '개' : '필요한 항목을 담아 보세요'}
          </strong>
          <p>
            {temporary ? '현재 화면에서만 선택을 유지합니다.' : '이 브라우저에 선택한 번호만 저장합니다.'}
          </p>
        </div>
        <CopyText key={brief} value={brief} label="요청서 복사" />
        <button
          type="button"
          disabled={!brief}
          onClick={() => {
            const a = document.createElement('a');
            a.download = title + '_작업요청서.txt';
            a.href = URL.createObjectURL(new Blob(['\uFEFF', brief], { type: 'text/plain;charset=utf-8' }));
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }}
        >
          TXT 저장
        </button>
      </div>
    </div>
  );
}

export default function IdeaDesk({ tool, start = 0 }: { tool: DemoId; start?: number }) {
  const [open, expand] = useState(false);
  const [topics, setTopics] = useState<Topics>();
  const [failed, reportError] = useState(false);
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  function load() {
    reportError(false);
    loadIdeas[tool]().then(setTopics, () => reportError(true));
  }
  return (
    <div className="sv-desk" ref={container}>
      <div className="sv-toolbar">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            if (!open) {
              if (!topics) load();
              if (container.current) container.current.scrollIntoView({ block: 'start' });
            }
            expand(!open);
          }}
        >
          <span>
            {tool === 'report' ? '업종별 진단' : tools[tool].name} 개선안 <b>100개</b>
          </span>
          <span className="sv-subtitle">필요한 항목을 골라 작업 요청서로 저장하세요.</span>
          <strong>
            {open ? '접기' : '펼쳐보기'} <ScannerIcon name="down" size={16} />
          </strong>
        </button>
        <a
          href={
            tool === 'report'
              ? '/#scanner-start'
              : tool === 'recall'
                ? '#tool-recall/run'
                : '/lab#' + tool + '/run'
          }
        >
          {tool === 'recall' ? '무료 테스트 만들기' : '내 사이트로 확인'}
          <ScannerIcon name="arrow" size={17} />
        </a>
      </div>
      <div id={id} hidden={!open}>
        {topics ? (
          <Library key={start} tool={tool} start={start} topics={topics} />
        ) : failed ? (
          <button type="button" className="sv-retry" onClick={load}>
            불러오지 못했습니다. 다시 시도
          </button>
        ) : (
          open && (
            <p role="status" className="sv-empty">
              개선안을 불러오는 중입니다.
            </p>
          )
        )}
      </div>
      {open && topics && (
        <button
          type="button"
          className="sv-close"
          onClick={() => {
            expand(false);
            container.current?.querySelector('button')?.focus();
          }}
        >
          개선안 접기
        </button>
      )}
    </div>
  );
}
