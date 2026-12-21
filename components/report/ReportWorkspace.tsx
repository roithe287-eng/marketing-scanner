'use client';
import React,{createContext,useContext,useEffect,useState} from 'react';
import {activeRow} from '@/lib/reportReadingMap';
import {revealReportTarget} from './ReportJumpLink';
import ReportEmphasis from './ReportEmphasis';
import ReadingDisclosure from '../ReadingDisclosure';
import ReportSectionDiagram,{diagramToggleLabel} from './ReportSectionDiagram';
import {REPORT_CHAPTERS} from './ReportChapter';
import type {ReadingFacts} from '@/lib/reportReadingFacts';
import type {ReportDiagram} from '@/lib/reportDiagrams';

type Selection={current?:string;chapter:string;panels:Record<string,string>};
const WorkspaceContext=createContext<Selection|null>(null);
export function ReportWorkspace({children}:{children:React.ReactNode}){
 const [selection,setSelection]=useState<Selection>({chapter:'overview',panels:{}});
 useEffect(()=>{
  const report=document.getElementById('report-area');
  if(!report)return;
  const chapters=Array.from(report.querySelectorAll<HTMLElement>('[data-chapter]'));
  let frame=0;
  const update=()=>{
   frame=0;
   if(!report.getClientRects().length)return;
   const line=Math.min(window.innerHeight*.48,194);
   const active=chapters.filter(chapter=>chapter.getBoundingClientRect().top<=line).at(-1);
   const chapter=active?.dataset.chapter||'overview';
   const panels=Array.from(active?.querySelectorAll<HTMLElement>('[data-report-panel]')||[]);
   const positions=panels.map(element=>({id:element.dataset.reportPanel!,top:element.getBoundingClientRect().top}));
   const passed=(id:string)=>(document.getElementById(id)?.getBoundingClientRect().top??Infinity)<=line;
   const outside=passed('report-end')?'report-end':!active?(passed('report-header')?'report-header':'report-top'):undefined;
   setSelection(previous=>{
    const selected=previous.panels[chapter];
    const panel=activeRow(positions,line,selected);
    const current=outside||(panel?'report-view-'+panel:'report-'+chapter);
    if(previous.chapter===chapter&&previous.current===current&&(!panel||selected===panel))return previous;
    return {chapter,current,panels:panel?{...previous.panels,[chapter]:panel}:previous.panels};
   });
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
  const observer=new ResizeObserver(schedule);observer.observe(report);
  const selectRow=(event:Event)=>{
    const item=event.target instanceof Element?event.target.closest<HTMLElement>('[data-report-panel]'):null;
    const chapter=item?.closest<HTMLElement>('[data-chapter]')?.dataset.chapter;
    const panel=item?.dataset.reportPanel;
    if(chapter&&panel)setSelection(previous=>({...previous,panels:{...previous.panels,[chapter]:panel}}));
    schedule();
  };
  report.addEventListener('click',selectRow,true);
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);schedule();
  return()=>{report.removeEventListener('click',selectRow,true);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};
 },[]);
 useEffect(()=>{
  const activate=(event:Event)=>{
   const {id,target:host}=(event as CustomEvent<{id:string;target?:HTMLElement}>).detail;
   const target=document.getElementById(id)||host;
   const chapter=target?.closest<HTMLElement>('[data-chapter]')?.dataset.chapter;
   const panel=target?.closest<HTMLElement>('[data-report-panel]')?.dataset.reportPanel;
   if(chapter)setSelection(previous=>({chapter,current:panel?'report-view-'+panel:'report-'+chapter,panels:panel?{...previous.panels,[chapter]:panel}:previous.panels}));
  };
  const fromHash=()=>{let id='';try{id=decodeURIComponent(window.location.hash.slice(1));}catch{return;}if(id)revealReportTarget(id,false);else setSelection(p=>({...p,chapter:'overview'}));};
  document.addEventListener('report:reveal',activate);fromHash();
  // Keep an initial deep link aligned through font/image/hydration layout changes.
  // Stop as soon as the reader interacts so later reading is never pulled back.
  const initialHash=window.location.hash,interactions=['pointerdown','wheel','touchstart','keydown'] as const;
  let cancelled=false,alignmentFrame=0;
  let initialObserver:ResizeObserver|undefined;
  const alignInitial=()=>{if(!cancelled&&window.location.hash===initialHash&&!alignmentFrame)alignmentFrame=requestAnimationFrame(()=>{alignmentFrame=0;if(!cancelled&&window.location.hash===initialHash)fromHash();});};
  const stopInitialAlignment=()=>{cancelled=true;initialObserver?.disconnect();if(alignmentFrame)cancelAnimationFrame(alignmentFrame);window.removeEventListener('load',alignInitial);interactions.forEach(type=>window.removeEventListener(type,stopInitialAlignment));};
  if(initialHash){
   interactions.forEach(type=>window.addEventListener(type,stopInitialAlignment,{once:true,passive:true}));
   const root=document.getElementById('report-area');
   if(root){initialObserver=new ResizeObserver(alignInitial);initialObserver.observe(root);}
   window.addEventListener('load',alignInitial,{once:true});
   void document.fonts?.ready.then(alignInitial);alignInitial();
  }
  return()=>{stopInitialAlignment();document.removeEventListener('report:reveal',activate);};
 },[]);
 return <WorkspaceContext.Provider value={selection}>{children}</WorkspaceContext.Provider>;
}
export function useReportSelection(){return useContext(WorkspaceContext);}
export function ReportSections({chapter,items,diagrams={},briefs={},facts={}}:{chapter:string;facts?:ReadingFacts;briefs?:Record<string,string>;items:{id:string;label:string;children:React.ReactNode;leading?:React.ReactNode;defaultOpen?:boolean;embedded?:boolean}[];diagrams?:Record<string,ReportDiagram>}){
 const selection=useReportSelection();
 const selected=selection?.chapter===chapter?selection.panels[chapter]||items[0]?.id:undefined;
 const chapterLabel=REPORT_CHAPTERS.find(([id])=>id===chapter)?.[1]||chapter;
 return <div className="report-section-workspace"><nav className="report-section-nav" aria-label={`${chapterLabel} 세부 목차`}>{items.map(item=><a key={item.id} href={`#report-view-${item.id}`} aria-current={selected===item.id?'location':undefined} onClick={event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;if(revealReportTarget(`report-view-${item.id}`))event.preventDefault();}}>{item.label}</a>)}</nav>
  {items.map((item,i)=>{
    const diagram=item.embedded?undefined:diagrams[item.id], brief=briefs[item.id];
    const sectionFacts=facts[item.id];
    const summary=brief&&<ReportEmphasis text={brief} terms={brief.match(/(?:[0-9,]+(?:개|건|곳|회|종|단계)|미확인|확인 필요|보완 필요|판정 보류|직접 확인)/g)||[]}/>;

    const content=<>
      {diagram?.inline&&brief&&<p className="report-note">{summary}</p>}
      {diagram&&!diagram.inline&&<details open={diagram.nodes.some(node=>!!node.value)||undefined} className="report-inline-details report-section-reading-guide report-section-diagram-entry"><summary className="simple-report-summary" aria-controls={`report-diagram-${item.id}`} aria-label={`${diagramToggleLabel(diagram.kind)} · ${item.label}`}><span>{diagramToggleLabel(diagram.kind).replace(/ 보기$/,'')}</span></summary><ReportSectionDiagram diagram={diagram} id={item.id}/></details>}
      <div className="report-stack">{item.children}</div>
    </>;
    return <section key={item.id} id={`report-view-${item.id}`} data-report-panel={item.id}
      data-visual-treatment={diagram?.inline?'inline':diagram?'guide':'embedded'} aria-label={item.label} className="report-section-panel">
      {item.leading}
      {diagram?.inline&&<ReportSectionDiagram diagram={diagram} id={item.id}/>}
      {brief
        ? <ReadingDisclosure defaultOpen={item.defaultOpen||item.id==='overview-questions'} title={diagram?.inline?`${item.label} 상세 보기`:item.label} index={diagram?.inline?undefined:String(i+1).padStart(2,'0')} preview={diagram?.inline?undefined:sectionFacts?<><span className="section-fact-strip" data-reading-graphic="section-facts">{sectionFacts.map(f=><span key={f.label}>{f.label} <b>{f.count.toLocaleString('ko-KR')}<small>{f.unit}</small></b></span>)}</span><span className="section-fact-note">{summary}</span></>:summary} className="section-reading">{content}</ReadingDisclosure>
        : <><div className="report-section-divider"><span>{String(i+1).padStart(2,'0')}</span><strong>{item.label}</strong><i aria-hidden="true"/></div>{content}</>}
    </section>;
  })}
 </div>;
}
export function ReportNavigation({chapters}:{chapters:readonly (readonly [string,string])[]}){
 const selection=useReportSelection();
 return <nav id="report-toc" className="report-nav" aria-label="보고서 목차">{chapters.map(([id,label],i)=><a key={id} href={`#report-${id}`} data-chapter-link={id} aria-current={selection?.chapter===id?'location':undefined} onClick={event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;if(revealReportTarget(`report-${id}`))event.preventDefault();}}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span>{label}</a>)}</nav>;
}
