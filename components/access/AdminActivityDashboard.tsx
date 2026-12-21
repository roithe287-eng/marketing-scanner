"use client";
import React, { useEffect, useState } from 'react';
import { type ActivityStats, type AdminOverview, type ActivityPeriod } from '@/lib/saas/activityTypes';
import AdminUsageTable from './AdminUsageTable';
import { koreanTime } from './activityFormat';
import ActivityChart from './ActivityChart';
import {actors,overviewData,numberText as n,type Metric,type Scope,type Status} from '@/lib/adminCharts';
export function ActivityMetrics({stats}:{stats:ActivityStats}){
  const pending=Math.max(0,(stats.analyze_started||0)-(stats.analyze_success||0)-(stats.analyze_failed||0)-(stats.analyze_limited||0));
  return <div className="admin-metrics admin-flow-metrics">
    <article><span>URL 진단 호출</span><strong>{n(stats.analyze_started)}<small>회</small></strong><p>서버가 접수한 진단 요청</p></article>
    <article><span>호출 완료</span><strong>{n(stats.analyze_success)}<small>회</small></strong><p>제한 분석 {n(stats.analyze_limited)} · 실패 {n(stats.analyze_failed)} · 결과 미확인 {n(pending)}</p></article>
    <article><span>PDF 생성 완료</span><strong>{n(stats.pdf_ready)}<small>회</small></strong><p>요청 {n(stats.pdf_requested)} · 실패 {n(stats.pdf_failed)}</p></article>
    <article><span>브라우저 다운로드</span><strong>{n(stats.pdf_save)}<small>회</small></strong><p>다운로드 요청 전달 · 열기 {n(stats.pdf_open)}</p></article>
    <article><span>PDF 저장 완료 확인</span><strong>{n(stats.pdf_saved)}<small>회</small></strong><p>파일 쓰기·닫기 완료 보고</p></article>
    <article><span>파일 저장 시도</span><strong>{n(stats.pdf_save_started)}<small>회</small></strong><p>취소 {n(stats.pdf_save_cancelled)} · 실패 {n(stats.pdf_save_failed)}</p></article>
  </div>;
}
export default function AdminActivityDashboard({revision,pending,onSelect,onPending}:{revision:number;pending:number;onSelect:(id:string)=>void;onPending:()=>void}){
  const [data,setData]=useState<AdminOverview|null>(null),[error,setError]=useState('');
  const [period,setPeriod]=useState<ActivityPeriod>('30'),[group,setGroup]=useState<Scope>('all');
  const [metric,setMetric]=useState<Metric>('analyze_success');
  const [status,setStatus]=useState<Status>('all');
  const [retry,setRetry]=useState(0);
  const [clear,setClear]=useState(0);
  function jump(filter:Status){
    setGroup('customers');setStatus(filter);setClear(v=>v+1);
    requestAnimationFrame(()=>{
      const target=document.getElementById('ad-breakdown');
      target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});
    });
  }
  useEffect(()=>{
    const controller=new AbortController();
    let reading=false;
    async function load(){
      if(reading)return;
      reading=true;
      try{
        const r=await fetch('/api/admin?view=overview',{cache:'no-store',signal:controller.signal});const d=await r.json();
        if(!r.ok){if(r.status===401||r.status===403){setData(null);window.location.replace('/login');}throw Error(d.message||'집계를 불러오지 못했습니다.');}
        if(!controller.signal.aborted){setData(d);setError('');}
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'집계를 불러오지 못했습니다.');}
      finally{reading=false;}
    }
    void load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load();},60000);
    return()=>{controller.abort();window.clearInterval(timer);};
  },[revision,retry]);
  const view=data?overviewData(data,period,group,metric):null;
  return <section id="admin-dashboard" className="admin-dashboard" aria-busy={!data&&!error} tabIndex={-1}>
    <div className="admin-section-head"><h2>계정 현황</h2>
      <p className="access-muted">{data?<>{koreanTime(data.updatedAt)} 기준 <span>· 이용 집계 1분마다 갱신</span></>:error?'집계 미확인':'집계 불러오는 중…'}</p>
    </div>
    {error&&<div role="alert" className="access-error">{error} {data&&'마지막으로 확인한 집계를 표시합니다.'}
      <button type="button" className="access-secondary" onClick={()=>setRetry(v=>v+1)}>다시 시도</button></div>}
    {data&&view&&<>
      <p className="access-muted">본사 검증용 계정과 이용 이력은 고객 수와 이용 통계에서 제외합니다.</p>
      <div className="ad-totals">
        <button type="button" onClick={()=>jump('approved')}><span>승인 유효</span><strong>{n(data.accounts.approved)}</strong><small>활성화 대기 포함</small></button>
        <button type="button" onClick={()=>jump('waiting')}><span>활성화 대기</span><strong>{n(data.accounts.unactivated)}</strong><small>비밀번호 설정 전</small></button>
        <button type="button" onClick={()=>jump('inactive')}><span>중지·기간 종료</span><strong>{n(data.accounts.inactive)}</strong><small>이용 불가 계정</small></button>
        <button type="button" onClick={onPending}><span>문의 검토 대기</span><strong>{n(pending)}</strong><small>최근 문의 기준</small></button>
      </div>
      <div className="admin-dashboard-controls">
        <div role="group" aria-label="집계 기간">{([['1','오늘'],['7','7일'],['30','30일'],['all','누적 전체']] as const).map(([id,label])=>
          <button key={id} type="button" onClick={()=>setPeriod(id)} aria-pressed={period===id}>{label}</button>)}</div>
        <label>이용 주체 <select value={group} onChange={e=>{setGroup(e.target.value as Scope);setStatus('all');setClear(v=>v+1);}}>
          <option value="all">전체 이용</option>{Object.entries(actors).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      <ActivityChart days={view.days} stats={view.stats} period={period} metric={metric} onSelect={setMetric}/>
      <details className="ad-counts"><summary>진단·PDF 단계별 상세 집계</summary>
        <ActivityMetrics stats={view.stats}/>
        <p className="access-muted admin-counting-note">계정 수는 관리자 본인을 제외합니다. 각 단계는 발생한 날짜에 집계하며 일반 다운로드 요청과 파일 저장 완료 보고를 구분합니다. 도입 이전 활동은 소급 집계하지 않습니다.</p>
      </details>
      <AdminUsageTable key={clear} customers={data.customers} period={period} groups={view.groups} at={data.updatedAt} onSelect={onSelect}
        status={status} onStatus={setStatus} scope={group}/>
    </>}
  </section>;
}
