'use client';
import React,{useEffect,useState} from 'react';
import {axes,checks,reviewLabel,type AdminRecord} from '@/lib/verificationRecord';

const at=(iso:string)=>new Date(iso).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
export function ResultDetail({entry:r}:{entry:AdminRecord}){
 return <div className="vh-body">
 <div className="vh-axes">{axes.map((s,i)=><span key={s}>{s}<b>{r.scores[i]}점</b></span>)}</div>
 {r.initial!==r.industry&&<p>분류 변경　{reviewLabel(r.initial)} → <b>{reviewLabel(r.industry)}</b></p>}
 {r.initial!==r.industry&&r.previousBasis&&<p>기존 근거　{r.previousBasis}</p>}
 {r.basis&&<p>판정 근거　{r.basis}</p>}
 {r.stages.map((t,i)=><div className="vh-stage" key={i}>
  <b>{checks[i]}</b><strong data-ok={t.state==='성공'}>{t.state}</strong>
  <div>{t.result}{t.detail&&<small>{t.detail}</small>}</div>
 </div>)}
 </div>
}
export default function RecordHistory({busy}:{busy:boolean}){
 const [entries,set]=useState<AdminRecord[]>([]),[notice,msg]=useState(''),[query,filter]=useState(''),[retry,refresh]=useState(0),[only,select]=useState('all');
 useEffect(()=>{
  if(busy)return;
  const ctrl=new AbortController();
  msg('이력 확인 중');
  fetch('/api/admin/verification-history',{cache:'no-store',credentials:'same-origin',signal:ctrl.signal}).then(async res=>{
    if(!res.ok)throw Error();
    const {rows}=await res.json();
    if(!ctrl.signal.aborted){set(rows);msg(rows.length?'':'저장된 관리자 진단이 없습니다.')}
  }).catch(()=>{if(!ctrl.signal.aborted){set([]);msg('관리자 로그인 또는 이력 저장소를 확인하세요.')}});
  return ()=>ctrl.abort()
 },[busy,retry]);
 const selected=entries.filter(x=>(x.url+' '+x.industry).toLowerCase().includes(query.trim().toLowerCase())&&
  (only==='all'||(only==='changed'?x.initial!==x.industry:x.stages.some(t=>t.state===only))));
 const file=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(selected,null,2)],{type:'application/json'}));a.download='scanner-diagnosis-13.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 return <section id="diagnosis-history" className="vh-area" aria-label="관리자 진단 이력">
  <h2>13개 항목 진단 이력</h2>
  <p>내 관리자 계정에서 실행한 최근 7일, 최대 200건입니다. 다시 열어도 재진단 비용이 들지 않습니다.</p>
  <div className="vh-actions">
    <input aria-label="진단 주소 또는 업종 검색" placeholder="도메인 또는 업종" value={query} onChange={e=>filter(e.target.value)}/>
    <select aria-label="이력 상태" value={only} onChange={e=>select(e.target.value)}>
    <option value="all">전체</option><option value="changed">분류 변경</option>
    {['부분 완료','보류','실패','시간 초과','결과 없음'].map(k=><option key={k}>{k}</option>)}</select>
    <button type="button" disabled={busy} onClick={()=>refresh(n=>n+1)}>이력 새로고침</button>
    <button type="button" disabled={!selected.length} onClick={file}>이력 저장</button>
  </div>
  <p role="status">{busy?'진단 종료 후 갱신됩니다.':notice||('조회 '+selected.length+'건 · 추가 분석 결과는 업체별로 열어 보세요.')}</p>
  <div className="vh-list">{selected.map((r,i)=><details key={r.at+r.url+i}>
    <summary><b>{r.url.replace(/^https?:\/\//,'')}</b> · {reviewLabel(r.industry)} · {r.total}점
    <small>{at(r.at)}　기본 8개 · 추가 성공 {r.stages.filter(t=>t.state==='성공').length}/5　버전 {r.revision.slice(0,8)}</small></summary>
    <ResultDetail entry={r}/>
  </details>)}</div>
  {selected.length>0&&<details className="vh-export"><summary>조회 결과 원문 보기</summary><pre>{JSON.stringify(selected,null,2)}</pre></details>}
 </section>
}
