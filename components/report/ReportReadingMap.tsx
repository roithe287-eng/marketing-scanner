'use client';

import React,{useEffect,useRef,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {visitKey,nextUnvisited,visibleReturnAnchor} from '@/lib/reportReadingMap';
import type {ReviewCheck} from '@/lib/reportReviewChecks';
import ReportReviewChecks from './ReportReviewChecks';
import {REPORT_CHAPTERS,watchDisclosures} from './ReportChapter';
import {revealReportTarget} from './ReportJumpLink';
import {useReportSelection} from './ReportWorkspace';

type Topic={id:string;label:string;chapter:string};
type Place={label:string;id:string;hash:string;offset:number;y:number;focus?:HTMLElement;question?:string};
type Trail={past:Place[];future:Place[]};
const edges:Record<string,string>={'report-top':'진단 레이더','report-header':'진단 요약','report-toc':'보고서 목차','report-end':'마무리'};
const compact='(max-width: 99rem)';
const visible=(el?:HTMLElement|null)=>!!el?.getClientRects().length&&!!el.getBoundingClientRect().height;
function Icon({kind}:{kind:'map'|'back'|'forward'|'fold'|'close'|'tick'}){
  const paths={map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',back:'M9 5l-6 6 6 6M3 11h12a6 6 0 0 1 6 6v2',forward:'M15 5l6 6-6 6m6-6H9a6 6 0 0 0-6 6v2',fold:'M6 9l6 6 6-6',close:'M6 6l12 12M18 6L6 18',tick:'M4 12l5 5L20 6'};
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[kind]}/></svg>;
}

function currentPlace(root:HTMLElement,current:string,topics:Topic[],trigger?:HTMLElement):Place {
  const clicked=trigger&&!trigger.closest('.reader-dock,.report-nav,.section-finder-body')&&visible(trigger)?trigger:undefined;
  // A dock button gets focus before click. Preserve the destination inside the report,
  // so a forward trip lands on the selected excerpt instead of the start of its panel.
  const id=!clicked&&visibleReturnAnchor(location.hash,key=>{
    const el=document.getElementById(key);
    return el&&root.contains(el)&&!el.closest('.reader-dock')?el.getBoundingClientRect():undefined;
  },innerHeight);
  const source=clicked||(id?document.getElementById(id):undefined);
  const owner=source?.closest<HTMLElement>('[id]:not(a,button)')||document.getElementById(current);
  const anchor=id?source:owner?.closest<HTMLElement>('[data-report-item][id]')||owner;
  const region=owner?.closest<HTMLElement>('[data-report-panel],.report-chapter,#report-header,#report-top,#report-end')?.id||current;
  const label=topics.find(t=>t.id===region)?.label||edges[region]||REPORT_CHAPTERS.find(([id])=>'report-'+id===region)?.[1]||'보고서';
  const focus=source||owner||undefined;
  const question=root.querySelector<HTMLElement>('.briefing-reader [data-report-item]:not([hidden])')?.id;
  return {label,id:anchor?.id||current,hash:location.hash,offset:focus?.getBoundingClientRect().top||0,y:window.scrollY,focus,question};
}

function restore(place:Place){
  const question=place.question&&document.getElementById(place.question);
  if(question&&question.hidden&&place.focus?.closest('.briefing-reader'))revealReportTarget(question.id,false);
  const anchor=document.getElementById(place.id);
  if(!visible(place.focus)||!visible(anchor))revealReportTarget(place.id,false);
  history.replaceState(history.state,'',location.pathname+location.search+place.hash);
  // Wait for filtered items, selected questions and ancestor disclosures to reflow.
  const align=()=>{
    const anchorNow=document.getElementById(place.id);
    const focus=place.focus&&visible(place.focus)&&anchorNow?.contains(place.focus)?place.focus:anchorNow;
    const top=visible(focus)&&focus?window.scrollY+focus.getBoundingClientRect().top-place.offset:place.y;
    window.scrollTo({top,behavior:'instant'});
    if(focus&&visible(focus)){
      if(!focus.matches('a,button,summary,input,textarea,select'))focus.tabIndex=-1;
      focus.focus({preventScroll:true});
    }
  };
  let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(align);});
  return ()=>cancelAnimationFrame(frame);
}

