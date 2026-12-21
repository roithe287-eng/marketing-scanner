'use client';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { caseIds, caseInfo, type CaseId } from '@/lib/resultCases';
import ScannerIcon from '@/components/report/ScannerIcon';
import { caseResults, sceneName, scenes, filterResults, type CaseFilter, type Scene } from './cases/results';

const perPage = 8;
export default function CaseIndex({ id, close }: { id: CaseId; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [query, search] = useState('');
  const [site, choose] = useState<CaseFilter>(id);
  const [tool, select] = useState<Scene | 'all'>('all');
  const [page, turn] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const records = useMemo(() => caseIds.flatMap(caseResults), []);
  const universe = useMemo(() => filterResults(records, query, 'all', site), [records, site, query]);
  const filtered = tool === 'all' ? universe : universe.filter((r) => r.scene === tool);
  const pages = Math.ceil(filtered.length / perPage);
  useEffect(() => {
    const dialog = box.current!;
    const prior = document.body.style.overflow;
    const active = document.activeElement;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = prior;
      if (active instanceof HTMLElement) active.focus({ preventScroll: true });
    };
  }, []);
  function reset() {
    turn(0);
    if (list.current) list.current.scrollTop = 0;
  }
  function go(p: number) {
    turn(p);
    if (list.current) list.current.scrollTop = 0;
  }
  return (
    <dialog
      ref={box}
      aria-labelledby={heading}
      className="cs-index"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === box.current) close();
      }}
    >
      <div className="cs-index-inner">
        <div className="cs-index-head">
          <div>
            <h2 id={heading}>결과 찾아보기</h2>
            <p>가상 사례 6개 · 전체 {records.length.toLocaleString('ko-KR')}개 결과값</p>
          </div>
          <button className="cs-x" type="button" onClick={close} aria-label="결과 탐색 닫기">
            ×
          </button>
        </div>
        <div className="cs-search">
          <select
            value={site}
            onChange={(e) => {
              choose(e.target.value as CaseFilter);
              reset();
            }}
            aria-label="결과 업종"
          >
            <option value="all">전체 업종</option>
            <option value="commerce">커머스</option>
            <option value="service">비커머스</option>
            {caseIds.map((k) => (
              <option key={k} value={k}>
                {caseInfo[k].label}
              </option>
            ))}
          </select>
          <label>
            <ScannerIcon name="search" size={18} />
            <input
              type="search"
              aria-label="결과 검색"
              placeholder="예) 배송비"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                reset();
              }}
            />
          </label>
        </div>
        <div className="cs-filters" role="group" aria-label="진단별 결과">
          {(['all', ...scenes] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tool === k}
              onClick={() => {
                select(k);
                reset();
              }}
            >
              {k === 'all' ? '전체' : sceneName(k)}{' '}
              <b>
                {(k === 'all'
                  ? universe.length
                  : universe.filter((r) => r.scene === k).length
                ).toLocaleString('ko-KR')}
              </b>
            </button>
          ))}
        </div>
        <div className="cs-list" ref={list} tabIndex={0} aria-label="검색된 결과값">
          {filtered.slice(page * perPage, (page + 1) * perPage).map((row) => (
            <a
              key={row.key}
              href={'#case-' + row.key}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                close();
                if (location.hash === '#case-' + row.key)
                  requestAnimationFrame(() => document.getElementById('cs-selected')?.focus());
              }}
            >
              <div>
                <span>
                  {caseInfo[row.id].label} · {sceneName(row.scene)} · {row.scope}
                </span>
                <strong>{row.title}</strong>
                <p>{row.note}</p>
              </div>
              <b data-tone={row.tone}>{row.value}</b>
              <ScannerIcon name="arrow" size={16} />
            </a>
          ))}
          {!filtered.length && (
            <div className="cs-empty">
              <strong>이 조건에 맞는 결과가 없습니다.</strong>
              <button
                type="button"
                onClick={() => {
                  search('');
                  select('all');
                  choose('all');
                  reset();
                }}
              >
                전체 결과 보기
              </button>
            </div>
          )}
        </div>
        <div className="cs-pages">
          <span role="status">
            {filtered.length.toLocaleString('ko-KR')}개 결과
            {filtered.length ? ' · ' + (page + 1) + ' / ' + pages + '쪽' : ''}
          </span>
          <button type="button" disabled={!page} onClick={() => go(page - 1)}>
            이전
          </button>
          <button type="button" disabled={page + 1 >= pages} onClick={() => go(page + 1)}>
            다음
          </button>
        </div>
      </div>
    </dialog>
  );
}
