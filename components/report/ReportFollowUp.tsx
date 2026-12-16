'use client';

import React, {forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import type {ExecutionPlan, buildPageEdits} from '@/lib/reportExecution';
import ScannerIcon from './ScannerIcon';
import {interfaceActions} from '@/lib/interfaceActions';
import {pageActions} from '@/lib/pageActions';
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
  const items=useMemo(()=>panel==='brief' ? reportBriefs(plan,edits,pageActions(report),interfaceActions(report)) : [],[panel,plan,edits,report]);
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
      <div><h3>진단 후 할 일</h3><p>담당자에게 수정안을 전달한 뒤 같은 페이지의 변화를 비교하세요.</p></div>
      <div className="msb-buttons">
        <button className="msb-btn" ref={head} type="button" aria-expanded={panel==='brief'} aria-controls={panelId} onClick={()=>toggle('brief')}>
          <ScannerIcon name="edit"/>{Object.keys(drafts).length?'요청서 이어 쓰기':'수정 요청서 만들기'} <span aria-hidden="true">{panel==='brief'?'−':'＋'}</span>
        </button>
        <button className="msb-btn" type="button" aria-expanded={panel==='changes'} aria-controls={panelId} onClick={()=>toggle('changes')}>
          <ScannerIcon name="compare"/>보관·재진단 비교 <span aria-hidden="true">{panel==='changes'?'−':'＋'}</span>
        </button>
      </div>
    </div>
    <div className="msb-panel" id={panelId} hidden={!panel}>
      {panel==='brief' && <BriefEditor drafts={drafts} setDrafts={setDrafts} items={items} selected={selected} onSelect={setSelected}/>}
      {panel==='changes' && <ReportChanges report={report} network={access==='internal'} pending={pending} saved={saved} onSave={setSaved}/>}
    </div>
  </section>;
});
export default ReportFollowUp;
