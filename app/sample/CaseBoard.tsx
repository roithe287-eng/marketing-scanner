'use client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { tools } from '@/lib/lab';
import { caseInfo, caseIds, type CaseId } from '@/lib/resultCases';
import {
  caseHref,
  sceneName,
  scenes,
  caseHighlights,
  caseResults,
  type Scene,
  type CaseLocation,
} from './cases/results';
import { caseComparison } from './cases/comparison';
import { CaseSector } from './CaseSector';
import { RivalView } from './RivalDemo';
import { CaseRecall } from './FiveSecond';
import { CaseAds } from './AdDemo';
import { CaseTrend } from './TrendDemo';
import { CaseBenchmark } from './BenchmarkDemo';
import { watchSample } from '@/lib/sampleFunnelClient';
import { visitTool } from '@/lib/labClient';
import { grow } from '../lab/Share';
import CaseIndex from './CaseIndex';
import PublicSignal from './PublicSignal';
import type { PublicSample } from '@/lib/samplePublicData';
import './cases.css';

const copy: Record<CaseId, [string, string, string]> = {
  food: [
    '전골 한 팩,',
    '몇 인분일까요?',
    '인분과 구성을 먼저 보여주면 옵션 선택이 쉬워집니다.',
  ],
  beauty: [
    '보습 크림,',
    '내 피부에 맞을까요?',
    '피부 타입과 용량별 차이를 한눈에 보여주세요.',
  ],
  bedding: [
    '사진 속 침구,',
    '어디까지 한 세트죠?',
    '주문 전에 크기와 구성품을 확인할 수 있게 해주세요.',
  ],
  clinic: [
    '첫 방문이라면,',
    '접수는 몇 시까지?',
    '진료 종료와 접수 마감, 예약 확정 시점을 구분해 보세요.',
  ],
  property: [
    '모델하우스,',
    '어디로 가야 하죠?',
    '단지와 모델하우스 주소를 구분하고 방문 예약으로 연결하세요.',
  ],
  b2b: [
    '시제품 견적,',
    '어떤 도면이 필요할까요?',
    '도면 형식과 파일 용량, 필요한 수량을 먼저 안내하세요.',
  ],
};
const headlines: Record<Exclude<Scene, 'report'>, [string, string, string]> = {
  compare: [
    '경쟁사에는 있고,',
    '우리에게 빠진 건?',
    '세 곳을 비교하고 문구를 바꿔 점수 차이를 확인하세요.',
  ],
  recall: [
    '딱 5초 후,',
    '무엇이 남을까요?',
    '수정 전후, 브랜드와 혜택을 기억한 사람 수를 비교하세요.',
  ],
  match: [
    '광고에서 한 약속,',
    '첫 화면에 보이나요?',
    '광고 문구를 눌러 혜택과 조건이 일치하는지 확인하세요.',
  ],
  health: [
    '점수가 바뀐 날,',
    '무엇이 달라졌을까요?',
    '기준일을 골라 네 번의 진단 점수와 수정 내역을 비교하세요.',
  ],
  bench: [
    '같은 업종에서',
    '우리 위치는?',
    '업종 평균과 상위 10%까지 몇 점 남았는지 확인하세요.',
  ],
};
const actions: Record<Scene, string> = {
  report: '내 사이트 진단하기',
  compare: '내 경쟁사 비교하기',
  recall: '무료 테스트 만들기',
  match: '내 광고 대조하기',
  health: '내 진단 이력 보기',
  bench: '내 업종과 비교하기',
};
const sceneIcon = (s: Scene) => (s === 'report' ? 'scan' : tools[s].icon);
function navKeys(e: React.KeyboardEvent<HTMLElement>) {
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const items = Array.from(e.currentTarget.querySelectorAll('a')),
    i = items.indexOf(e.target as HTMLAnchorElement);
  const dest =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? items.length - 1
        : e.key === 'ArrowRight'
          ? (i + 1) % items.length
          : e.key === 'ArrowLeft'
            ? (i + items.length - 1) % items.length
            : -1;
  if (i >= 0 && dest >= 0) {
    e.preventDefault();
    items[dest].focus();
  }
}
export function CasePicker({ id, scene }: { id?: CaseId; scene: Scene }) {
  return (
    <nav id="cs-industries" className="cs-picker" onKeyDown={navKeys} aria-label="커머스와 비커머스 결과 사례">
      {(['commerce', 'service'] as const).map((kind) => (
        <div className="cs-set" key={kind}>
          <span>{kind === 'commerce' ? '커머스' : '비커머스'}</span>
          <div>
            {caseIds
              .filter((k) => caseInfo[k].kind === kind)
              .map((k) => (
                <a
                  key={k}
                  href={caseHref(k, scene)}
                  aria-current={k === id ? 'true' : undefined}
                  title={caseInfo[k].product}
                >
                  <i className="case-photo" data-case={k} aria-hidden="true" />
                  <span>
                    <strong>{caseInfo[k].label}</strong>
                    <small>{caseInfo[k].name}</small>
                  </span>
                </a>
              ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
export function CaseScene({ id, scene }: CaseLocation) {
  switch (scene) {
    case 'report':
      return <CaseSector id={id} />;
    case 'compare':
      return <RivalView data={caseComparison(id)} />;
    case 'recall':
      return <CaseRecall id={id} />;
    case 'match':
      return <CaseAds id={id} />;
    case 'health':
      return <CaseTrend id={id} />;
    case 'bench':
      return <CaseBenchmark id={id} />;
  }
}

function go(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
  });
}
type Props = CaseLocation & {
  paused: boolean;
  toggle: () => void;
  motion: React.ReactNode;
  publicData: PublicSample;
  workshop: React.ReactNode;
};
export default function CaseBoard({
  id,
  scene,
  resultKey,
  motion,
  paused,
  toggle,
  publicData,
  workshop,
}: Props) {
  const pickerButton = useRef<HTMLButtonElement>(null);
  const [picking, setPicking] = useState(false);
  const [expanded, open] = useState(false);
  const [shared, setShared] = useState('');
  const index = scenes.indexOf(scene);
  const meta = caseInfo[id];
  const [lead, focus, note] = scene === 'report' ? copy[id] : headlines[scene];
  const figures = useMemo(() => caseHighlights(id), [id]);
  const results = useMemo(() => caseResults(id), [id]);
  const amount = results.length;
  const selected = resultKey && results.find((row) => row.key === resultKey);
  const permalink = selected ? '#case-' + selected.key : caseHref(id, scene);
  useEffect(() => {
    if (resultKey) go('cs-selected');
    setShared('');
  }, [resultKey]);
  const holder = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const previous = useRef('');
  const currentLink = useRef(permalink);
  useEffect(() => {
    currentLink.current = permalink;
  }, [permalink]);
  const address = caseHref(id, scene);
  useEffect(() => {
    if (location.hash && !location.hash.startsWith('#case-') && location.hash !== '#scanner-start') return;
    if (id !== 'bedding') return watchSample(id);
  }, [id]);
  useEffect(() => {
    if (scene !== 'report' && previous.current !== address) {
      visitTool(scene, false);
      grow('demo');
    }
    if (previous.current && previous.current !== address) {
      if ((shell.current?.getBoundingClientRect().top ?? 0) < -28)
        shell.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      setShared('');
      open(false);
      if (shell.current?.querySelector('.cs-picker')?.contains(document.activeElement)) {
        pickerButton.current?.focus({ preventScroll: true });
      }
      setPicking(false);
    }
    previous.current = address;
  }, [address, scene]);
  useEffect(() => {
    if (!holder.current || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (rows) => rows.forEach((row) => row.target.toggleAttribute('data-in-view', row.isIntersecting)),
      { threshold: 0.1 },
    );
    holder.current.querySelectorAll('.mp-hero,.mp-national,.mp-regions').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  async function share() {
    const link = location.origin + '/sample' + permalink;
    try {
      await navigator.clipboard.writeText(link);
      if (currentLink.current === permalink) setShared('done');
    } catch {
      if (currentLink.current === permalink) setShared(link);
    }
  }
  return (
    <div className="cs-shell" ref={shell}>
      <nav
        className="ms-hubnav"
        aria-label="무료 체험 선택"
        onKeyDown={navKeys}
        style={
          {
            '--ms-active': index,
            '--ms-col': index % 3,
            '--ms-row': Math.floor(index / 3),
          } as React.CSSProperties
        }
      >
        {scenes.map((tool) => (
          <a key={tool} href={caseHref(id, tool)} aria-current={scene === tool ? 'page' : undefined}>
            <ScannerIcon name={sceneIcon(tool)} size={18} />
            {sceneName(tool)}
          </a>
        ))}
      </nav>
      <header className="cs-lead sv-intro" aria-live="polite" key={address}>
        <h1>
          <span>{lead}</span> <em>{focus}</em>
        </h1>
        <p>{note}</p>
      </header>
      <button type="button" ref={pickerButton} className="cs-choose" aria-expanded={picking} aria-controls="cs-industries"
        onClick={() => setPicking(value => !value)}>
        <i className="case-photo" data-case={id} aria-hidden="true"/>
        <span><small>가상 사례</small> {meta.label} · {meta.name}</span>
        <b>{picking ? '접기' : '업종 변경'} <ScannerIcon name="chevron" size={15}/></b>
      </button>
      <CasePicker id={id} scene={scene} />
      <div className="cs-toolbar" id="cs-choices" tabIndex={-1}>
        <div>
          <span className="cs-badge">가상 사례</span>
          <strong>{meta.name}</strong>
          <span>{meta.product}</span>
        </div>
        <div>
          <button type="button" className="cs-see" aria-haspopup="dialog" onClick={() => open(true)}>
            <ScannerIcon name="search" size={15} />
            결과 {amount}개 보기
          </button>
          <button
            type="button"
            title="현재 업종과 도구 링크 복사"
            onClick={share}
            aria-label="현재 사례 링크 복사"
          >
            <ScannerIcon name={shared === 'done' ? 'check' : 'link'} size={15} />
            <span>{shared === 'done' ? '복사 완료' : '링크 복사'}</span>
          </button>
          {motion}
        </div>
      </div>
      {shared && (
        <div className="cs-feedback" role="status">
          {shared === 'done' ? (
            '현재 사례와 진단 탭의 링크를 복사했습니다.'
          ) : (
            <label>
              사례 주소 복사 <input readOnly onFocus={(e) => e.target.select()} value={shared} />
            </label>
          )}
        </div>
      )}
      {expanded && <CaseIndex id={id} close={() => open(false)} />}
      {selected && (
        <aside className="cs-selected" tabIndex={-1} id="cs-selected" aria-label="선택한 결과">
          <div>
            <span>
              {meta.label} · {sceneName(scene)} · {selected.scope}
            </span>
            <strong>
              {selected.title} <b data-tone={selected.tone}>{selected.value}</b>
            </strong>
            <p>{selected.note}</p>
          </div>
          <a href={address} aria-label="선택한 결과 닫기" className="cs-x">
            ×
          </a>
        </aside>
      )}
      <div className="sf-main ml ms-stage cs-showcase">
        <div className="sv-block" data-scene={scene} key={address}>
          <CaseScene id={id} scene={scene} />
        </div>
        <div className="cs-apply">
          <span>가상 사례입니다. 내 URL로 진단하면 실제 분석값이 표시됩니다.</span>
          <a
            className="sf-btn sf-primary"
            href={
              scene === 'report'
                ? '/#scanner-start'
                : scene === 'recall'
                  ? '#tool-recall/run'
                  : '/lab#' + scene + '/run'
            }
          >
            {actions[scene]}
            <ScannerIcon name="arrow" size={17} />
          </a>
        </div>
      </div>
      <section className="cs-recap" aria-label="여섯 진단 요약">
        <div>
          <h2>{meta.name} 진단 요약</h2>
          <span>가상 사례 · 처음 열었을 때의 결과</span>
        </div>
        <nav onKeyDown={navKeys} aria-label="진단 결과 요약으로 이동">
          {scenes.map((s) => (
            <a
              key={s}
              href={caseHref(id, s)}
              aria-current={scene === s ? 'page' : undefined}
              onClick={() => {
                if (scene === s) shell.current?.scrollIntoView({ block: 'start' });
              }}
            >
              <span>
                <ScannerIcon name={sceneIcon(s)} size={16} />
                {sceneName(s)}
              </span>
              <small>{figures[s].title}</small>
              <strong>{figures[s].value}</strong>
              <small>{figures[s].hint}</small>
            </a>
          ))}
        </nav>
      </section>
      <details className="cs-workshop" key={id}>
        <summary>
          <span>
            <ScannerIcon name="send" size={20} /> {id === 'bedding' ? '교육 사례로 ' : ''}페이지 수정·담당자
            요청서 실습
          </span>
          <ScannerIcon name="down" size={18} />
        </summary>
        <p>
          실습용 페이지에 수정안을 적용하고, 수정 전후 40개 점검 결과와 담당자별 요청서를 확인하세요. 실습
          결과는 위 진단과 별도로 계산됩니다.
        </p>
        {workshop}
      </details>
      <div className="cs-more">
        <a href="#report">
          기존 진단 예시 보기 <ScannerIcon name="arrow" size={16} />
        </a>
        <a href="#education">
          교육 업종 예시 <ScannerIcon name="arrow" size={16} />
        </a>
        <button type="button" onClick={() => go('mp-source')}>
          공공데이터 대조 <ScannerIcon name="down" size={16} />
        </button>
      </div>
      <div className="mss-experience" ref={holder} data-motion={paused ? 'off' : 'on'}>
        <PublicSignal
          embedded
          data={publicData}
          go={(target) => go(target === 'mss-options' ? 'cs-choices' : target)}
          paused={paused}
          toggle={toggle}
          onExample={(k) => {
            location.hash = '#' + k;
          }}
        />
      </div>
    </div>
  );
}
