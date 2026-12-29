"use client";
import ReadingText from './report/ReadingText';
import {ReadingToggle} from './ReadingDisclosure';
import {CompactText} from './report/ReportVisualSummary';
import {activeCitation} from '@/lib/activeCitation';

import {RoleBox} from './report/ReportRole';
import React, { memo, useEffect, useMemo, useState } from 'react';
import {ObservationOverview,QuestionMatrix} from './visuals/ObservationVisuals';
import type { LlmCitationQuestionResult, LlmCitationTest } from '@/lib/reportSchema';
import { safeHttpUrl } from '@/lib/citationMeasurement';
import CitationFailureSummary from './CitationFailureSummary';
import {citationNextAction} from '@/lib/reportNextAction';
import {buildObservationVisual,citationActionAnchor,observationQuestionAnchor,observationCell,observationStates} from '@/lib/reportVisuals';
import ReportJumpLink from './report/ReportJumpLink';

const seoulTime=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'});
function readingTime(value?:string) {
  return value&&Number.isFinite(Date.parse(value))?`${seoulTime.format(new Date(value))} (한국시간)`:value;
}

const actionLabels = {review_cited:'인용 페이지 검토',improve_candidate:'입력 페이지 개선 검토',research_page:'관련 페이지 탐색·신규 검토',retry:'재측정 필요'};
const questionTypes = {brand:'브랜드',industry:'업종',service:'서비스',local:'지역'};
function AnswerRecord({row, multiple, index, modern, cached}:{modern:boolean;cached:boolean;row:LlmCitationQuestionResult;multiple:boolean;index:number}) {
  const answer = row.responseText || row.responseSnippet;
  const sources = (row.sources ?? []).flatMap(source => {
    const href = safeHttpUrl(source.url);
    return href ? [{...source, href}] : [];
  });
  const metadata = [modern?'OpenAI API':undefined,row.model,
    modern?(row.searchUsed===true?'웹 검색 사용':row.searchUsed===false?'웹 검색 완료 기록 없음':'웹 검색 미확인'):undefined,
    modern?'검색 지역 미지정':undefined,readingTime(row.measuredAt)||(modern?'시각 미기록':undefined),
    cached?'저장된 답변 재사용':undefined, row.durationMs == null ? undefined : `${(row.durationMs/1000).toFixed(1)}초`].filter(Boolean);
  return <section className="citation-record">
    <h5>{multiple && `기록 ${index + 1} · `}{row.responseText ? 'AI 답변 원문' : row.responseSnippet ? '저장된 답변 발췌 보기' : 'AI 답변'}</h5>
    {answer ? <blockquote className="citation-answer">{answer}</blockquote> : <p className="citation-note">이 질문에서 받은 AI 답변이 없습니다.</p>}
    {metadata.length > 0 && <p className="citation-meta">{metadata.join(' · ')}</p>}
    {row.errorMessage && <p className="citation-note">{row.errorMessage}</p>}
    {row.errorAction && <p className="citation-note"><ReadingText>{row.errorAction}</ReadingText></p>}
    {row.diagnosticId && <p className="citation-meta">오류 번호 {row.diagnosticId}{row.httpStatus && ` · HTTP ${row.httpStatus}`}{row.providerCode && ` · ${row.providerCode}`}</p>}
    <h5>답변 출처</h5>
    {sources.length ? <ul className="citation-sources">{sources.map((source,i)=><li key={source.href + i}>
      <span>{source.ownership === 'own' ? '자사 출처' : source.ownership === 'external' ? '외부 출처' : '도메인 확인 필요'}</span>
      <a href={source.href} target="_blank" rel="noopener noreferrer">{source.title || source.href}{source.title && <small>{new URL(source.href).host}</small>}</a>
    </li>)}</ul> : <p className="citation-note">이 답변에서 열 수 있는 출처 링크를 찾지 못했습니다.</p>}
  </section>;
}

