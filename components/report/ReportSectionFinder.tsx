'use client';

import React,{useEffect,useId,useRef,useState} from 'react';
import {REPORT_CHAPTERS} from './ReportChapter';
import type {MarketingReport} from '@/lib/reportSchema';
import {revealReportTarget} from './ReportJumpLink';

const normalise=(text:string)=>text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g,'');
type SectionEntry={id:string;label:string;labelKey:string;chapter:string;searchText:string};
const chapterAliases:Record<string,string>={geo:'GEO 생성형 엔진 최적화',search:'SEO 검색 엔진 최적화'};
const sectionAliases:Record<string,string>={
  'overview-priority':'오늘 할 일 우선순위',
  'overview-questions':'AEO 답변 엔진 최적화 FAQ 자주 묻는 질문',
  'overview-comparison':'재진단 수정 전후',
  'geo-questions':'AEO 답변 엔진 최적화 고객 질문 FAQ',
  'geo-readiness':'AEO 답변 엔진 최적화',
  'search-edits':'수정 위치 CTA 행동 버튼 메타 설명 title description H1',
  'search-technical':'크롤러 로봇 robots.txt 사이트맵 sitemap',
  'actions-board':'담당자 업무 배정 작업 지시서',
  'actions-copy':'CTA 행동 버튼 카피라이팅',
  'actions-schedule':'우선순위 로드맵',
  'actions-kpi':'KPI 전환율 광고비 예산 목표 CPA 전환당 비용 시뮬레이션',
};

export default function ReportSectionFinder({report}:{report:MarketingReport}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [entries,setEntries]=useState<SectionEntry[]>([]);
  const toggle=useRef<HTMLButtonElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const bodyId=useId();
  useEffect(()=>{
    if(!open)return;
    const root=toggle.current?.closest('#report-area');
    if(!root)return;
    const sections=Array.from(root.querySelectorAll<HTMLElement>('[data-report-panel]'));
    setEntries(sections.flatMap(section=>{
      const chapterKey=section.closest<HTMLElement>('[data-chapter]')?.dataset.chapter;
      const chapter=REPORT_CHAPTERS.find(([key])=>key===chapterKey)?.[1]||'';
      const label=section.getAttribute('aria-label')||'';
      const headings=Array.from(section.querySelectorAll('h3,h4')).map(heading=>heading.textContent||'').join(' ');
      const aliases=[chapterAliases[chapterKey||''],sectionAliases[section.dataset.reportPanel||'']];
      if(/의료기관|병의원|진료 예약/.test(headings))aliases.push('병원 의원 병의원');
      if(section.querySelector('.work-ai-brief'))aliases.push('AI 요청문 복사');
      const preview=section.querySelector(':scope > .section-reading > summary .reading-preview')?.textContent||'';
      const entry={id:section.id,label,labelKey:normalise(label),chapter,searchText:normalise([chapter,label,headings,preview,...aliases].join(' '))};
      const graphics=Array.from(section.querySelectorAll<HTMLElement>('[id][data-reading-topic]'));
      return [entry,...graphics.map(graphic=>{
        const title=graphic.dataset.readingTopic||'';
        return {id:graphic.id,label:title,labelKey:normalise(title),chapter:chapter+' · '+label,
          searchText:normalise([title,graphic.dataset.readingTerms].join(' '))};
      })];
    }));
  },[open,report]);
  useEffect(()=>{
    const restore=(event:Event)=>{if((event as CustomEvent<{id:string}>).detail.id===bodyId)setOpen(true);};
    document.addEventListener('report:reveal',restore);
    return ()=>document.removeEventListener('report:reveal',restore);
  },[bodyId]);
  useEffect(()=>{if(open)input.current?.focus();},[open]);
  const terms=query.trim().split(/[\s·,/]+/).filter(Boolean).map(normalise);
  const exact=normalise(query);
  const rank=(entry:SectionEntry)=>entry.labelKey===exact?0:terms.every(term=>entry.labelKey.includes(term))?1:2;
  const results=terms.length?entries.filter(entry=>terms.every(term=>entry.searchText.includes(term))).sort((a,b)=>rank(a)-rank(b)):[];
  return <div className="report-section-finder" data-hide-on-export onKeyDown={event=>{
    if(event.key==='Escape'&&open){event.preventDefault();setOpen(false);toggle.current?.focus();}
  }}>
    <button ref={toggle} type="button" aria-expanded={open} aria-controls={bodyId} onClick={()=>setOpen(!open)}>
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="m12.2 12.2 5 5" strokeLinecap="round"/></svg>
      보고서 항목 찾기
    </button>
    <div id={bodyId} hidden={!open} className="section-finder-body">
      <label>찾을 항목<input ref={input} type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="예: SEO, 경쟁사, 우선 할 일"/></label>
      {terms.length>0&&<p role="status">{results.length?`${results.length}개 항목`:'일치하는 항목이 없습니다. 다른 단어로 찾아보세요.'}</p>}
      {results.length>0&&<ul>{results.map(item=><li key={item.id}><a href={`#${item.id}`} onClick={event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        if(revealReportTarget(item.id,true,event.currentTarget)){event.preventDefault();setOpen(false);}
      }}><span>{item.chapter}</span><strong>{item.label}</strong></a></li>)}</ul>}
    </div>
  </div>;
}
