'use client';
import {ReportExpanded} from './ReportChapter';
import ReadingText from './ReadingText';
import React,{useState} from 'react';
import {actionGroups,type PageAction} from '@/lib/pageActions';
import {interfaceGroups,type InterfaceAction} from '@/lib/interfaceActions';

const status={seen:'단서 확인',check:'보완 후보',manual:'직접 확인'};
export default function PageActionList({items,extra=[]}:{items:PageAction[];extra?:InterfaceAction[]}){
  const all=React.useContext(ReportExpanded);
  const [only,setOnly]=useState(false);
  const [group,choose]=useState(0);
  const [technical,switchMode]=useState(false);
  const [step,turn]=useState(0);
  if(!items.length)return null;
  const detail=technical&&extra.length>0;
  const active=detail?extra:items;
  const groups=detail?interfaceGroups:actionGroups;
  const need=active.filter(row=>row.state==='check');
  const filtered=only&&need.length>0;
  const page=Math.min(step,Math.max(Math.ceil(need.length/5)-1,0));
  const visible=all?[...items,...extra]:filtered?need.slice(page*5,page*5+5):active.filter(row=>row.group===groups[group]);
  const show=(technical:boolean)=>{switchMode(technical);choose(0);setOnly(false);turn(0);};
  return <details className="scanner-actions" data-hide-on-export>
    <summary><span>페이지 개선 체크리스트</span><span>{items.length+extra.length}개 항목</span></summary>
    {!all&&<>
    {!!extra.length&&<div className="scanner-modes" role="group" aria-label="점검 범위">
      <button type="button" aria-pressed={!detail} onClick={()=>show(false)}>마케팅 점검 <span>{items.length}</span></button>
      <button type="button" aria-pressed={detail} onClick={()=>show(true)}>화면·기능 점검 <span>{extra.length}</span></button>
    </div>}
    <div className="scanner-options" role="group" aria-label="확인할 항목">
      {groups.map((name,i)=><button type="button" aria-pressed={!filtered&&group===i} key={name}
        onClick={()=>{choose(i);setOnly(false);turn(0);}}>{name}</button>)}
      {need.length>0&&<button type="button" className="scanner-priority" aria-pressed={filtered}
        onClick={()=>{setOnly(!filtered);turn(0);}}>보완 후보 {need.length}개{filtered?' 닫기':' 모아보기'}</button>}
    </div>
    {detail&&<p className="scanner-note">수집한 HTML 기준입니다. 화면이 열린 뒤 달라지는 부분은 실제 기기에서 확인하세요.</p>}
    </>}
    <div className="scanner-results" aria-live="polite">
      <span className="scanner-caption">{all?`전체 ${visible.length}개`:filtered?'보완 후보 · '+(page*5+1)+'–'+(page*5+visible.length)+' / '+need.length+'개':groups[group]+' · '+visible.length+'개'}</span>
      <ol>{visible.map(row=><li key={row.group+row.id} data-check={row.id} data-state={row.state}>
        <div className="scanner-item"><strong>{all?row.group+' · ':''}{row.title}</strong><span>{(all?extra.some(item=>item===row):detail)&&row.state==='seen'?'표본 확인':status[row.state]}</span></div>
        <div className="scanner-fact">{row.fact}</div>
        <div className="scanner-advice"><ReadingText mode="step">{row.action}</ReadingText></div>
      </li>)}</ol>
    </div>
    {!all&&filtered&&need.length>5&&<div className="scanner-paging" role="group" aria-label="보완 후보 페이지">
      <button type="button" disabled={!page} onClick={()=>turn(page-1)}>이전</button>
      <span>{page+1} / {Math.ceil(need.length/5)}</span>
      <button type="button" disabled={(page+1)*5>=need.length} onClick={()=>turn(page+1)}>다음</button>
    </div>}
  </details>;
}
