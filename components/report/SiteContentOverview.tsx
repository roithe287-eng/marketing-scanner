'use client';
import ReadingText from './ReadingText';
import React,{useId,useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildSourceLibrary,buildContentFacets,type ContentFacetId,type SourceLibrary} from '@/lib/reportContent';
import {focusPaths,readingFocus,type ReadingFocus} from '@/lib/reportReadingFocus';
import ReportEmphasis from './ReportEmphasis';
import {SourceSketch} from './ReportVisualSummary';
import type {PageSketchKind} from '@/lib/reportPlainLanguage';
import DiagnosisIcon from './DiagnosisIcon';

import {CopyWork} from './CopyWork';
import ReportJumpLink from './ReportJumpLink';
import {companyRows} from '@/lib/reportCompany';
import {reportSiteLabel} from '@/lib/reportReadingFocus';

const sketches:Record<Exclude<ReadingFocus,'general'>,PageSketchKind[]>={
 shop:['image','cost','flow'],giving:['hero','action','proof'],course:['faq','hero','action'],solution:['hero','cost','flow']
};
const paths:Record<Exclude<ReadingFocus,'general'>,ContentFacetId[][]>={
 shop:[['offer','audience','proof'],['process','conditions'],['support']],
 giving:[['offer','audience'],['process','conditions'],['proof','support']],
 course:[['audience'],['offer','proof','support'],['process','conditions']],
 solution:[['offer','proof'],['audience','conditions'],['process','support']],
};
export default function SiteContentOverview({report,sources,content}:{report:MarketingReport;sources?:SourceLibrary;content?:ReturnType<typeof buildContentFacets>}){
 const library=useMemo(()=>sources??buildSourceLibrary(report),[report,sources]);
 const focus=useMemo(()=>readingFocus(report,library),[report,library]);
 const facets=useMemo(()=>content??buildContentFacets(library,focus),[content,library,focus]);
 const [selected,setSelected]=useState<ContentFacetId>(()=>facets.find(f=>f.count)?.id||'offer');
 const [position,setPosition]=useState(0);
 const id=useId();
 const active=facets.find(f=>f.id===selected)!;
 const site=reportSiteLabel(report);
 const rows=companyRows(report,library,site);
 const e=active.evidence[position]||active.evidence[0];
 const pick=(facet:ContentFacetId)=>{setSelected(facet);setPosition(0);};
 const profile=focus==='general'?undefined:focusPaths[focus];
 const strongest=Math.max(1,...facets.map(f=>f.count));
 const heading=e&&(e.routeOnly?'페이지의 이동 링크':e.kinds.includes('description')?'메타 설명':e.kinds.includes('title')?'페이지 제목':!e.heading||/제목 없는 구역|본문 발췌/.test(e.heading)?'홈페이지 본문':e.heading);
 const clipped=active.count>active.evidence.length;
 const label=focus==='general'?(report.sitePurpose?.kind==='content'?'콘텐츠':report.sitePurpose?.kind==='organization'?'사업':'홈페이지'):profile!.title;
 return <section className="report-card site-content-overview" id="report-content-evidence" aria-label="홈페이지 내용과 진단 이유">
  {rows.length>0&&<div className="report-company-facts">
   <h4>{site}에서 수집한 원문</h4>
   <dl>{rows.map(({label,values})=><div key={label}><dt>{label}</dt><dd>
    {values.map(({text,href,sourceId})=>href?<a key={text} href={href} rel="noopener noreferrer" target="_blank">{text}<span aria-hidden="true"> ↗</span></a>
     :sourceId?<ReportJumpLink id={'report-source-'+sourceId} key={text} ariaLabel={label+' 원문 보기 · '+text}>{text}</ReportJumpLink>
     :<span key={text}>{text}</span>)}
   </dd></div>)}</dl>
  </div>}
  {profile&&focus!=='general'&&<div className="source-route">
   <strong>{profile.title}<span>점검 순서</span></strong>
   <ol>{profile.stages.map((stage,i)=>{
    const items=paths[focus][i];
    const target=items.find(k=>facets.find(f=>f.id===k)?.count)||items[0];
    return <li key={stage}><button type="button" aria-pressed={items.includes(active.id)} aria-controls={id} onClick={()=>pick(target)}><SourceSketch type={sketches[focus][i]}/><span><b>{i+1}</b>{stage}</span></button></li>;
   })}</ol>
  </div>}

  <div className="content-facet-tabs" role="group" aria-label="홈페이지 원문 분류와 문구 수">{facets.map(f=><button type="button" key={f.id} id={'report-facet-'+f.id} data-report-tab="true" aria-controls={id} aria-pressed={selected===f.id} onClick={()=>pick(f.id)}>
    <DiagnosisIcon axis={f.icon}/><strong>{f.label}</strong>
    <small>{f.count?<><b>{f.count}</b>개</>:'미확인'}</small>
    <span className="source-bar" aria-hidden="true"><i style={{width:(100*f.count/strongest)+'%'}}/></span>
  </button>)}</div>
  <div id={id} className="source-selection">
   <div className="content-evidence-heading"><h4>{active.question}</h4>
    {active.count>0&&<span>{clipped?'관련 문구 '+active.count+'개 중 대표 근거 '+active.evidence.length+'개':'관련 문구 '+active.count+'개'}</span>}
   </div>
   <div className="content-evidence-layout">
    <div className="content-evidence-quotes">
     <div className="source-facet-caption"><strong>수집한 원문</strong>
      {active.evidence.length>1&&<div role="group" aria-label={active.label+' 근거 선택'}>{active.evidence.map((sample,index)=>
       <button key={sample.id} type="button" aria-pressed={sample===e} aria-controls={id+'-quote'} onClick={()=>setPosition(index)}>근거 {index+1}</button>)}</div>}
     </div>
     <div id={id+'-quote'} aria-live="polite" aria-atomic="true">
      {e?<blockquote key={e.id}>
       <span>{heading}</span>
       <p><ReportEmphasis text={e.excerpt} terms={e.highlights}/></p>
       {(e.truncated||e.excerpted)&&<small>{e.truncated?'일부 수집 · 원문 확인 필요':'긴 문구에서 발췌'}</small>}
       <ReportJumpLink id={'report-source-'+e.id} ariaLabel={active.label+' 선택한 근거의 수집 원문 보기'}>원문 위치 보기</ReportJumpLink>
      </blockquote>:<p className="report-empty">수집한 페이지에서 이 항목에 해당하는 문구를 찾지 못했습니다. 실제 화면과 연결된 상세 페이지도 확인하세요.</p>}
     </div>
    </div>
    <div className="content-evidence-reason">
     {e&&<div className="source-why"><strong>선정 근거</strong><p><ReportEmphasis text={e.why} terms={e.highlights}/></p></div>}
     <div className="source-action"><strong>{e?'수정 제안':'확인 후 작성할 내용'}</strong><p><ReadingText mode="step">{active.action}</ReadingText></p></div>
    </div>
   </div>
  </div>

  <footer className="content-evidence-footer"><ReportJumpLink id="report-site-guide">전체 원문·링크 확인</ReportJumpLink>
    <CopyWork key={active.id+'-'+(e?.id||'empty')} label={active.label+(e?' 근거·수정안 복사':' 확인 사항 복사')} text={()=>[label+' · '+active.label,...(e?['수집 위치  '+e.sourceUrl,'원문  '+e.text,'선정 이유  '+e.why]:[active.why]),'수정 제안  '+active.action].join('\n\n')}/>
  </footer>
  {e&&<p className="report-note content-evidence-scope">자사 페이지에 표시된 내용으로, 사실 여부는 별도 확인이 필요합니다.</p>}
 </section>;
}
