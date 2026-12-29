'use client';
import React,{useId,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {briefingQuestions,briefingNotice,briefingSummary,questionResult} from '@/lib/naverBriefingReview';
import ReportChoice from './ReportChoice';
import ReportJumpLink from './ReportJumpLink';
import './NaverBriefingPanel.css';

export default function NaverBriefingPanel({report}:{report:MarketingReport}){
  const summary=briefingSummary(report);
  const questions=briefingQuestions(report);
  const [selection,choose]=useState('0');
  const id=useId();
  const item=questions[Number(selection)]||questions[0];
  const choices=questions.map((q,i)=>({value:String(i),label:q.question}));
  const row=summary?.rows.find(r=>r.question===item?.question);
  return <section className="report-card nb-review" aria-label="네이버 AI 브리핑 분석">
    {summary?<div className="nb-summary">
      <p className="nb-brand">{summary.brand} · {summary.site}</p>
      <dl className="nb-counts">
        <div><dt>브랜드 언급</dt><dd>{summary.mention}</dd></div>
        <div><dt>자사 홈페이지 인용</dt><dd>{summary.citation}</dd></div>
      </dl>
      <p>{summary.coverage}</p>
      <p className="nb-note">{summary.basis}</p>
      <p className="nb-note">{summary.provider}</p>
    </div>:<p className="nb-lead">{questions.some(q=>q.anchor)?briefingNotice:'이번 진단에는 네이버 AI 브리핑 측정 데이터가 없습니다.'}</p>}
    {choices.length>1?<div className="nb-picker"><label htmlFor={id}>고객 질문별 분석</label>
      <ReportChoice id={id} value={selection} onSelect={choose} choices={choices}/></div>
      :item?<h4>{item.question}</h4>:null}
    {summary&&<p className="nb-outcome" role="status">{questionResult(row)}</p>}
    {item?.anchor&&<div className="nb-evidence">
      <strong>{item.excerpt?'홈페이지 근거':'홈페이지에서 보완할 내용'}</strong>
      {item.excerpt&&<p>{item.excerpt}</p>}
      {item.missing?<p className="nb-gap">추가 확인 · {item.missing}</p>:!item.excerpt&&<p>질문에 답할 수 있는 조건과 예외를 본문에 함께 적어 주세요.</p>}
      <ReportJumpLink id={item.anchor}>답변 초안과 원문 위치 보기</ReportJumpLink>
    </div>}
  </section>;
}
