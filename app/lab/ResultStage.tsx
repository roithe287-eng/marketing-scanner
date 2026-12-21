'use client';
import React, { useEffect, useState } from 'react';
import ScanNotice from '@/components/ScanNotice';
import ScannerIcon from '@/components/report/ScannerIcon';
import { tools, type Tool } from '@/lib/lab';
import '../sample/hub.css';
import '../sample/impact.css';
import './results.css';

// The active report owns a single control across all six tools, including their input forms.
// Standalone tools still own their own control.
export const ReportMotion = React.createContext<boolean | null>(null);
export function useResultMotion(inherited = false) {
  const [paused, pause] = useState(false);
  const [reduced, reduce] = useState(false);
  useEffect(() => {
    if (inherited || typeof window.matchMedia !== 'function') return;
    const pref = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => reduce(pref.matches);
    sync();
    pref.addEventListener('change', sync);
    return () => pref.removeEventListener('change', sync);
  }, [inherited]);
  return { paused: reduced || paused, reduced, toggle: () => pause((v) => !v) };
}
export function MotionControl({ paused, reduced, toggle }: ReturnType<typeof useResultMotion>) {
  return (
    <button
      type="button"
      className="ms-motion"
      aria-label="화면 모션"
      aria-pressed={!paused}
      disabled={reduced}
      title={reduced ? '기기의 동작 줄이기 설정을 따릅니다.' : undefined}
      onClick={toggle}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <path d={paused ? 'M4 2L14 8L4 14Z' : 'M3 2H6V14H3ZM10 2H13V14H10Z'} />
      </svg>
      {reduced ? '동작 줄이기 적용' : paused ? '모션 켜기' : '모션 끄기'}
    </button>
  );
}

const detail = {
  compare: '사이트별 점수와 비교 근거',
  recall: '참여 그룹별 응답과 기억률',
  match: '광고 원문과 도착 페이지 대조 근거',
  health: '진단 이력과 공유 카드',
  bench: '영역별 기준과 점수표',
  report: '진단 세부 내용',
};
export default function ResultStage({
  tool,
  children,
  original,
  example = false,
}: {
  tool: Tool | 'report';
  children: React.ReactNode;
  original?: React.ReactNode;
  example?: boolean;
}) {
  const shared = React.useContext(ReportMotion);
  const motion = useResultMotion(shared !== null);
  const paused = shared ?? motion.paused;
  const icon = tool === 'report' ? 'scan' : tools[tool].icon;
  return (
    <div className="ms-hub ms-results ms-stage" data-motion={paused ? 'off' : 'on'} data-result={tool}>
      {shared === null && (
        <div className="ms-result-tools">
          <strong>
            <ScannerIcon name={icon} size={18} />
            {tool === 'report' ? '업종별 진단' : tools[tool].name} {example ? '예시' : '결과'}
          </strong>
          <MotionControl {...motion} />
        </div>
      )}
      <div className="sv-block" data-scene={tool}>
        {children}
      </div>
      {original && (
        <details className="ms-original">
          <summary>
            <ScannerIcon name={icon} size={21} />
            <span>{detail[tool]}</span>
            <b className="ms-open">원본 보기</b>
            <b className="ms-close">접기</b>
            <ScannerIcon name="chevron" size={17} />
          </summary>
          <div className="ml-content">{original}</div>
        </details>
      )}
      {shared === null && !example && (tool === 'compare' || tool === 'match') && <ScanNotice result />}
    </div>
  );
}
