'use client';
import React,{useEffect,useRef,useState} from 'react';
import {revealReportTarget} from './ReportJumpLink';

function readingPosition(report:HTMLElement,source:HTMLElement|null){
  const nav=report.querySelector('.report-nav')?.getBoundingClientRect();
  const pinned=source?.closest('.report-nav');
  // When a sticky chapter tab is used, remember the content underneath it.
  const line=Math.max(0,Math.min(window.innerHeight-1,Math.ceil((nav?.bottom||0)+12)));
  const visible=document.elementFromPoint(window.innerWidth/2,line);
  const anchor=!pinned&&source&&report.contains(source)?source:visible instanceof HTMLElement&&report.contains(visible)?visible:report;
  const section=anchor.closest<HTMLElement>('[id]')||report;
  return {anchor,section,focus:source,top:anchor.getBoundingClientRect().top,sectionTop:section.getBoundingClientRect().top,x:window.scrollX,y:window.scrollY};
}
type ReadingPosition=ReturnType<typeof readingPosition>;

export default function ReportReturnButton(){
  const marker=useRef<HTMLSpanElement>(null);
  const goBack=useRef<()=>void>(()=>{});
  const [canReturn,setCanReturn]=useState(false);
  const [inReport,setInReport]=useState(false);
  useEffect(()=>{
    const report=marker.current?.closest<HTMLElement>('#report-area');
    if(!report)return;
    const scope=crypto.randomUUID();
    const origins:ReadingPosition[]=[];
    const urls=[window.location.href];
    let depth=0,revision=0,pending=false;
    let handledUrl=window.location.href;
    const observer=new IntersectionObserver(([entry])=>setInReport(entry.isIntersecting));
    observer.observe(report);
    const navigate=(event:Event)=>{
      const {hash,source}= (event as CustomEvent<{hash:string;source?:HTMLElement}>).detail;
      const target=event.target;
      if(!(target instanceof HTMLElement))return;
      event.preventDefault();
      const same=window.location.hash===hash;
      if(same&&target.getClientRects().length&&Math.abs(target.getBoundingClientRect().top-(parseFloat(getComputedStyle(target).scrollMarginTop)||0))<3)return;
      ++revision;pending=false;
      const active=source||(document.activeElement instanceof HTMLElement?document.activeElement:null);
      origins.length=depth;
      origins.push(readingPosition(report,active));
      urls.length=depth+1;
      urls[depth]=window.location.href;
      if(history.state?.reportJump?.scope!==scope||history.state.reportJump.depth!==depth)
        window.history.replaceState({...history.state,reportJump:{scope,depth}},'');
      ++depth;
      window.history.pushState({...history.state,reportJump:{scope,depth}},'',hash);
      handledUrl=window.location.href;urls.push(handledUrl);setCanReturn(true);
    };
    const restore=(place:ReadingPosition)=>{
      const visit=++revision;
      if(place.section.isConnected)revealReportTarget(place.section.id,false);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(visit!==revision)return;
        const visible=(el:HTMLElement|null)=>el?.isConnected&&el.getClientRects().length;
        if(place.anchor.isConnected){
          for(let el:HTMLElement|null=place.anchor;el;el=el.parentElement)if(el instanceof HTMLDetailsElement)el.open=true;
        }
        const y=visible(place.anchor)?window.scrollY+place.anchor.getBoundingClientRect().top-place.top:
          visible(place.section)?window.scrollY+place.section.getBoundingClientRect().top-place.sectionTop:place.y;
        window.scrollTo({left:place.x,top:y,behavior:'instant'});
        const focus=visible(place.focus)?place.focus:place.section;
        if(focus&&visible(focus)){
          if(!focus.matches('a[href],button,input,select,textarea,summary,[tabindex]'))focus.tabIndex=-1;
          focus.focus({preventScroll:true});
        }
      }));
    };
    const openHash=()=>{
      let id='';try{id=decodeURIComponent(window.location.hash.slice(1));}catch{return;}
      if(id)revealReportTarget(id,false);
    };
    const onPop=()=>{
      const entry=history.state?.reportJump,url=window.location.href;
      // The app router may replace a fragment entry's state while rendering.
      // Only recover adjacent URLs from jumps made by this mounted report.
      let next:number|undefined;
      if(entry?.scope===scope&&urls[entry.depth]===url)next=entry.depth;
      else if(depth>0&&urls[depth-1]===url)next=depth-1;
      else if(urls[depth+1]===url)next=depth+1;
      const place=next!==undefined&&next<depth?origins[next]:undefined;
      ++revision;pending=false;handledUrl=url;
      depth=next??0;
      if(next===undefined){origins.length=0;urls.splice(0,urls.length,url);}
      setCanReturn(depth>0);
      if(place)restore(place);else openHash();
    };
    const onHash=()=>{if(handledUrl!==window.location.href)onPop();};
    const follow=(event:MouseEvent)=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
      const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="#"]'):null;
      if(!link||!report.contains(link)||link.target&&link.target!=='_self')return;
      let id:string;try{id=decodeURIComponent(link.hash.slice(1));}catch{return;}
      if(id&&revealReportTarget(id,true,link))event.preventDefault();
    };
    goBack.current=()=>{
      if(!pending&&depth>0&&window.location.href===urls[depth]){pending=true;window.history.back();}
    };
    report.addEventListener('report:navigate',navigate);
    document.addEventListener('click',follow);
    window.addEventListener('popstate',onPop);window.addEventListener('hashchange',onHash);
    return ()=>{
      ++revision;goBack.current=()=>{};observer.disconnect();
      report.removeEventListener('report:navigate',navigate);document.removeEventListener('click',follow);
      window.removeEventListener('popstate',onPop);window.removeEventListener('hashchange',onHash);
    };
  },[]);
  return <><span ref={marker} hidden/>{canReturn&&inReport&&<button type="button" className="report-return-button" data-hide-on-export
    aria-label="이전 영역으로 돌아가기" onClick={()=>goBack.current()}><span aria-hidden="true">←</span>이전 영역</button>}</>;
}
