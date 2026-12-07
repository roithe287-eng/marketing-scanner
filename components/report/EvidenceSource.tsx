'use client';
import React,{createContext,useContext} from 'react';
import type {SourceLibrary,EvidenceRequest} from '@/lib/reportContent';
import {resolveEvidence} from '@/lib/reportContent';
import ReportJumpLink from './ReportJumpLink';

export const SourceContext=createContext<SourceLibrary|null>(null);
/** Keep evidence readable when its original page has no addressable visual element. */
export default function EvidenceSource({label,className,shown=false,mobileAnchor,anchorScope,...request}:EvidenceRequest&{label?:string;className?:string;shown?:boolean;mobileAnchor?:string;anchorScope?:'desktop'|'mobile'}){
  const sources=useContext(SourceContext);
  const {page,group,href}=resolveEvidence(sources,request);
  const {text,locator}=request;
  if(href&&mobileAnchor&&mobileAnchor!==request.anchor){
    const mobile=resolveEvidence(sources,{...request,anchor:mobileAnchor}).href;
    if(mobile&&mobile!==href)return <span className="report-responsive-source">{[href,mobile].map((target,index)=><a key={target} className={className} data-view={index?'mobile':'desktop'} href={target} target="_blank" rel="noopener noreferrer">{label||'원문 위치 보기'} ↗</a>)}</span>;
  }
  const snapshot=<details className={['report-source-snapshot',request.term?'report-source-term':''].join(' ')}><summary className="simple-report-summary"><span>{request.term?(label||request.term):shown?'수집 위치 확인':'수집 근거 보기'}</span></summary>
    <div><strong>{locator||'진단 시점의 근거'}</strong>{!shown&&<blockquote>{text}</blockquote>}
    {page&&<a href={page} target="_blank" rel="noopener noreferrer">수집 페이지 열기 ↗</a>}</div></details>;
  const sourceLink=href&&<a className={className} href={href} target="_blank" rel="noopener noreferrer">{label||request.term||'원문 위치 보기'} ↗</a>;
  if(sourceLink&&anchorScope)return <div className="report-responsive-source"><div data-view={anchorScope}>{sourceLink}</div><div data-view={anchorScope==='mobile'?'desktop':'mobile'}>{snapshot}</div></div>;
  if(sourceLink)return sourceLink;
  if(group)return <ReportJumpLink className={className||'report-source-link'} id={'report-source-'+group.id}>{request.term?(label||request.term):'수집 원문 보기'}</ReportJumpLink>;
  return text.trim()?snapshot:null;
}