export default function ReportReadingMap({report,checks}:{report:MarketingReport;checks:ReviewCheck[]}){
  const current=useReportSelection()?.current||'report-top';
  const [topics,setTopics]=useState<Topic[]>([]);
  const [visited,setVisited]=useState<string[]>([]);
  const [open,setOpen]=useState(false);
  const [checksOpen,setChecksOpen]=useState(false);
  const checksToggle=useRef<HTMLButtonElement>(null);
  const [browse,setBrowse]=useState('');
  const [trail,setTrail]=useState<Trail>({past:[],future:[]});
  const dock=useRef<HTMLDivElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const cursor=useRef(current);
  const cancelRestore=useRef<(()=>void)|undefined>(undefined);
  useEffect(()=>()=>cancelRestore.current?.(),[]);
  const key=visitKey([locationKey(report),report.url,report.pageEvidence?.capturedAt].join('|'));
  const reviewKey=visitKey([report.url,report.pageEvidence?.capturedAt||locationKey(report)].join('|'),'reviewed');
  const active=topics.find(t=>t.id===current);
  const chapter=active?.chapter||REPORT_CHAPTERS.find(([id])=>'report-'+id===current)?.[0];
  const expanded=browse||chapter;
  const heading=active?.label||edges[current]||REPORT_CHAPTERS.find(([id])=>id===chapter)?.[1]||'진단 지도';
  const previous=trail.past.at(-1),next=trail.future.at(-1);

  useEffect(()=>{
    cursor.current=current;
    setBrowse('');
  },[current]);
  useEffect(()=>{
    const media=window.matchMedia(compact);
    const size=()=>{setOpen(!media.matches);setChecksOpen(!media.matches);};
    size();media.addEventListener('change',size);
    const dismiss=(event:Event)=>{
      if(!media.matches||!(event.target instanceof Node))return;
      if(!dock.current?.querySelector('.reader-map')?.contains(event.target))setOpen(false);
      if(!dock.current?.querySelector('.reader-checks')?.contains(event.target))setChecksOpen(false);
    };
    const escape=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&dock.current?.contains(document.activeElement)){
        if(checksToggle.current?.closest('.reader-checks')?.contains(document.activeElement)){
          setChecksOpen(false);checksToggle.current.focus();
        }else if(toggle.current?.closest('.reader-map')?.contains(document.activeElement)){
          setOpen(false);toggle.current.focus();
        }
      }
    };
    document.addEventListener('keydown',escape);
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('focusin',dismiss);
    return ()=>{
      media.removeEventListener('change',size);
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('focusin',dismiss);
      document.removeEventListener('keydown',escape);
    };
  },[]);
  useEffect(()=>{
    const root=document.getElementById('report-area');
    if(!root)return;
    const items=Array.from(root.querySelectorAll<HTMLElement>('[data-report-panel]'),node=>({
      id:node.id,label:node.getAttribute('aria-label')||node.id,chapter:node.closest<HTMLElement>('[data-chapter]')!.dataset.chapter!
    }));
    setTopics(items);
    try{
      const stored:unknown=JSON.parse(sessionStorage.getItem(key)||'[]');
      if(Array.isArray(stored))setVisited(items.map(t=>t.id).filter(id=>stored.includes(id)));
    }catch{/* Navigation still works without browser storage. */}
  },[report,key]);
  useEffect(()=>{
    const root=document.getElementById('report-area');
    if(!root||!topics.length)return;
    const remember=(id:string)=>{
      if(!topics.some(t=>t.id===id))return;
      setVisited(prev=>prev.includes(id)?prev:[...prev,id]);
    };
    let trigger:HTMLElement|undefined;
    let clearTrigger:ReturnType<typeof setTimeout>|undefined;
    const capture=(event:MouseEvent)=>{
      trigger=event.target instanceof Element?event.target.closest<HTMLElement>('a,button')||undefined:undefined;
      clearTimeout(clearTrigger);
      clearTrigger=setTimeout(()=>{trigger=undefined;},0);
    };
    const depart=()=>{
      const place=currentPlace(root,cursor.current,topics,trigger);
      setTrail(old=>({past:[...old.past.slice(-29),place],future:[]}));
      if(window.matchMedia(compact).matches){setOpen(false);setChecksOpen(false);}
    };
    const openHash=()=>setTrail({past:[],future:[]});
    const stopWatching=watchDisclosures(root,'reader-open',changes=>{
      if(document.hidden)return;
      const seen=new Set<string>();
      for(const el of changes){
        if(!el.open||!root.contains(el))continue;
        const panel=el.closest('[data-report-panel]');
        if(!panel||seen.has(panel.id))continue;
        const box=el.getBoundingClientRect();
        if(box.height>0&&box.top<innerHeight&&box.bottom>0)seen.add(panel.id);
      }
      seen.forEach(remember);
    });
    const arrived=(event:Event)=>{
      const panel=(event as CustomEvent<HTMLElement>).detail.closest('[data-report-panel]');
      if(panel)remember(panel.id);
    };
    root.addEventListener('click',capture,true);
    document.addEventListener('report:depart',depart);
    document.addEventListener('report:arrived',arrived);
    window.addEventListener('hashchange',openHash);
    return ()=>{
      root.removeEventListener('click',capture,true);
      clearTimeout(clearTrigger);
      stopWatching();
      document.removeEventListener('report:depart',depart);
      document.removeEventListener('report:arrived',arrived);
      window.removeEventListener('hashchange',openHash);
    };
  },[topics]);
  useEffect(()=>{
    if(visited.length)try{sessionStorage.setItem(key,JSON.stringify(visited));}catch{/* tab memory only */}
  },[key,visited]);
  useEffect(()=>{
    if(!active)return;
    const timer=setTimeout(()=>{
      const el=document.getElementById(active.id);
      if(!el||!visible(el)||document.hidden||el.getBoundingClientRect().bottom<145)return;
      // Passing a collapsed heading or jumping across the page is not a visit.
      if(el.querySelector(':scope > .section-reading:not([open])')&&!el.querySelector(':scope > .report-section-diagram,:scope > .local-priority'))return;
      setVisited(prev=>prev.includes(active.id)?prev:[...prev,active.id]);
    },650);
    return ()=>clearTimeout(timer);
  },[active]);
  useEffect(()=>{
    const nav=dock.current?.querySelector('.reader-map .map-body');
    const selected=nav?.querySelector('[aria-current="location"]');
    if(!open||!nav||!selected||browse)return;
    const target=selected.getBoundingClientRect(),box=nav.getBoundingClientRect();
    if(target.bottom>box.bottom||target.top<box.top)nav.scrollTop+=target.top-box.top-box.height/3;
  },[current,open,browse]);

  if(!topics.length)return null;
  const upcoming=nextUnvisited(topics.map(t=>t.id),current,visited);
  const upcomingLabel=topics.find(t=>t.id===upcoming)?.label;
  function travel(back:boolean){
    const root=document.getElementById('report-area');
    const target=back?previous:next;
    if(!root||!target)return;
    const here=currentPlace(root,current,topics,document.activeElement instanceof HTMLElement?document.activeElement:undefined);
    setTrail(back?{past:trail.past.slice(0,-1),future:[...trail.future,here]}:{past:[...trail.past,here],future:trail.future.slice(0,-1)});
    if(window.matchMedia(compact).matches){setOpen(false);setChecksOpen(false);}
    cancelRestore.current?.();
    cancelRestore.current=restore(target);
  }
  const link=(id:string,label:string)=><a key={id} href={'#'+id} aria-current={current===id?'location':undefined} data-visited={visited.includes(id)||undefined}>
    <span className="map-pin" aria-hidden="true">{visited.includes(id)&&current!==id&&<Icon kind="tick"/>}</span>
    {label}{visited.includes(id)&&<span className="sr-only">방문함</span>}
  </a>;
  return <div ref={dock} className="reader-dock" data-hide-on-export>
    <nav className="reader-map" aria-label="보고서 구역 지도">
      <button type="button" ref={toggle} className="map-toggle" aria-expanded={open} aria-controls="report-map-body" onClick={()=>{
        setBrowse('');setOpen(!open);
        if(window.matchMedia(compact).matches)setChecksOpen(false);
      }}>
        <Icon kind="map"/><span><strong>보고서 지도</strong><span className="map-current">{heading}</span></span>
        <span className="map-count">방문 {visited.length}/{topics.length}</span><Icon kind="fold"/>
      </button>
      <div className="map-body" hidden={!open} id="report-map-body">
        <section className="map-progress" aria-label="방문한 세부 구역">
          <progress aria-label="방문한 구역 수" max={topics.length} value={visited.length}/>
          {upcoming&&<a className="map-next-section" href={'#'+upcoming}><span><small>다음 미방문 구역</small><strong>{upcomingLabel}</strong></span><span aria-hidden="true">→</span></a>}
          {visited.length===topics.length&&<p><Icon kind="tick"/>모든 구역을 방문했습니다</p>}
        </section>
        <div className="map-start">{link('report-top','진단 레이더')}{link('report-header','진단 요약')}</div>
        {REPORT_CHAPTERS.map(([id,title],i)=>{
          const group=topics.filter(t=>t.chapter===id);
          if(!group.length)return null;
          const groupId='map-group-'+id;
          return <div key={id} className="map-chapter" data-active={chapter===id||undefined}>
            <div className="map-group">
              <a href={'#report-'+id} aria-current={current==='report-'+id?'location':undefined}><b>{i+1}</b><span>{title}
                <span className="map-segments" aria-hidden="true">{group.map(t=><i key={t.id} data-visited={visited.includes(t.id)||undefined} data-current={current===t.id||undefined}/>)}</span>
              </span></a>
              <button type="button" aria-expanded={expanded===id} aria-controls={groupId} aria-label={title+' 세부 구역'} onClick={()=>setBrowse(expanded===id?'none':id)}><Icon kind="fold"/></button>
            </div>
            <div className="map-list" id={groupId} hidden={expanded!==id}>{group.map(t=>link(t.id,t.label))}</div>
          </div>;
        })}
        <div className="map-bottom">{link('report-end','마무리')}<span>● 현재　✓ 방문</span></div>
      </div>
    </nav>
    <div className="reader-tools">
      <ReportReviewChecks key={reviewKey} storageKey={reviewKey} current={current} open={checksOpen} toggleRef={checksToggle}
        checks={checks.filter(check=>topics.some(t=>t.id===check.panel))} onToggle={()=>{
          setChecksOpen(!checksOpen);
          if(window.matchMedia(compact).matches)setOpen(false);
        }}/>
      {(previous||next)&&<aside className="reader-return" aria-label="최근 본 위치">
        {previous&&<button type="button" className="map-back" aria-label={'이전 봤던 페이지 다시 가기 · '+previous.label} onClick={()=>travel(true)}>
          <Icon kind="back"/><span><strong>이전 봤던 페이지 다시 가기</strong><small>{previous.label}</small></span><b>이전 위치</b>
        </button>}
        {next&&<button type="button" className="map-forward" title={'다시 앞으로 · '+next.label} aria-label={'다시 앞으로 · '+next.label} onClick={()=>travel(false)}><Icon kind="forward"/><span>{next.label}</span></button>}
      </aside>}
    </div>
  </div>;
}

function locationKey(report:MarketingReport){return report.sharedRetention?.reportId||report.pageEvidence?.capturedAt||'legacy';}
