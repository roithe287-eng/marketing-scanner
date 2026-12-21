'use client';
import React, { useState } from 'react';
import { websiteDisplay } from '@/lib/websiteDisplay';
import { tools, labIds, type Tool } from '@/lib/lab';
import type { MarketingReport } from '@/lib/reportSchema';
import { ToolPanel, useLabAccess } from '@/app/lab/Lab';
import ResultStage, { ReportMotion, MotionControl, useResultMotion } from '@/app/lab/ResultStage';
import SectorView from '@/app/sample/SectorView';
import ScannerIcon from './ScannerIcon';
import './scanner-frame.css';
import './live-report.css';

const choices = ['report', ...labIds] as const;
type Scene = (typeof choices)[number];
const label = (id: Scene) => (id === 'report' ? '업종별 진단' : tools[id].name);
const reportHints: Record<Tool, string> = {
  compare: '진단 때 수집한 문구를 비교해 보세요. 새로 비교할 때는 경쟁사를 두 곳까지 선택할 수 있습니다.',
  recall: '첫 화면 문구를 5초 동안 미리 보세요. 기억률은 실제 응답이 모이면 표시됩니다.',
  match: '광고 문구를 입력하면 도착 페이지에서 같은 혜택과 조건을 찾을 수 있습니다.',
  health: '이번 진단 점수를 확인하세요. 같은 주소와 기준으로 진단한 기록이 두 건 이상이면 변화도 볼 수 있습니다.',
  bench: '같은 기준으로 진단한 동종 사이트가 10곳 이상이고 점수를 대조할 수 있을 때 표본 평균과 90백분위를 표시합니다.',
};

// Mount once, after a deliberate tab change. Keep drafts and completed results across tab switches.
function OpenTools({ active, visited, report }: { active: Scene; visited: Tool[]; report: MarketingReport }) {
  const session = useLabAccess();
  return (
    <>
      {visited.map((tool) => (
        <div key={tool} hidden={active !== tool}>
          <div className="ms-report-intro">
            <h2>{tools[tool].prompt}</h2>
            <p>{reportHints[tool]}</p>
          </div>
          <ToolPanel active={tool} demo={false} session={session} report={report} />
        </div>
      ))}
    </>
  );
}

export default function LiveReportTools({ report }: { report: MarketingReport }) {
  const [active, set] = useState<Scene>('report');
  const [visited, remember] = useState<Tool[]>([]);
  const index = choices.indexOf(active);
  const motion = useResultMotion();
  const host = React.useMemo(() => {
    try {
      const url = new URL(report.url);
      return websiteDisplay(url, report.pageEvidence?.title, report.meta?.siteName).host.replace(/^www\./i, '');
    } catch {
      return '';
    }
  }, [report.url, report.pageEvidence?.title, report.meta?.siteName]);

  const show = (id: Scene) => {
    if (id !== 'report') remember((old) => (old.includes(id) ? old : [...old, id]));
    set(id);
  };
  return (
    <section
      id="report-tools"
      className="ms-report-tools sf-main ml ms-stage ms-hub"
      data-motion={motion.paused ? 'off' : 'on'}
      data-active={active}
      data-hide-on-export=""
      aria-label="내 진단 도구"
    >
      <nav
        className="ms-hubnav"
        aria-label="진단 결과 선택"
        style={
          {
            '--ms-active': index,
            '--ms-col': index % 3,
            '--ms-row': Math.floor(index / 3),
          } as React.CSSProperties
        }
        onKeyDown={(e) => {
          if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
          const items = Array.from(e.currentTarget.querySelectorAll('button'));
          const pos = items.indexOf(e.target as HTMLButtonElement);
          if (pos < 0) return;
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            // On mobile the six tools form two rows, one button above the other.
            if (items[0].offsetTop === items[3].offsetTop) return;
            e.preventDefault();
            items[(pos + 3) % items.length].focus();
            return;
          }
          const next =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? items.length - 1
                : e.key === 'ArrowRight'
                  ? (pos + 1) % items.length
                  : e.key === 'ArrowLeft'
                    ? (pos + items.length - 1) % items.length
                    : -1;
          if (next < 0) return;
          e.preventDefault();
          items[next].focus();
        }}
      >
        {choices.map((id) => (
          <button
            key={id}
            type="button"
            aria-current={active === id ? 'true' : undefined}
            aria-pressed={active === id}
            onClick={() => show(id)}
          >
            <ScannerIcon name={id === 'report' ? 'scan' : tools[id].icon} size={18} />
            {label(id)}
          </button>
        ))}
      </nav>
      <div className="ms-live-line">
        <div aria-live="polite">
          <b>{label(active)}</b>
          {host && <span dir="ltr">{host}</span>}
        </div>
        <MotionControl {...motion} />
      </div>
      <ReportMotion.Provider value={motion.paused}>
        <div hidden={active !== 'report'}>
          <ResultStage tool="report">
            <SectorView report={report} />
          </ResultStage>
        </div>
        {visited.length > 0 && <OpenTools active={active} visited={visited} report={report} />}
      </ReportMotion.Provider>
    </section>
  );
}
