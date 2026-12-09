'use client';
import React,{useEffect,useRef} from 'react';
import {revealReportTarget} from './ReportJumpLink';

export default function ReportAnchorNavigation(){
  const marker=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const report=marker.current?.closest('#report-area');
    if(!report)return;
    const follow=(event:MouseEvent)=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
      const link=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="#"]'):null;
      if(!link||!report.contains(link)||link.target&&link.target!=='_self')return;
      let id:string;try{id=decodeURIComponent(link.hash.slice(1));}catch{return;}
      if(id&&revealReportTarget(id))event.preventDefault();
    };
    const openHash=()=>{
      let id:string;
      try{id=decodeURIComponent(window.location.hash.slice(1));}catch{return;}
      if(id)revealReportTarget(id,false);
    };
    document.addEventListener('click',follow);
    window.addEventListener('hashchange',openHash);
    return ()=>{
      document.removeEventListener('click',follow);
      window.removeEventListener('hashchange',openHash);
    };
  },[]);
  return <span ref={marker} hidden/>;
}
