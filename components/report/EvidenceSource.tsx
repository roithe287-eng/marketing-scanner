'use client';
import React,{createContext,useContext} from 'react';
import type {SourceLibrary,EvidenceRequest} from '@/lib/reportContent';
import {resolveEvidence} from '@/lib/reportContent';
import ReportJumpLink from './ReportJumpLink';

export const SourceContext=createContext<SourceLibrary|null>(null);
/** Keep evidence readable when its original page has no addressable visual element. */
export default function EvidenceSource({label,className,shown=false,...request}:EvidenceRequest&{label?:string;className?:string;shown?:boolean}){
  const sources=useContext(SourceContext);
  const {page,group,href}=resolveEvidence(sources,request);
  const {text,locator}=request;
  if(href)return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{label||'원문 위치 보기'} ↗</a>;
  if(group)return <ReportJumpLink className={className||'report-source-link'} id={'report-source-'+group.id}>{'수집 원문 보기'}</ReportJumpLink>;
  if(!text.trim())return null;
  return <details className="report-source-snapshot"><summary className="simple-report-summary"><span>{shown?'수집 위치 확인':'수집 근거 보기'}</span></summary>
    <div><strong>{locator||'진단 시점의 근거'}</strong>{!shown&&<blockquote>{text}</blockquote>}
    {page&&<a href={page} target="_blank" rel="noopener noreferrer">수집 페이지 열기 ↗</a>}</div></details>;
}
