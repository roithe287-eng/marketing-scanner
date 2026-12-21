'use client';
import ScanNotice from '@/components/ScanNotice';
import React, { useState, useEffect, useRef } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { useAccess } from '@/components/access/useAccess';
import { requestJson } from '@/lib/client/request';
import { accountPlan } from '@/lib/saas/types';
import { isTool, labIds, tools, type Tool } from '@/lib/lab';
import { visitTool } from '@/lib/labClient';
import Compare from './Compare';
import History from './History';
import Match from './Match';
import { Recall } from './Recall';

import type { MarketingReport } from '@/lib/reportSchema';
import { reportCandidates } from '@/lib/reportTools';
import { nextChecks } from '@/lib/nextChecks';
import { SampleScene } from '../sample/SampleImpact';
import { BenchmarkView } from '../sample/BenchmarkDemo';
import ResultStage from './ResultStage';
import './lab.css';

export function useLabAccess() {
  const { access, refresh } = useAccess();
  const [enabled, enable] = useState<readonly Tool[]>(labIds);
  useEffect(() => {
    void requestJson<{ enabled: Tool[] }>('/api/lab', { cache: 'no-store' })
      .then((v) => enable(v.enabled))
      .catch(() => {});
  }, []);
  return { access, enabled, refresh };
}

export function ToolPanel({
  active,
  demo,
  report,
  session,
}: {
  active: Tool;
  demo: boolean;
  report?: MarketingReport;
  session: ReturnType<typeof useLabAccess>;
}) {
  const { access, enabled } = session;
  const live = !demo;
  const internal = access.kind === 'internal' || access.admin;
  const monthly = access.kind === 'account' && accountPlan(access.account) === 'monthly';
  const flags = access.account?.features;
  const permitted =
    internal ||
    (monthly && (active === 'compare' ? flags?.competitor : active === 'match' || flags?.reports));
  const disabled = !enabled.includes(active);
  const waiting = access.kind === 'loading';
  const content =
    active === 'compare' ? (
      <Compare
        demo={demo}
        initialUrl={report?.url}
        report={report}
        suggestions={report ? reportCandidates(report) : undefined}
      />
    ) : active === 'match' ? (
      <Match demo={demo} report={report} initialUrl={report?.url} ocr={!!(internal || flags?.deepdive)} />
    ) : active === 'recall' ? (
      <Recall demo={demo} report={report} disabled={disabled} />
    ) : report && active === 'bench' ? (
      <ResultStage tool="bench">
        <BenchmarkView benchmark={report.industryBenchmark} guides={nextChecks()} scores={report.diagnosis} />
      </ResultStage>
    ) : (
      <History benchmark={active === 'bench'} demo={demo} report={report} />
    );
  return (
    <div
      key={active + String(live) + (active === 'recall' ? '' : String(access.account?.id || ''))}
      className="ml-content"
    >
      {live && disabled && active !== 'recall' ? (
        <p className="ml-tip">도구를 점검 중입니다. 예시 보기는 계속 이용할 수 있습니다.</p>
      ) : live && active !== 'recall' && waiting ? (
        <p className="ml-tip" role="status">
          이용 권한을 확인하고 있습니다.
        </p>
      ) : live && active !== 'recall' && access.kind === 'error' ? (
        <div className="ml-tip" role="alert">
          이용 권한을 확인하지 못했습니다.{' '}
          <button className="sf-btn" type="button" onClick={() => void session.refresh()}>
            권한 다시 확인
          </button>
        </div>
      ) : live && active !== 'recall' && !permitted ? (
        <div className="sf-panel ml-blank">
          <ScannerIcon name="lock" size={29} />
          <h3>{monthly ? '기능 이용 권한을 확인하세요' : '월 이용권으로 확인하세요'}</h3>
          <p>
            {monthly
              ? '계정에 해당 기능이 열려 있지 않습니다.'
              : '월 이용권을 사용 중이라면 승인된 계정으로 로그인하세요.'}
          </p>
          <div className="ml-actions">
            {access.kind !== 'account' && (
              <a className="sf-btn" href="/login">
                로그인
              </a>
            )}
            <a className="sf-btn sf-primary" href={monthly ? '/inquiry' : '/pricing#pricing-plans'}>
              {monthly ? '권한 문의' : '이용권 보기'}
            </a>
          </div>
        </div>
      ) : (
        <>
          {demo && (
            <div className="ml-example">
              <span>가상 사례</span>
              {active === 'compare'
                ? '치과 3곳 · 공개 페이지 비교'
                : active === 'match'
                  ? '화장품 광고 · 상품 상세'
                  : active === 'recall'
                    ? '스킨케어 첫 화면 · 20건 응답'
                    : '뷰티·미용 · 상품 상세'}
            </div>
          )}
          {demo ? (
            <ResultStage tool={active} example original={content}>
              <SampleScene tool={active} />
            </ResultStage>
          ) : (
            content
          )}
        </>
      )}
    </div>
  );
}

export default function Lab() {
  const session = useLabAccess();
  const [active, select] = useState<Tool>('compare'),
    [ready, init] = useState(false);
  const [live, change] = useState(false);
  const last = useRef('');
  const entry = tools[active],
    demo = !live;
  useEffect(() => {
    function sync() {
      const [name, mode] = location.hash.slice(1).split('/');
      const tool = isTool(name) ? name : 'compare';
      select(tool);
      init(true);
      change(mode === 'run' || (tool === 'recall' && mode !== 'example'));
      if (last.current !== tool) {
        visitTool(tool, !last.current && new URL(location.href).searchParams.get('from') === 'share');
        last.current = tool;
      }
    }
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  if (!ready)
    return (
      <p role="status" className="ml-tip">
        진단 도구를 준비하고 있습니다.
      </p>
    );
  return (
    <div className="ml">
      <nav className="ml-tabs" aria-label="진단 도구 선택">
        {labIds.map((id) => (
          <a key={id} aria-current={active === id ? 'page' : undefined} href={'#' + id}>
            <ScannerIcon name={tools[id].icon} size={20} />
            {tools[id].name}
          </a>
        ))}
      </nav>
      <header className="ml-intro">
        <h1>{entry.prompt}</h1>
        <p>{entry.hint}</p>
        <div className="ml-switch">
          <a href={'#' + active + '/example'} aria-current={demo ? 'true' : undefined}>
            예시 보기
          </a>
          <a href={'#' + active + '/run'} aria-current={live ? 'true' : undefined}>
            {active === 'recall'
              ? '무료 테스트'
              : active === 'health' || active === 'bench'
                ? '내 진단 보기'
                : '직접 분석'}
          </a>
        </div>
      </header>
      {live && (active === 'compare' || active === 'match') && <ScanNotice />}
      <ToolPanel active={active} demo={demo} session={session} />
      {live && active !== 'compare' && active !== 'match' && <ScanNotice result />}
      <div className="ml-actions">
        <a className="sf-btn" href={'/sample#tool-' + active}>
          전체 무료 체험
        </a>
        <a className="sf-btn" href="/#scanner-start">
          종합 진단
        </a>
        {active !== 'recall' && (
          <a className="sf-btn sf-primary" href="/lab#recall">
            무료 5초 테스트 <ScannerIcon name="arrow" size={16} />
          </a>
        )}
      </div>
    </div>
  );
}
