'use client';
import React,{useEffect,useState} from 'react';
import {CopyWork} from './CopyWork';
import {setGroupedOpen,watchDisclosures} from './ReportChapter';

export default function StrategyReadingTools({scopeId,request}:{scopeId:string;request?:string}){
  const [allOpen,setAllOpen]=useState(false);
  const [available,setAvailable]=useState(false);
  useEffect(()=>{
    const scope=document.getElementById(scopeId);
    if(!scope)return;
    const update=()=>{
      const folds=scope.querySelectorAll<HTMLDetailsElement>('details');
      setAvailable(folds.length>1);
      setAllOpen(folds.length>0&&Array.from(folds).every(fold=>fold.open));
    };
    update();
    return watchDisclosures(scope,'all',update);
  },[scopeId,request]);
  function toggle(){
    const folds=document.getElementById(scopeId)?.querySelectorAll<HTMLDetailsElement>('details');
    if(!folds?.length)return;
    const next=!Array.from(folds).every(fold=>fold.open);
    for(const fold of folds)setGroupedOpen(fold,next);
    setAllOpen(next);
  }
  if(!available&&!request)return null;
  return <div className="strategy-reading-tools" data-hide-on-export>
    {available&&<button type="button" aria-controls={scopeId} aria-expanded={allOpen} onClick={toggle}>{allOpen?'세부 설명 모두 접기':'세부 설명 모두 열기'}</button>}
    {request&&<details className="strategy-ai-request"><summary>이 섹션의 AI 작업 요청문</summary>
      <div><label>전달할 요청문<textarea rows={6} readOnly value={request} onFocus={e=>e.currentTarget.select()}/></label>
        <CopyWork text={request} label="이 섹션 요청문 복사"/></div>
    </details>}
  </div>;
}
