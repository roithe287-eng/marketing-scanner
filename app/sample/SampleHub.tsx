'use client';

import React, { useEffect, useRef, useState } from 'react';
import { tools, labIds, isTool, type Tool } from '@/lib/lab';
import { visitTool } from '@/lib/labClient';
import ScannerIcon from '@/components/report/ScannerIcon';
import Compare from '../lab/Compare';
import Match from '../lab/Match';
import History from '../lab/History';
import { Recall } from '../lab/Recall';
import { grow } from '../lab/Share';
import SampleExperience from './SampleExperience';
import '../../components/report/scanner-frame.css';
import '../lab/lab.css';
import './hub.css';
import './impact.css';
import CaseBoard from './CaseBoard';
import { caseHref, firstCase, parseCaseHash, type CaseLocation } from './cases/results';
import SampleImpact, { StoryIntro } from './SampleImpact';

const choices = ['report', ...labIds] as const;
type Scene = (typeof choices)[number];
const nameOf = (id: Scene) => (id === 'report' ? '업종별 진단' : tools[id].name);
const linkTo = (id: Scene) => (id === 'report' ? '#report' : '#tool-' + id);

function Original({ tool }: { tool: Tool }) {
  if (tool === 'compare') return <Compare demo />;
  if (tool === 'match') return <Match demo ocr={false} />;
  if (tool === 'recall') return <Recall demo />;
  return <History demo benchmark={tool === 'bench'} />;
}

function Controls({ paused, toggle }: { paused: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className="ms-motion"
      onClick={toggle}
      title={paused ? '모션 켜기' : '모션 끄기'}
      aria-label="화면 모션"
      aria-pressed={!paused}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
        <path d={paused ? 'M4 2L14 8L4 14Z' : 'M3 2H6V14H3ZM10 2H13V14H10Z'} />
      </svg>
      {paused ? '모션 켜기' : '모션 끄기'}
    </button>
  );
}

export default function SampleHub(
  props: Pick<React.ComponentProps<typeof SampleExperience>, 'reports' | 'examples' | 'publicData'>,
) {
  const [active, select] = useState<Tool | null>(null),
    [live, mode] = useState(false);
  const [study, setStudy] = useState<CaseLocation | null>(firstCase);
  const [paused, pause] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const prior = useRef('');
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => pause(preference.matches);
    syncMotion();
    preference.addEventListener('change', syncMotion);
    function sync() {
      const h = location.hash,
        tool = h.split('/')[0].slice(6);
      if (h !== '#mss-plans') setStudy(parseCaseHash(h));
      const next = h.startsWith('#tool-') && isTool(tool) ? tool : null;
      select(next);
      mode(h === '#tool-recall/run');
      if (next && prior.current !== h) {
        visitTool(next, false);
        if (h !== '#tool-recall/run') grow('demo');
      }
      if (next || h === '#report') root.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      prior.current = h;
    }
    sync();
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      preference.removeEventListener('change', syncMotion);
    };
  }, []);
  const scene = active || 'report';
  const index = choices.indexOf(scene);
  const prev = choices[(index + choices.length - 1) % choices.length];
  const next = choices[(index + 1) % choices.length];
  const toggle = () => pause((v) => !v);
  const motion = <Controls paused={paused} toggle={toggle} />;
  if (study) {
    return (
      <div className="ms-hub" ref={root} data-motion={paused ? 'off' : 'on'} data-active={study.scene}>
        <CaseBoard
          {...study}
          paused={paused}
          toggle={toggle}
          motion={motion}
          publicData={props.publicData}
          workshop={
            <SampleExperience
              {...props}
              paused={paused}
              toggle={toggle}
              motionControl={null}
              workshopFor={study.id === 'bedding' ? 'education' : study.id}
            />
          }
        />
      </div>
    );
  }
  return (
    <div className="ms-hub" ref={root} data-motion={paused ? 'off' : 'on'} data-active={scene}>
      <nav
        aria-label="무료 체험 선택"
        className="ms-hubnav"
        style={
          {
            '--ms-active': index,
            '--ms-col': index % 3,
            '--ms-row': Math.floor(index / 3),
          } as React.CSSProperties
        }
        onKeyDown={(e) => {
          const items = Array.from(e.currentTarget.querySelectorAll('a'));
          const position = items.indexOf(e.target as HTMLAnchorElement);
          if (position < 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
          const offset = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          const target =
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? items.length - 1
                : offset
                  ? (position + offset + items.length) % items.length
                  : -1;
          if (target >= 0) {
            e.preventDefault();
            items[target].focus();
          }
        }}
      >
        {choices.map((id) => (
          <a
            key={id}
            href={linkTo(id)}
            aria-current={scene === id ? 'page' : undefined}
            onClick={() => {
              if (location.hash === linkTo(id))
                root.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
            }}
          >
            <ScannerIcon name={id === 'report' ? 'scan' : tools[id].icon} size={18} />
            {nameOf(id)}
          </a>
        ))}
      </nav>
      <a className="cs-switch" href={caseHref(active === 'compare' ? 'clinic' : 'beauty', scene)}>
        커머스·비커머스 6개 업종으로 보기 <ScannerIcon name="arrow" size={15} />
      </a>
      <div hidden={!!active}>
        <SampleExperience
          {...props}
          visible={!active}
          paused={paused}
          toggle={toggle}
          motionControl={motion}
        />
      </div>
      {active && (
        <div className="sf-main ml ms-stage" key={active}>
          <header className="ml-intro">
            {live ? (
              <>
                <h1>{tools[active].prompt}</h1>
                <p>{tools[active].hint}</p>
              </>
            ) : (
              <>
                <StoryIntro tool={active} />
                {motion}
              </>
            )}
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
          {live ? (
            <div className="ml-content">
              <Recall demo={false} />
            </div>
          ) : (
            <SampleImpact tool={active}>
              <Original tool={active} />
            </SampleImpact>
          )}
        </div>
      )}
      <nav className="ms-pager" aria-label="체험 이동">
        <a href={linkTo(prev)} aria-label={'이전 · ' + nameOf(prev)}>
          <ScannerIcon name="arrow" size={17} />
          <span>{nameOf(prev)}</span>
        </a>
        <div aria-label={'전체 ' + choices.length + '개 중 ' + (index + 1) + '번째'}>
          {choices.map((id) => (
            <a
              key={id}
              href={linkTo(id)}
              title={nameOf(id)}
              aria-label={nameOf(id)}
              aria-current={scene === id ? 'step' : undefined}
            />
          ))}
        </div>
        <a href={linkTo(next)} aria-label={'다음 · ' + nameOf(next)}>
          <span>{nameOf(next)}</span>
          <ScannerIcon name="arrow" size={17} />
        </a>
      </nav>
    </div>
  );
}
