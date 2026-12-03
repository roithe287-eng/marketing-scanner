'use client';

import React,{useEffect,useId,useRef,useState} from 'react';
import {REPORT_CHAPTERS} from './ReportChapter';
import {revealReportTarget} from './ReportJumpLink';

const normalise=(text:string)=>text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g,'');
type SectionEntry={id:string;label:string;chapter:string;searchText:string};

export default function ReportSectionFinder({revision}:{revision:object}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [entries,setEntries]=useState<SectionEntry[]>([]);
  const toggle=useRef<HTMLButtonElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const bodyId=useId();
  useEffect(()=>{
    if(!open)return;
    const report=toggle.current?.closest('#report-area');
    if(!report)return;
    const sections=Array.from(report.querySelectorAll<HTMLElement>('[data-report-panel]'));
    setEntries(sections.map(section=>{
      const chapterKey=section.closest<HTMLElement>('[data-chapter]')?.dataset.chapter;
      const chapter=REPORT_CHAPTERS.find(([key])=>key===chapterKey)?.[1]||'';
      const label=section.getAttribute('aria-label')||'';
      const title=section.querySelector('figcaption h3')?.textContent||'';
      const preview=section.querySelector(':scope > .section-reading > summary .reading-preview')?.textContent||'';
      return {id:section.id,label,chapter,searchText:normalise([chapter,label,title,preview].join(' '))};
    }));
  },[open,revision]);
  useEffect(()=>{if(open)input.current?.focus();},[open]);
  const terms=query.trim().split(/\s+/).filter(Boolean).map(normalise);
  const results=terms.length?entries.filter(entry=>terms.every(term=>entry.searchText.includes(term))):[];
  return <div className="report-section-finder" data-hide-on-export onKeyDown={event=>{
    if(event.key==='Escape'&&open){event.preventDefault();setOpen(false);toggle.current?.focus();}
  }}>
    <button ref={toggle} type="button" aria-expanded={open} aria-controls={bodyId} onClick={()=>setOpen(!open)}>
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12.2 12.2 5 5" strokeLinecap="round"/></svg>
      보고서 항목 찾기
    </button>
    <div id={bodyId} hidden={!open} className="section-finder-body">
      <label>찾을 항목<input ref={input} type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="예: 키워드, 경쟁사, 플레이스"/></label>
      {terms.length>0&&<p role="status">{results.length?`${results.length}개 항목`:'일치하는 항목이 없습니다. 다른 단어로 찾아보세요.'}</p>}
      {results.length>0&&<ul>{results.map(item=><li key={item.id}><a href={`#${item.id}`} onClick={event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        if(revealReportTarget(item.id)){event.preventDefault();setOpen(false);}
      }}><span>{item.chapter}</span><strong>{item.label}</strong></a></li>)}</ul>}
    </div>
  </div>;
}
