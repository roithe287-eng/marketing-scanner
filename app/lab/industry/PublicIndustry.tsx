'use client';
import React, { useEffect, useState } from 'react';
import type { PublicRow } from '@/lib/publicLab';
import { stamp } from '@/lib/lab';
import { Track } from '../Parts';
import { grow, ShareCard } from '../Share';
import ScannerIcon from '@/components/report/ScannerIcon';

export default function PublicIndustry({ rows, at }: { rows: PublicRow[]; at: number }) {
  const [active, choose] = useState(rows.find((r) => r.metrics.length)?.id || rows[0].id);
  const row = rows.find((r) => r.id === active) || rows[0];
  const metrics = row.metrics.slice().sort((a, b) => a.average - b.average);
  useEffect(() => {
    function sync() {
      const hash = location.hash.slice(1);
      if (rows.some((r) => r.id === hash)) choose(hash);
      else choose(rows.find((r) => r.metrics.length)?.id || rows[0].id);
    }
    sync();
    grow('public');
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [rows]);
  return (
    <div className="ml ml-stack ml-industries">
      <header className="ml-intro">
        <h1>업종별 마케팅 공개 리포트</h1>
        <p>최근 90일 · {stamp(at)} 집계 · 한국 시간</p>
      </header>
      <nav className="ml-industry-tabs" aria-label="공개 리포트 업종">
        {rows.map((r) => (
          <a key={r.id} href={'#' + r.id} aria-current={r.id === active ? 'page' : undefined}>
            {r.label}
            <small>
              {r.size === null ? '조회 대기' : r.size ? r.size.toLocaleString('ko-KR') + '곳' : '점검 가이드'}
            </small>
          </a>
        ))}
      </nav>
      <section className="sf-night ml-sparse" aria-live="polite">
        <span className="ml-kicker">{row.label}</span>
        <h3>
          {metrics.length ? (
            <>
              {row.size}곳의 <em>8개 항목 비교</em>
            </>
          ) : (
            row.title
          )}
        </h3>
        <p>
          {metrics.length
            ? '표본 평균이 낮은 순서로 정리했습니다.'
            : row.size === null
              ? '집계 자료를 불러오지 못했습니다. 잠시 후 다시 확인하세요.'
              : '표본 수집 중 · 같은 방식의 진단이 10곳 이상 모이면 점수를 공개합니다.'}
        </p>
      </section>
      {metrics.length > 0 && (
        <>
          <section className="sf-panel ml-card">
            <h3>{row.label} · 진단 점수</h3>
            <div className="ml-legend">
              <span>표본 평균</span>
              <span>상위 10% 기준</span>
            </div>
            {metrics.map((m) => (
              <div className="ml-metric" key={m.label}>
                <b>{m.label}</b>
                <div>
                  <Track value={m.average} />
                  <Track value={m.topTen} color={1} />
                </div>
                <span>{m.average}점</span>
                <strong>{m.topTen}점</strong>
              </div>
            ))}
          </section>
          <ShareCard
            data={{
              title: row.label + ' · 진단 표본',
              metric: row.size + '곳',
              caption: '최근 90일 · 평균이 낮은 네 항목',
              demo: false,
              lines: metrics.slice(0, 4).map((m) => [m.label, m.average]),
              note: stamp(at) + ' 기준 · 업계 전체를 대표하지 않습니다.',
            }}
          />
        </>
      )}
      <section className="sf-panel ml-card">
        <h3>{row.label}에서 먼저 확인할 두 가지</h3>
        <ol className="ml-proposals">
          {row.checks.map((s, i) => (
            <li key={s}>
              <b>0{i + 1}</b>
              {s}
            </li>
          ))}
        </ol>
        <p className="ml-mute">
          자동 분류된 기본 업종에서 같은 방식으로 진단한 호스트·플랫폼 계정별 최신 1건을 최대 2,000곳까지
          집계합니다. 세부 서비스별 별도 표본은 합산하지 않습니다. 상위 10% 기준은 90백분위 점수입니다. 개인용
          비교와 달리 자사도 포함될 수 있으며 업계 전체나 실제 매출을 대표하지 않습니다.
        </p>
      </section>
      <nav className="ml-actions">
        <a className="sf-btn" href="/sample#tool-bench">
          가상 비교 체험
        </a>
        <a className="sf-btn sf-primary" href="/#scanner-start">
          내 사이트 진단하기 <ScannerIcon name="arrow" />
        </a>
      </nav>
    </div>
  );
}
