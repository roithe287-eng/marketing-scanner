'use client';

import React,{useEffect,useId,useRef,useState} from 'react';
import {REPORT_CHAPTERS} from './ReportChapter';
import type {MarketingReport} from '@/lib/reportSchema';
import {revealReportTarget} from './ReportJumpLink';

const normalise=(text:string)=>text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g,'');
type SectionEntry={id:string;label:string;labelKey:string;chapter:string;searchText:string};
const resultStep=8;
const chapterAliases:Record<string,string>={geo:'GEO 생성형 엔진 최적화',search:'SEO 검색 엔진 최적화'};
const sectionAliases:Record<string,string>={
  'overview-priority':'오늘 할 일 우선순위',
  'overview-questions':'예약 접수 방문 위치 영업시간 진료시간 안내 AEO 답변 엔진 최적화 FAQ 자주 묻는 질문',
  'geo-questions':'AEO 답변 엔진 최적화 고객 질문 FAQ',
  'geo-readiness':'AEO 답변 엔진 최적화',
  'search-edits':'수정 위치 CTA 행동 버튼 메타 설명 title description H1',
  'search-scope':'분석 제한 누락 미수집 확인 범위',
  'search-checklist':'미충족 보완 검토 점검 분야 기본 진단',
  'search-technical':'크롤러 로봇 robots.txt 사이트맵 sitemap',
  'actions-board':'담당자 업무 배정 작업 지시서',
  'actions-copy':'CTA 행동 버튼 카피라이팅',
  'actions-schedule':'우선순위 로드맵',
  'actions-kpi':'KPI 전환율 광고비 예산 목표 CPA 전환당 비용 시뮬레이션',
};

function highlightedTitle(label:string,terms:string[]){
  if(!terms.length)return label;
  const letters=Array.from(label);
  const positions:number[]=[];
  let normalized='';
  letters.forEach((letter,index)=>{
    const part=normalise(letter);
    normalized+=part;
    for(let i=0;i<part.length;i++)positions.push(index);
  });
  const marked=new Set<number>();
  for(const term of terms){
    if(!term)continue;
    for(let start=normalized.indexOf(term);start!==-1;start=normalized.indexOf(term,start+1)){
      for(let i=positions[start];i<=positions[start+term.length-1];i++)marked.add(i);
    }
  }
  const runs:{value:string;hit:boolean}[]=[];
  letters.forEach((char,index)=>{
    const last=runs[runs.length-1],hit=marked.has(index);
    if(last&&last.hit===hit)last.value+=char;
    else runs.push({value:char,hit});
  });
  return runs.map((run,index)=>run.hit?<mark key={index}>{run.value}</mark>:run.value);
}

export default function ReportSectionFinder({report}:{report:MarketingReport}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [entries,setEntries]=useState<SectionEntry[]>([]);
  const [limit,setLimit]=useState(resultStep);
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
      <label>찾을 항목<input ref={input} type="search" value={query} onChange={event=>{setQuery(event.target.value);setLimit(resultStep);}} placeholder="예: SEO, 경쟁사, 우선 할 일"/></label>
      {!query&&<div className="finder-suggestions" aria-label="자주 찾는 항목">{['예약','체크리스트','수정 위치'].map(word=><button key={word} type="button" onClick={()=>{setQuery(word);setLimit(resultStep);input.current?.focus();}}>{word}</button>)}</div>}
      {query&&<button type="button" className="finder-clear" onClick={()=>{setQuery('');setLimit(resultStep);input.current?.focus();}}>검색어 지우기</button>}
      {terms.length>0&&<p role="status">{results.length?`검색 결과 ${results.length}개 · ${Math.min(limit,results.length)}개 표시`:'일치하는 항목이 없습니다. 단어를 줄이거나 검색어를 지워 다시 찾아보세요.'}</p>}
      {results.length>0&&<ul>{results.slice(0,limit).map(item=><li key={item.id}><a href={`#${item.id}`} onClick={event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        if(revealReportTarget(item.id)){event.preventDefault();setOpen(false);}
      }}><strong>{highlightedTitle(item.label,terms)}</strong><span>{item.chapter}</span></a></li>)}</ul>}
      {results.length>limit&&<button type="button" className="finder-more" onClick={()=>setLimit(n=>n+resultStep)}>다음 {Math.min(resultStep,results.length-limit)}개 더 보기</button>}
    </div>
  </div>;
}
