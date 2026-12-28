'use client';
import ReadingText from './ReadingText';
import React,{useState} from 'react';
import {readReviewed,type ReviewCheck} from '@/lib/reportReviewChecks';

type Props={
  checks:ReviewCheck[];storageKey:string;current:string;
  open:boolean;onToggle:()=>void;toggleRef:React.RefObject<HTMLButtonElement|null>;
};

export default function ReportReviewChecks({checks,storageKey,current,open,onToggle,toggleRef}:Props){
  // The reading dock only mounts after the report sections have been enumerated in the browser.
  const [reviewed,setReviewed]=useState<string[]>(()=>{
    try{return readReviewed(sessionStorage.getItem(storageKey),checks);}catch{return [];}
  });
  const [saved,setSaved]=useState(true);
  const pending=checks.filter(check=>!reviewed.includes(check.panel));
  const count=checks.length-pending.length;
  function mark(panel:string,checked:boolean){
    const next=checked?[...reviewed,panel]:reviewed.filter(id=>id!==panel);
    setReviewed(next);
    try{
      sessionStorage.setItem(storageKey,JSON.stringify(next));
      setSaved(true);
    }catch{setSaved(false);}
  }

  return <section className="reader-checks" aria-label="핵심 점검">
    <button type="button" className="map-toggle" ref={toggleRef} aria-controls="review-checks-body"
      aria-expanded={open} onClick={onToggle} aria-label={`핵심 점검 · 검토 ${count}/${checks.length}`}>
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6l2 2 4-5M3 13l2 2 4-5M3 20l2 2 4-5M13 6h8m-8 7h8m-8 7h8"/>
      </svg>
      <span><strong>핵심 점검</strong><span className="map-current">{pending.length?'다음 · '+pending[0].title:'전체 검토 완료'}</span></span>
      <span className="map-count" role="status"><span>검토 </span>{count}/{checks.length}</span>
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div id="review-checks-body" className="map-body" hidden={!open}>
      <div className="map-progress">
        <progress aria-label="검토를 마친 항목 수" max={checks.length} value={count}/>
      </div>
      {checks.map(({panel,title,detail})=>{
        const done=reviewed.includes(panel);
        return <div className="review-row" key={panel} data-checked={done||undefined}>
          <a href={'#'+panel} aria-current={current===panel?'location':undefined}>
            <strong>{title}</strong><small><ReadingText>{detail}</ReadingText></small>
          </a>
          <label>
            <input type="checkbox" checked={done} aria-label={title+' · 확인 완료'}
              onChange={event=>mark(panel,event.currentTarget.checked)}/>
          </label>
        </div>;
      })}
      <p className="review-note">{saved?'체크는 이 탭에만 저장됩니다':'새로고침하면 체크가 사라집니다'}</p>
    </div>
  </section>;
}
