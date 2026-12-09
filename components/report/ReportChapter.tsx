'use client';
import React from 'react';
import DiagnosisIcon from './DiagnosisIcon';

export const REPORT_CHAPTERS=[['overview','핵심 요약'],['geo','AI 답변'],['search','검색·홈페이지'],['competition','경쟁사 비교'],['actions','실행 계획']] as const;
export type ReportChapterId=typeof REPORT_CHAPTERS[number][0];

export function ReportChapter({id,number,title,note,children}:{id:ReportChapterId;number:string;title:string;note:string;children:React.ReactNode}) {
  const chapterLabel=REPORT_CHAPTERS.find(([key])=>key===id)?.[1];
  const emphasis={overview:'무엇부터',geo:'AI가',search:'바로 다듬기',competition:'차이',actions:'실행으로'}[id];
  const emphasisAt=title.indexOf(emphasis);
  const icons={overview:'firstView',geo:'conversionFlow',search:'seo',competition:'adLanding',actions:'cta'} as const;
  return <section id={`report-${id}`} className="report-chapter" data-chapter={id} aria-labelledby={`report-title-${id}`}><div className="report-chapter-heading" data-long-note={note.length>=44||undefined}><span className="report-chapter-symbol" aria-hidden="true"><DiagnosisIcon axis={icons[id]}/><small>{number}</small></span><div><p className="report-chapter-label">{chapterLabel}</p><h2 id={`report-title-${id}`}>{emphasisAt<0?title:<>{title.slice(0,emphasisAt)}<span className="report-type-highlight">{emphasis}</span>{title.slice(emphasisAt+emphasis.length)}</>}</h2><p>{note}</p></div></div><div className="report-stack">{children}</div></section>;
}
