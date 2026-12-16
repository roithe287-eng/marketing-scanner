"use client";

import React, {useEffect, useState} from 'react';
import {retentionTime} from '@/lib/reportRetention';
import ScannerIcon from '@/components/report/ScannerIcon';
import type {AccessState} from './useAccess';

type Reports=NonNullable<AccessState['reports']>;
export default function ReportArchive({reports,single}:{reports:Reports;single:boolean}) {
  const [kind,setKind]=useState<'all'|'private'|'shared'>('all');
  const [query,setQuery]=useState('');
  const [now,setNow]=useState(Date.now);
  // A report copied from an older result may expire well before seven days.
  useEffect(()=>{
    const next=reports.reduce((time,row)=>row.expiresAt&&row.expiresAt>now?Math.min(time,row.expiresAt):time,Infinity);
    const tick=()=>setNow(Date.now());
    const timer=Number.isFinite(next)?setTimeout(tick,Math.max(0,next-Date.now()+20)):undefined;
    window.addEventListener('pageshow',tick);
    document.addEventListener('visibilitychange',tick);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener('pageshow',tick);
      document.removeEventListener('visibilitychange',tick);
    };
  },[reports,now]);

  const all=reports.filter(r=>r.expiresAt==null || r.expiresAt>now);
  const needle=query.toLocaleLowerCase().trim();
  const matched=all.filter(row=>[row.title,row.url].some(x=>x.toLocaleLowerCase().includes(needle)));
  const tabs=[
    {id:'all',label:'전체',rows:matched},
    {id:'private',label:single?'계정 보관':'비교용',rows:matched.filter(row=>row.isPrivate===true)},
    {id:'shared',label:'공유 링크',rows:matched.filter(row=>row.isPrivate===false)},
  ] as const;
  const list=tabs.find(t=>t.id===kind)?.rows??[];
  const filters=!single&&reports.some(r=>r.isPrivate!=null);
  if (!all.length) return <div role="status" className="access-empty">
    {reports.length?'열람 기한이 끝났습니다.':'아직 보관한 보고서가 없습니다.'} {!single&&'진단 결과 화면에서 보고서를 보관하세요.'}
  </div>;
  return <>
    {!single&&<div className="msa-controls">
      <label className="msa-search"><ScannerIcon name="search" size={18}/>
        <input type="search" autoComplete="off" aria-label="보관한 결과 검색" placeholder="사이트명 또는 주소 검색"
          value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      {filters&&<div className="msa-tabs" role="group" aria-label="보관 방식">
        {tabs.map(t=><button key={t.id} type="button" aria-pressed={kind===t.id} onClick={()=>setKind(t.id)}>
          {t.label} <b>{t.rows.length}</b>
        </button>)}
      </div>}
      <span className="msx-sr" role="status">보관한 진단 {all.length}개 중 {list.length}개 표시</span>
    </div>}
    {list.length?<ul>
      {list.map(report=><li key={report.id}>
        <div>
          <div className="msb-archive">
            {report.isPrivate!=null&&<span data-private={report.isPrivate}>
              <ScannerIcon name={report.isPrivate?'storage':'link'} size={15}/>
              {report.isPrivate ? single?'계정 보관':'비교용 보관' : '공유 링크'}
            </span>}
            {report.createdAt!=null&&<time dateTime={new Date(report.createdAt).toISOString()}>보관 · {retentionTime(report.createdAt)}</time>}
          </div>
          <h3>{report.title}</h3>
          {report.url!==report.title&&<p>{report.url}</p>}
          {report.expiresAt!=null&&<time className="msa-expiry" dateTime={new Date(report.expiresAt).toISOString()}>
            <ScannerIcon name="clock" size={16}/> 열람 종료 · {retentionTime(report.expiresAt)}
          </time>}
        </div>
        <a href={'/r/'+report.id}>결과 열기 <ScannerIcon name="arrow" size={17}/></a>
      </li>)}
    </ul>:<div className="access-empty msa-none">조건에 맞는 보고서가 없습니다.
      <button type="button" onClick={()=>{setQuery('');setKind('all');}}>전체 보기</button>
    </div>}
  </>;
}
