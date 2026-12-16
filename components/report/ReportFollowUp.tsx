'use client';

import React, {forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import type {ExecutionPlan, buildPageEdits} from '@/lib/reportExecution';
import {pageActions} from '@/lib/pageActions';
import {interfaceActions} from '@/lib/interfaceActions';
import {launchReview} from '@/lib/launchReview';
import {reportBriefs} from '@/lib/scannerBrief';
import BriefEditor, {type BriefDrafts} from './BriefEditor';
import ReportChanges from './ReportChanges';

type Panel = 'brief'|'changes';
export type FollowUpAccess = 'account'|'internal';
export type FollowUpHandle = {openTask:(id:string)=>void};
type Props = {
  report:MarketingReport; access:FollowUpAccess; plan:ExecutionPlan;
  edits:ReturnType<typeof buildPageEdits>; pending:boolean;
};

const ReportFollowUp=forwardRef<FollowUpHandle, Props>(function ReportFollowUp({report,access,plan,edits,pending},ref) {
  const [panel,setPanel]=useState<Panel>();
  const [drafts,setDrafts]=useState<BriefDrafts>({});
  const [selected,setSelected]=useState('');
  const [saved,setSaved]=useState<number>();
  const panelId=useId();
  const head=useRef<HTMLButtonElement>(null);
  const checks=useMemo(()=>[...pageActions(report),...interfaceActions(report)],[report]);
  const stages=useMemo(()=>launchReview(checks),[checks]);
  const items=useMemo(()=>panel==='brief' ? reportBriefs(plan,edits,checks) : [],[panel,plan,edits,checks]);
  const editor=useRef<HTMLDivElement>(null);
  function sendToEditor(id:string){
    setSelected('page-'+id);
    setPanel('brief');
    requestAnimationFrame(()=>{
      const field=editor.current?.querySelector('select');
      field?.focus({preventScroll:true});
      field?.scrollIntoView({block:'center',behavior:'instant'});
    });
  }
  useImperativeHandle(ref,()=>({
    openTask(id:string) {
      setSelected(id);setPanel('brief');
      requestAnimationFrame(()=>{
        head.current?.focus({preventScroll:true});
        head.current?.scrollIntoView({block:'start',behavior:'instant'});
      });
    },
  }),[]);
  useEffect(()=>{
    if (!saved) return;
    const expire=()=>{if(Date.now()>=saved)setSaved(undefined);};
    const timer=setTimeout(expire, Math.max(0,saved-Date.now()+10));
    window.addEventListener('pageshow',expire);document.addEventListener('visibilitychange',expire);
    return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',expire);document.removeEventListener('visibilitychange',expire);};
  },[saved]);
  function toggle(value:Panel) {
    if (value!==panel) requestAnimationFrame(()=>{
      const button=head.current;
      if (button && (button.getBoundingClientRect().bottom>window.innerHeight*.55 || button.getBoundingClientRect().top<140))
        button.scrollIntoView({block:'start',behavior:'instant'});
    });
    setPanel(open=>open===value ? undefined : value);
  }
  return <section className="msb-tools" aria-label="수정 요청과 재진단 비교" data-hide-on-export>
    <div className="msb-toolbar">
      <div><h3>진단 후 할 일</h3><p>수정할 내용을 전달하고, 다시 진단한 뒤 변화를 확인하세요.</p></div>
      <div className="msb-buttons">
        <button className="msb-btn" ref={head} type="button" aria-expanded={panel==='brief'} aria-controls={panelId} onClick={()=>toggle('brief')}>
          수정 요청서 만들기 <span aria-hidden="true">{panel==='brief'?'−':'＋'}</span>
        </button>
        <button className="msb-btn" type="button" aria-expanded={panel==='changes'} aria-controls={panelId} onClick={()=>toggle('changes')}>
          보관·재진단 비교 <span aria-hidden="true">{panel==='changes'?'−':'＋'}</span>
        </button>
      </div>
    </div>
    {stages.length>0&&<section className="ad-review" aria-label="광고 집행 전 점검">
      <h4>광고를 켜기 전에 확인할 세 가지</h4>
      <p>수집한 페이지에서 단계별로 먼저 볼 항목을 골랐습니다. 실제 클릭과 접수 결과는 직접 확인해 주세요.</p>
      <ol>{stages.map((s,i)=><li key={s.title}>
        <span className="ad-stage">0{i+1}　{s.title}</span>
        <span className="ad-status" data-review={s.item?.state||'seen'}>{s.count?'보완 후보 '+s.count+'건':s.manual?'직접 확인 '+s.manual+'건':'표본 확인'}</span>
        {s.item?<><strong>{s.item.title}</strong><p>{s.item.fact}</p>
          <details><summary>수정 방법과 기대효과</summary><p>{s.item.action}</p><p>{s.effect}</p></details>
          <button type="button" aria-controls={panelId} onClick={()=>sendToEditor(s.item!.id)}>{s.owner} 요청서 작성</button></>
          :<p>점검한 {s.total}개 항목에서 보완 후보가 발견되지 않았습니다.</p>}
      </li>)}</ol>
    </section>}
    <div ref={editor} className="msb-panel" id={panelId} hidden={!panel}>
      {panel==='brief' && <BriefEditor drafts={drafts} setDrafts={setDrafts} items={items} selected={selected} onSelect={setSelected}/>}
      {panel==='changes' && <ReportChanges report={report} network={access==='internal'} pending={pending} saved={saved} onSave={setSaved}/>}
    </div>
  </section>;
});
export default ReportFollowUp;