function LlmCitationCard({citation:storedCitation,showActionPlan=true}:{citation?:LlmCitationTest|null;showActionPlan?:boolean}) {
  const [selectedQuestion,setSelectedQuestion]=useState<string|null|undefined>(undefined);
  const citation=useMemo(()=>storedCitation?activeCitation(storedCitation):null,[storedCitation]);
  const observation=useMemo(()=>buildObservationVisual(citation),[citation]);
  useEffect(()=>{
    const selectQuestion=(event:Event)=>{
      const id=(event as CustomEvent<{id:string}>).detail?.id;
      const match=observation?.questions.find(q=>observationQuestionAnchor(q.id)===id);
      if(!match||!id)return;
      setSelectedQuestion(match.question);
    };
    document.addEventListener('report:reveal',selectQuestion);
    return()=>document.removeEventListener('report:reveal',selectQuestion);
  },[observation]);
  if(!citation?.results.length)return null;
  const modern=!!observation;
  const selected=selectedQuestion===null?null:observation?.questions.find(q=>q.question===selectedQuestion)?.question||observation?.questions[0]?.question||null;
  const groups = observation
    ? observation.questions.map(q=>({id:observationQuestionAnchor(q.id),number:q.id,question:q.question,rows:q.cells.chatgpt.rows}))
    : citation.results.map((row,i)=>({id:undefined,number:i+1,question:row.question,rows:[row]}));
  return <section className="report-geo-observations jm-card p-5 md:p-8" aria-label="AI 답변과 출처 관측">
    <p className="text-xs font-bold text-jm-red">GEO · 브랜드 언급과 출처 인용</p>
    <h3 className="text-2xl font-black mt-2">AI가 실제로 답한 내용</h3>
    <p className="mt-3 text-sm text-jm-charcoal leading-7">{modern?'답변 본문에 업체명이 나오면 언급으로 셉니다. 홈페이지가 출처로 연결됐는지는 따로 확인하세요.':'이 보고서는 AI 답변에 브랜드가 언급됐는지 측정했습니다. 당시에는 자사 URL 인용을 측정하지 않았습니다.'}</p>
    {modern ? <ObservationOverview citation={citation}/> : <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5">
      {[
        ['브랜드 언급률',`${citation.citationRate}% (구버전)`],
        ['자사 출처 인용률','미측정'],
        ['측정 실패·미설정','구분되지 않음'],
      ].map(([label,value]) => <div key={label} className="rounded-2xl bg-neutral-50 border p-4"><p className="text-sm text-jm-gray">{label}</p><p className="text-2xl font-black mt-2">{value}</p></div>)}
    </div>}
    {modern && <details className="report-text-detail mb-5"><summary className="report-caption-fold"><span>비율 계산 기준과 측정일</span><ReadingToggle variant="report"/></summary><div className="text-xs text-jm-gray leading-6">
      <p>정상 답변 {citation.validTests}건 · 검색 출처 판정 {citation.citationValidTests}건. 실패·검색 미확인 응답은 인용률 분모에서 제외합니다.</p>
      <p>관측 날짜 {readingTime(citation.measuredAt)||'기록 없음'}{citation.questionSetId&&` · 질문 세트 ${citation.questionSetId}`}{citation.cacheHit?' · 저장된 관측 결과':''}</p>
      <CompactText text={citation.summary}/>
      <p>표시한 값은 API로 받은 답변 기준입니다. 일반 ChatGPT 화면과 시장 전체의 노출률은 측정 범위 밖입니다.</p>
    </div></details>}
    {modern && <CitationFailureSummary citation={citation}/>}
    {modern && <QuestionMatrix citation={citation} selected={selected} onSelect={setSelectedQuestion}/>}
    {groups.map(group=>{
      const {state,mentioned}=observationCell(group.rows);
      const first=group.rows[0];
      const mention=modern?mentioned:first.cited;
      const ownership=modern?observationStates[state].label:'미측정';
      return <article key={group.number} id={group.id} hidden={modern&&selected!==group.question}
        tabIndex={-1} className="report-ai-question-detail citation-reading" aria-label={group.question}>
        <header className="citation-question">
          <p>질문 {String(group.number).padStart(2,'0')}<span>{first.journey || questionTypes[first.questionType]}</span></p>
          <h4>{group.question}</h4>
        </header>
        <dl className="citation-verdict">
          <div><dt>브랜드 언급</dt><dd>{mention===null?'미확인':mention?'언급 있음':'언급 없음'}</dd></div>
          <div><dt>자사 출처 인용</dt><dd>{ownership}</dd></div>
        </dl>
        {group.rows.map((row,i)=><AnswerRecord modern={modern} cached={!!citation.cacheHit} key={i} row={row} index={i} multiple={group.rows.length>1}/>)}
        {modern && <p className="citation-next"><strong>다음 확인</strong><span>{citationNextAction(group.rows)}</span></p>}
        {group.id && <ReportJumpLink className="citation-back" id={`${group.id}-index`}>질문 목록으로</ReportJumpLink>}
      </article>;
    })}
    {showActionPlan?<CitationActionPlan citation={citation}/>:!!citation.actionPlan?.length&&<p className="report-related-link"><ReportJumpLink id="report-ai-question-actions">질문별 수정·재확인 방법 보기</ReportJumpLink></p>}
  </section>;
}

export function CitationActionPlan({citation}: {citation?:LlmCitationTest|null}) {
  const actions=citation?activeCitation(citation).actionPlan:undefined;
  if(!actions?.length)return null;
  return <section id="report-ai-question-actions" className="report-card mt-7"><h4 className="text-xl font-black">질문별 수정·재확인 방법</h4><p className="text-xs text-jm-gray mt-2">입력한 페이지와 AI 답변의 출처를 토대로 한 제안입니다. 담당자는 내용의 정확성과 사이트 내 다른 페이지도 확인하세요.</p>
      <div className="space-y-3 mt-4">{actions.map((a,i) => <details id={citationActionAnchor(i)} className="geo-detail rounded-xl border p-4" key={i}>
        <summary className="cursor-pointer font-bold text-sm leading-6">{i+1}. {a.question}<span className="block text-jm-red text-xs">{actionLabels[a.action]}</span></summary>
        <div className="pt-3 text-sm leading-7 space-y-2"><RoleBox role="current" label="관측 근거"><p>{a.evidence}</p></RoleBox>{a.targetUrl && safeHttpUrl(a.targetUrl) && <a className="block break-all underline text-blue-700" href={a.targetUrl} target="_blank" rel="noopener noreferrer">검토 페이지: {a.targetUrl}</a>}<RoleBox role="proposal" label="실행 제안"><p><ReadingText>{a.nextStep}</ReadingText></p></RoleBox><p className="text-xs text-jm-gray">정확도: 검토 필요</p></div>
      </details>)}</div>
  </section>;
}
export default memo(LlmCitationCard);
