'use client';
import React, { useEffect, useRef, useState } from 'react';
import { tools, labIds, isTool, type Tool } from '@/lib/lab';
import { visitTool } from '@/lib/labClient';
import ScannerIcon from '@/components/report/ScannerIcon';
import Compare from '../lab/Compare';
import Match from '../lab/Match';
import History from '../lab/History';
import { Recall } from '../lab/Recall';
import { SamplePhoto } from '../lab/SampleScenes';
import { grow } from '../lab/Share';
import SampleExperience from './SampleExperience';
import '../../components/report/scanner-frame.css';
import '../lab/lab.css';
import './hub.css';
import SampleImpact, {demoIntro} from './SampleImpact';
import './impact.css';

const sampleNames: Record<Tool, string> = {
  compare: '해온치과 · 치과 3곳 비교',
  recall: '온결 수분 크림 · 응답 20건',
  match: '온결 스토어 · 광고 문구 4개',
  health: '온결 스토어 · 7일간 4회 진단',
  bench: '온결 스토어 · 동종 사이트 124곳',
};
const choices = ['report', ...labIds] as const;
export default function SampleHub(props: React.ComponentProps<typeof SampleExperience>) {
  const [active, select] = useState<Tool | null>(null),
    [live, mode] = useState(false);
  const [last, remember] = useState('#report');
  const root = useRef<HTMLDivElement>(null);
  const prior = useRef('');
  useEffect(() => {
    function sync() {
      const h = location.hash,
        tool = h.split('/')[0].slice(6);
      const next = h.startsWith('#tool-') && isTool(tool) ? tool : null;
      select(next);
      mode(h === '#tool-recall/run');
      if (!next && h !== '#report') remember(h || '#report');
      if (next && prior.current !== h) {
        visitTool(next, false);
        if (h !== '#tool-recall/run') grow('demo');
      }
      if (next || h === '#report') root.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      prior.current = h;
    }
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const next = active ? labIds[labIds.indexOf(active) + 1] : null;
  return (
    <div className="ms-hub" ref={root}>
      <nav aria-label="무료 체험 선택" className="ms-hubnav">
        {choices.map((id) => (
          <a
            key={id}
            href={id === 'report' ? last : '#tool-' + id}
            aria-current={(active || 'report') === id ? 'page' : undefined}
            onClick={() => {
              if (!active && id !== 'report')
                remember(location.hash.startsWith('#') ? location.hash : '#report');
            }}
          >
            <ScannerIcon name={id === 'report' ? 'scan' : tools[id].icon} size={18} />
            {id === 'report' ? '업종별 진단' : tools[id].name}
          </a>
        ))}
      </nav>
      <div hidden={!!active}>
        <SampleExperience {...props} visible={!active} />
      </div>
      {active && (
        <div className="sf-main ml ms-stage" key={active}>
          <header className="ml-intro">
            <h1>{live ? tools[active].prompt : demoIntro[active][0]}</h1>
            <p>{live ? tools[active].hint : demoIntro[active][1]}</p>
            {active === 'recall' && (
              <div className="ml-switch">
                <a href="#tool-recall" aria-current={!live ? 'page' : undefined}>
                  예시 보기
                </a>
                <a href="#tool-recall/run" aria-current={live ? 'page' : undefined}>
                  무료 테스트
                </a>
              </div>
            )}
          </header>
          {!live && (
            <div className="ms-context">
              <SamplePhoto clinic={active === 'compare'} />
              <b>{sampleNames[active]}</b>
              <span>가상 사례</span>
            </div>
          )}
          {!live && <>
            <SampleImpact tool={active}/>
            <h2 className="sv-evidence">{tools[active].name} · 원본 분석 결과</h2>
          </>}
          <div className="ml-content" data-demo={live ? undefined : active} key={String(live)}>
            {active === 'compare' ? (
              <Compare demo />
            ) : active === 'match' ? (
              <Match demo ocr={false} />
            ) : active === 'recall' ? (
              <Recall demo={!live} />
            ) : (
              <History demo benchmark={active === 'bench'} />
            )}
          </div>
          <nav className="ml-actions" aria-label="체험 이동">
            <a className="sf-btn" href={last}>
              업종별 진단
            </a>
            {next && (
              <a className="sf-btn" href={'#tool-' + next}>
                다음 · {tools[next].name}
                <ScannerIcon name="arrow" size={16} />
              </a>
            )}
            <a
              className="sf-btn sf-primary"
              href={active === 'recall' ? '#tool-recall' + (live ? '' : '/run') : '/lab#' + active + '/run'}
            >
              {active === 'recall' ? (live ? '응답 예시 보기' : '무료로 테스트 만들기') : '내 사이트로 확인'}
            </a>
          </nav>
        </div>
      )}
    </div>
  );
}
