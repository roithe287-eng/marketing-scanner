"use client";
import { useEffect, useId, useRef, useState } from 'react';
import {retentionTime} from '@/lib/reportRetention';
import {requestJson} from '@/lib/client/request';
import type { MarketingReport } from '@/lib/reportSchema';
export default function ShareButton({report,competitorLoading=false,onShareCreated,privateReportId}:{report:MarketingReport;privateReportId?:string;competitorLoading?:boolean;onShareCreated?:(saved:MarketingReport)=>void}) {
  const tooltipId=useId();
  const wrapper=useRef<HTMLDivElement>(null);
  const [showDetails,setShowDetails]=useState(false);
  const [loading,setLoading] = useState(false);
  const [url,setUrl] = useState('');
  const [expiresAt,setExpiresAt]=useState<number|null>(null);
  const [copied,setCopied] = useState(false);
  const [manual,setManual]=useState(false);
  const [error,setError] = useState('');
  const busy = useRef(false);
  const active=useRef<AbortController|null>(null);
  const initialReport=useRef(report);
  const currentReport=useRef(report);
  const savedReport=useRef<MarketingReport|null>(null);
  currentReport.current=report;
  useEffect(()=>{
    // The parent retains the exact saved snapshot so later edits keep its original expiry.
    if(savedReport.current===report)return;
    active.current?.abort();active.current=null;
    const retained=!privateReportId&&report===initialReport.current?report.sharedRetention:undefined;
    savedReport.current=retained?report:null;
    setUrl(retained?`${window.location.origin}/r/${retained.reportId}`:'');
    setExpiresAt(retained?.expiresAt??(privateReportId?report.sharedRetention?.expiresAt:null)??null);
    setManual(false);setCopied(false);setShowDetails(false);setError('');busy.current=false;setLoading(false);
  },[report,privateReportId]);
  useEffect(()=>()=>active.current?.abort(),[]);
  useEffect(()=>{if(!copied)return;const timer=setTimeout(()=>setCopied(false),2200);return()=>clearTimeout(timer);},[copied]);
  useEffect(()=>{if(!showDetails)return;const close=(event:PointerEvent)=>{if(event.target instanceof Node&&!wrapper.current?.contains(event.target))setShowDetails(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[showDetails]);
  async function share() {
    if (busy.current || competitorLoading) return;
    busy.current=true;setManual(false);setLoading(true);setError('');setCopied(false);
    const snapshot=report;
    let savedSnapshot:MarketingReport|undefined;
    const controller=new AbortController();active.current=controller;
    const isCurrent=()=>!controller.signal.aborted&&(currentReport.current===snapshot||currentReport.current===savedSnapshot);
    try {
      let link=savedReport.current===snapshot?url:'';
      if (!link) {
        const data=await requestJson<{id?:unknown;createdAt?:unknown;expiresAt?:unknown}>('/api/share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(privateReportId?{privateReportId}:{report:snapshot}),signal:controller.signal},15000);
        if(typeof data.id!=='string'||data.id===privateReportId||!/^[A-Za-z0-9]{4,12}$/.test(data.id))throw new Error('공유 링크를 생성하지 못했습니다.');
        if(controller.signal.aborted||currentReport.current!==snapshot) return;
        if(typeof data.createdAt!=='number'||!Number.isFinite(data.createdAt)||typeof data.expiresAt!=='number'||!Number.isFinite(data.expiresAt))throw new Error('보관 만료일을 확인하지 못했습니다.');
        setExpiresAt(data.expiresAt);
        const saved={...snapshot,sharedRetention:{reportId:data.id,createdAt:data.createdAt,expiresAt:data.expiresAt}};
        savedSnapshot=saved;
        savedReport.current=onShareCreated?saved:snapshot;
        link=`${window.location.origin}/r/${data.id}`;setUrl(link);onShareCreated?.(saved);
      }
      if(!isCurrent())return;
      try {await navigator.clipboard.writeText(link);if(isCurrent())setCopied(true);} catch {if(isCurrent()){setManual(true);setShowDetails(true);}}
    } catch(error) {if(!controller.signal.aborted&&currentReport.current===snapshot)setError(error instanceof Error?error.message:'공유 링크 생성에 실패했습니다. 잠시 후 다시 시도해주세요.');}
    finally {if(active.current===controller&&!controller.signal.aborted){active.current=null;busy.current=false;setLoading(false);setShowDetails(true);}}
  }
  return <div ref={wrapper} className="report-share" data-hide-on-export
    onMouseEnter={()=>setShowDetails(true)} onMouseLeave={e=>{if(!e.currentTarget.contains(document.activeElement))setShowDetails(false);}}
    onFocus={()=>setShowDetails(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&!e.currentTarget.matches(':hover'))setShowDetails(false);}}
    onKeyDown={e=>{
      if(e.key!=='Escape')return;
      e.currentTarget.querySelector('button')?.focus();
      setShowDetails(false);
    }}>
    <button type="button" className="report-share-button rounded-full border px-5 py-3 text-sm font-bold disabled:opacity-50" aria-describedby={tooltipId} disabled={loading || competitorLoading} onClick={share}>{competitorLoading?'추가 분석이 끝나면 공유 가능':loading?'공유 링크 생성 중...':copied?'링크가 복사되었습니다':url?'링크 다시 복사':privateReportId?'공유 링크 따로 만들기':'결과 보관·링크 복사'}</button>
    <div id={tooltipId} role="note" aria-label="공유 링크 보관 기간" className="report-share-tooltip" hidden={!showDetails}>
      <strong>{url?'보관된 보고서 링크':'보고서 공유'}</strong>{url&&<a href={url} target="_blank" rel="noopener noreferrer"><span>{url.slice(0,url.lastIndexOf('/')+1)}<wbr/>{url.slice(url.lastIndexOf('/')+1)}</span></a>}
      <p>{expiresAt?`${retentionTime(expiresAt)}에 자동 만료됩니다.`:'최대 7일간 보관됩니다.'}</p>
      {privateReportId&&<p>비공개 원본은 유지됩니다. 별도 공유 링크를 만들어 같은 기한까지 공개합니다.</p>}
      <p>링크를 받은 사람은 만료 전까지 보고서를 열 수 있습니다.</p>
    </div>
    <span className="sr-only" role="status" aria-live="polite">{copied?'보고서 링크를 복사했습니다.':''}</span>
    {manual&&url&&<label className="share-manual">아래 주소를 선택해 직접 복사하세요<input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label>}
    {error && <p role="alert" className="text-xs text-jm-red">{error}</p>}
  </div>;
}
