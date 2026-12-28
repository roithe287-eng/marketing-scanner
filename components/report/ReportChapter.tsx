'use client';
import React,{createContext,useContext,useLayoutEffect,useRef,useState} from 'react';
import DiagnosisIcon from './DiagnosisIcon';

export const REPORT_CHAPTERS=[['overview','핵심 요약'],['geo','AI 답변'],['search','검색·홈페이지'],['competition','경쟁사 비교'],['actions','실행 계획']] as const;
export type ReportChapterId=typeof REPORT_CHAPTERS[number][0];

// A comparison view for just this chapter. Keep the current filters, document page
// and selected item intact, and restore each disclosure when leaving this view.
export const ChapterExpanded=createContext(false);

// A native toggle arrives after the batch that changed .open. Only that event
// should be skipped by the reading map, not later clicks in an expanded chapter.
const groupedOpens=new WeakSet<HTMLDetailsElement>();
export function setGroupedOpen(detail:HTMLDetailsElement,open:boolean){
  if(detail.open===open)return;
  if(open)groupedOpens.add(detail);
  else groupedOpens.delete(detail);
  detail.open=open;
}

// One layout/read pass for any number of nested disclosures in the same frame.
export function watchDisclosures(scope:HTMLElement,mode:'all'|'reader-open',update:(changed:ReadonlySet<HTMLDetailsElement>)=>void){
  let frame:number|undefined;
  const pending=new Set<HTMLDetailsElement>();
  const enqueue=(event:Event)=>{
    const detail=event.target;
    if(!(detail instanceof HTMLDetailsElement))return;
    if(mode==='reader-open'&&(groupedOpens.delete(detail)||!detail.open)){
      pending.delete(detail);
      return;
    }
    pending.add(detail);
    frame??=requestAnimationFrame(()=>{
      frame=undefined;
      if(pending.size)update(pending);
      pending.clear();
    });
  };
  scope.addEventListener('toggle',enqueue,true);
  return ()=>{
    scope.removeEventListener('toggle',enqueue,true);
    if(frame!==undefined)cancelAnimationFrame(frame);
    pending.clear();
  };
}

export const ReportExpanded=createContext(false);
const ToggleReport=createContext<()=>void>(()=>{});

function useOpenDetails(expanded:boolean,chapter:boolean){
  const container=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const root=container.current;
    if(!expanded||!root)return;
    const previous=new WeakMap<HTMLDetailsElement,boolean>();
    const open=(detail:HTMLDetailsElement)=>{
      if(previous.has(detail)||(!chapter&&detail.closest(".report-chapter")))return;
      previous.set(detail,detail.open);
      setGroupedOpen(detail,true);
    };
    root.querySelectorAll('details').forEach(open);
    // Filters and document pagination may mount new disclosures.
    const observer=new MutationObserver(changes=>{
      for(const change of changes)for(const node of change.addedNodes){
        if(node instanceof HTMLDetailsElement)open(node);
        if(node instanceof Element)node.querySelectorAll('details').forEach(open);
      }
    });
    observer.observe(root,{childList:true,subtree:true});
    return ()=>{
      observer.disconnect();
      root.querySelectorAll('details').forEach(detail=>{
        const wasOpen=previous.get(detail);
        if(wasOpen!==undefined)setGroupedOpen(detail,wasOpen);
      });
    };
  },[expanded,chapter]);
  return container;
}

export function ExpandableReport({children}:{children:React.ReactNode}){
  const [expanded,setExpanded]=useState(false);
  const root=useOpenDetails(expanded,false);
  return <ReportExpanded.Provider value={expanded}>
    <ToggleReport.Provider value={()=>setExpanded(v=>!v)}>
      <div className="report-v2 report-focused report-continuous" id="report-area" data-expanded-report={expanded||undefined} ref={root}>
        {children}
      </div>
    </ToggleReport.Provider>
  </ReportExpanded.Provider>;
}

export function ExpandReportButton(){
  const expanded=useContext(ReportExpanded);
  const toggle=useContext(ToggleReport);
  return <button type="button" className="report-expand-all" data-hide-on-export
    aria-controls="report-area" aria-expanded={expanded} onClick={toggle}>
    {expanded?'이전 보기로 돌아가기':'보고서 전체 펼치기'}
  </button>;
}

function ChapterContents({id,label,heading,children}:{heading:React.ReactNode;id:ReportChapterId;label:string;children:React.ReactNode}){
  const all=useContext(ReportExpanded);
  const [local,setExpanded]=useState(false);
  const expanded=all||local;
  const container=useOpenDetails(expanded,true);
  const action=expanded?'이전 보기로':'전체 펼치기';
  return <>
    <div className="report-chapter-band">
    {heading}
    {all?<ExpandReportButton/>:<button className="chapter-expand" type="button" aria-label={label+' '+action} title={expanded?'펼치기 전 상태로 돌아가기':'이 장의 현재 선택 범위 전체 펼치기'}
      data-expanded={expanded} aria-expanded={expanded} aria-controls={'chapter-content-'+id} onClick={()=>setExpanded(value=>!value)}>
      {action}<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 3l5 4 5-4M3 9l5 4 5-4"/></svg>
    </button>}
    </div>
    <div className="report-stack" ref={container} id={'chapter-content-'+id} data-expanded={expanded||undefined}>
      <ChapterExpanded.Provider value={expanded}>{children}</ChapterExpanded.Provider>
    </div>
  </>;
}

export function ReportChapter({id,number,title,note,children}:{id:ReportChapterId;number:string;title:string;note:string;children:React.ReactNode}) {
  const chapterLabel=REPORT_CHAPTERS.find(([key])=>key===id)?.[1];
  const icons={overview:'firstView',geo:'conversionFlow',search:'seo',competition:'adLanding',actions:'cta'} as const;
  return <section id={`report-${id}`} className="report-chapter" data-chapter={id} aria-labelledby={`report-title-${id}`}>
    <ChapterContents id={id} label={chapterLabel||title} heading={<div className="report-chapter-heading" data-long-note={note.length>=44||undefined}><span className="report-chapter-symbol" aria-hidden="true"><DiagnosisIcon axis={icons[id]}/><small>{number}</small></span><div><h2 id={`report-title-${id}`}>{title}</h2><p>{note}</p></div></div>}>{children}</ChapterContents></section>;
}
