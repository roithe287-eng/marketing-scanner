'use client';

import React from 'react';
import { tools, type Tool } from '@/lib/lab';
import ScannerIcon from '@/components/report/ScannerIcon';
import RivalDemo from './RivalDemo';
import AdDemo from './AdDemo';
import FiveSecond from './FiveSecond';
import TrendDemo from './TrendDemo';
import BenchmarkDemo from './BenchmarkDemo';

// Keep the explanation outside each visualization so it stays visible as the example changes.
const stories = {
  compare: {
    lead: '다른 두 치과에는 있는',
    focus: '예약 동선',
    end: '이 보이나요?',
    hint: '세 치과의 첫 화면을 비교하고, 우리 페이지에 빠진 단서를 채워 보세요.',
    context: '해온치과 · 치과 3곳 비교',
    evidence: '세 치과의 영역별 레이더와 진단 근거',
    action: '경쟁사와 비교하기',
    Scene: RivalDemo,
  },
  recall: {
    lead: '딱 5초, 고객은',
    focus: '무엇을 기억할까요?',
    end: '',
    hint: '같은 크림을 소개한 두 화면에서 브랜드와 혜택이 얼마나 기억에 남았는지 확인하세요.',
    context: '온결 수분 크림 · 응답 20건',
    evidence: '그룹별 응답과 기억률 원본',
    action: '무료 테스트 만들기',
    Scene: FiveSecond,
  },
  match: {
    lead: '광고의 ‘30% 할인’,',
    focus: '결제 조건',
    end: '도 같을까요?',
    hint: '광고에서 약속한 혜택과 상품 페이지의 조건을 맞춰 보세요.',
    context: '온결 스토어 · 광고 문구 4개',
    evidence: '광고 원문과 상품 페이지 대조 근거',
    action: '내 광고 대조하기',
    Scene: AdDemo,
  },
  health: {
    lead: '총점은 올랐는데,',
    focus: '어디가 약해졌을까요?',
    end: '',
    hint: '네 번의 진단을 따라가며 총점에 가려진 변화를 찾아보세요.',
    context: '온결 스토어 · 7일간 4회 진단',
    evidence: '기준일별 점수와 항목별 진단 이력',
    action: '내 사이트 변화 보기',
    Scene: TrendDemo,
  },
  bench: {
    lead: '같은 업종에서',
    focus: '가장 큰 격차',
    end: '는 어디일까요?',
    hint: '동종 사이트 124곳의 평균과 상위권 기준을 오가며 먼저 고칠 곳을 정해 보세요.',
    context: '온결 스토어 · 뷰티·미용',
    evidence: '8개 영역의 업종별 기준과 점수표',
    action: '내 업종과 비교하기',
    Scene: BenchmarkDemo,
  },
} as const;

export function StoryIntro({ tool }: { tool: Tool }) {
  const { lead, focus, end, hint, context } = stories[tool];
  return (
    <>
      <h1>
        <span>{lead}</span>{' '}
        <span>
          <em>{focus}</em>
          {end}
        </span>
      </h1>
      <p>{hint}</p>
      <div className="ms-context">
        <i className="mss-photo" data-site={tool === 'compare' ? 'clinic' : 'beauty'} aria-hidden="true" />
        <b>{context}</b>
        <span>가상 사례</span>
      </div>
    </>
  );
}

export function SampleScene({tool}:{tool:Tool}) {
  const Scene=stories[tool].Scene;
  return <Scene/>;
}

export default function SampleImpact({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  const { Scene, action, evidence } = stories[tool];
  return (
    <>
      <div className="sv-block" data-scene={tool}>
        <Scene />
      </div>
      <details className="ms-original">
        <summary>
          <ScannerIcon name={tools[tool].icon} size={21} />
          <span>{evidence}</span>
          <b className="ms-open">원본 보기</b>
          <b className="ms-close">접기</b>
          <ScannerIcon name="chevron" size={17} />
        </summary>
        <div className="ml-content" data-demo={tool}>
          {children}
        </div>
      </details>
      <div className="ms-apply">
        <span>직접 확인해 보세요</span>
        <a href={tool === 'recall' ? '#tool-recall/run' : '/lab#' + tool + '/run'}>
          {action}
          <ScannerIcon name="arrow" size={18} />
        </a>
      </div>
    </>
  );
}
