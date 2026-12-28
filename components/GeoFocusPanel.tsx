"use client";
import ReadingText from './report/ReadingText';
import {activeCitation} from '@/lib/activeCitation';
import {citationActionAnchor} from '@/lib/reportVisuals';
import ReportJumpLink from './report/ReportJumpLink';
import {RoleBox} from './report/ReportRole';
import React,{useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildGeoFocus} from '@/lib/geoFocus';

export default function GeoFocusPanel({report,linkToDetails=false}: {report: MarketingReport;linkToDetails?:boolean}) {
  const focus = buildGeoFocus(report);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  if (!focus) return null;
  const actions=linkToDetails&&report.llmCitationTest?activeCitation(report.llmCitationTest).actionPlan||[]:[];
  const questionText = focus.questions.join('\n');
  async function copyQuestions() {
    try {await navigator.clipboard.writeText(questionText); setCopyState('copied');}
    catch {setCopyState('manual');}
  }
  return <section aria-label="GEO 우선 실행 과제" className="report-geo-focus jm-card mt-6 p-5 md:p-7">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-xs font-bold text-jm-red">GEO ACTION PLAN</p>
        <h3 className="mt-2 text-xl md:text-2xl font-black">AI 답변에 필요한 첫 수정 작업</h3>
        <p className="mt-2 text-sm text-jm-gray leading-6">작업마다 근거와 완료 기준을 확인하세요. 바꿀 문장은 아래 질문별 수정 방법에서 볼 수 있습니다.</p>
      </div>
      {focus.questions.length > 0 && <button type="button" onClick={copyQuestions} className="shrink-0 rounded-full border px-4 py-2 text-sm font-bold" data-hide-on-export>
        {copyState === 'copied' ? '같은 조건으로 사용할 질문을 복사했습니다' : '같은 질문 세트 복사'}
      </button>}
    </div>
    <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-slate-900 p-3 text-center text-xs font-bold text-white" aria-label="실행 과제의 확인 순서"><span>01 관측 근거</span><span>02 실행 제안</span><span>03 완료 확인</span></div>
    <ol className={`mt-4 grid gap-3 ${focus.tasks.length === 3 ? 'md:grid-cols-3' : focus.tasks.length === 2 ? 'md:grid-cols-2' : ''}`}>{focus.tasks.map((task, i) => {
      const actionIndex=task.question?actions.findIndex(action=>action.question===task.question&&action.nextStep===task.nextStep):-1;
      return <li key={task.id} className="min-w-0 rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-black text-white">{i+1}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{task.id==='restore-measurement'?'누락된 AI 응답 다시 확인':task.id==='review-source'?'정보 검토':task.id==='page-readiness'?'구조 보완':'직접 답변'}</span></div>
      <h4 className="mt-4 font-bold leading-6">{task.title}</h4>
      {task.targetUrl && <a className="mt-3 block break-all text-xs text-blue-700 underline" href={task.targetUrl} target="_blank" rel="noopener noreferrer">검토 페이지 열기 ↗</a>}
      <details open className="mt-4 border-t pt-3"><summary className="simple-report-summary cursor-pointer text-xs font-bold"><span>판단 근거와 작업 완료 기준 보기</span></summary><div className="report-role-stack"><RoleBox role="current" label="관측 근거"><p>{task.evidence}</p></RoleBox><RoleBox role="proposal" label="실행 제안">
        {actionIndex>=0?<ReportJumpLink id={citationActionAnchor(actionIndex)}>이 질문에 맞는 수정 방법 열기</ReportJumpLink>
          :linkToDetails&&task.id==='page-readiness'?<ReportJumpLink id="report-page-readiness-priorities">페이지에서 먼저 보강할 항목 열기</ReportJumpLink>
          :<p><ReadingText>{task.nextStep}</ReadingText></p>}
      </RoleBox><RoleBox role="verify" label="완료 확인"><p><ReadingText mode="check">{task.completion}</ReadingText></p></RoleBox></div></details>
    </li>;
    })}</ol>
    {!focus.tasks.length&&<p className="report-empty">우선 작업을 정할 자료가 부족합니다. 질문별 답변과 수정 기준을 확인하세요.</p>}
    {focus.questions.length > 0 && <details open className="mt-4 rounded-xl border p-4 text-sm">
      <summary className="simple-report-summary cursor-pointer font-bold"><span>재사용할 고객 질문 {focus.questions.length}개 보기</span></summary>
      <p className="mt-3 text-xs text-jm-gray leading-6">같은 조건으로 확인하려면 질문 입력란에 한 줄씩 붙여 넣으세요. 상세 결과에서 사용한 AI, 측정 시점, 저장된 답변 사용 여부를 확인할 수 있습니다.</p>
      <textarea aria-label="재사용할 GEO 고객 질문" className="mt-3 min-h-32 w-full rounded-lg border p-3 text-sm leading-6" readOnly value={questionText}/>
    </details>}
    <p role="status" aria-live="polite" className="mt-3 text-xs text-jm-gray">{copyState === 'copied' ? '질문을 한 줄씩 복사했습니다.' : copyState === 'manual' ? '질문 목록을 펼친 뒤 복사할 문구를 선택하세요.' : ''}</p>
  </section>;
}
