'use client';
import React,{useState} from 'react';
import {actionGroups,type PageAction} from '@/lib/pageActions';

const status={seen:'단서 확인',check:'보완 후보',manual:'직접 확인'};
export default function PageActionList({items}:{items:PageAction[]}){
  const [only,setOnly]=useState(false);
  const [group,choose]=useState(0);
  if(!items.length)return null;
  const need=items.filter(row=>row.state==='check');
  const visible=only?need:items.filter(row=>row.group===actionGroups[group]);
  return <details className="scanner-actions" data-hide-on-export>
    <summary><span>페이지 개선 체크리스트</span><span>{items.length}개 항목</span></summary>
    <div className="scanner-options" role="group" aria-label="확인할 항목">
      {actionGroups.map((name,i)=><button type="button" aria-pressed={!only&&group===i} key={name}
        onClick={()=>{choose(i);setOnly(false);}}>{name}</button>)}
      {need.length>0&&<button type="button" className="scanner-priority" aria-pressed={only}
        onClick={()=>setOnly(!only)}>보완 후보 {need.length}개{only?' 닫기':' 모아보기'}</button>}
    </div>
    <div className="scanner-results" aria-live="polite" aria-atomic="true">
      <span className="scanner-caption">{only?'보완 후보':actionGroups[group]} · {visible.length}개</span>
      <ol>{visible.map(row=><li key={row.id} data-check={row.id} data-state={row.state}>
        <div className="scanner-item"><strong>{row.title}</strong><span>{status[row.state]}</span></div>
        <div className="scanner-fact">{row.fact}</div>
        <div className="scanner-advice">{row.action}</div>
      </li>)}</ol>
    </div>
  </details>;
}
