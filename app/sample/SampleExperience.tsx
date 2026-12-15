'use client';

import React, { useEffect, useMemo, useState } from 'react';
import BriefEditor, {type BriefDrafts} from '@/components/report/BriefEditor';
import {scannerSamples, sampleBriefs} from '@/lib/scannerSamples';

export default function SampleExperience() {
  const [sector,setSector] = useState(scannerSamples[0].id);
  const [index,setIndex] = useState(0);
  const [drafts,setDrafts]=useState<BriefDrafts>({});
  const [open,setOpen] = useState(false);
  const [shared,setShared] = useState('');
  const sample = scannerSamples.find(s => s.id === sector) || scannerSamples[0];
  const rows = useMemo(() => sampleBriefs(sample), [sample]);
  const row = rows[index] || rows[0];
  const why = sample.edits[index][3];
  useEffect(() => {
    function applyLink() {
      const hash = location.hash.slice(1);
      const found = scannerSamples.find(s => s.id === hash || sampleBriefs(s).some(item => item.id === hash));
      const active = found || scannerSamples[0];
      setSector(active.id);
      setIndex(Math.max(0, sampleBriefs(active).findIndex(r=>r.id === hash)));
      setShared(''); setOpen(false);
    }
    applyLink();
    window.addEventListener('hashchange',applyLink);
    return () => window.removeEventListener('hashchange',applyLink);
  },[]);
  function choose(id:string, i:number) {
    setSector(id); setIndex(i); setShared('');
    history.replaceState(history.state, '', '#' + id + '-' + i);
  }
  const shareUrl = () => location.origin + '/sample#' + row.id;
  async function copyExample() {
    const url = shareUrl();
    try { await navigator.clipboard.writeText(url); setShared('copied'); }
    catch { setShared(url); }
  }
  return <div className="mss-experience">
    <nav className="mss-options" aria-label="체험 업종">
      {scannerSamples.map(s => <button type="button" key={s.id} aria-pressed={sample.id===s.id}
        onClick={()=>{if (sample.id!==s.id) { choose(s.id,0); setOpen(false); }}}>{s.sector}</button>)}
    </nav>
    <section className="mss-sheet" aria-label="문구 개선 사례">
      <div className="mss-question" aria-live="polite" aria-atomic="true">
        <p>{sample.sector} <span>·</span> {sample.goal}</p>
        <h2>{sample.question}</h2>
      </div>
      <div className="mss-steps" role="group" aria-label="점검할 위치">
        {rows.map((r,i) => <button type="button" key={r.id} aria-pressed={i===index}
          onClick={()=>choose(sample.id,i)}><span>0{i+1}</span>{r.location}</button>)}
      </div>
      <div className="mss-reading" aria-live="polite">
        <div className="mss-pair">
          <div><span>현재 문구</span><strong>{row.evidence}</strong></div>
          <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="18" fill="#fff"/><path d="M10 18H26M20 12L26 18 20 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <div><span>수정 제안</span><strong>{row.action}</strong></div>
        </div>
        <dl className="mss-reasons">
          <div><dt>수정 이유</dt><dd>{why}</dd></div>
          <div><dt>완료 기준</dt><dd>{row.completion}</dd></div>
        </dl>
      </div>
      <div className="msb-buttons">
        <button type="button" className="msb-btn is-primary" aria-expanded={open} aria-controls="sample-brief"
          onClick={event=>{
            const trigger=event.currentTarget;
            if (!open) requestAnimationFrame(()=>{
              if (trigger.getBoundingClientRect().bottom > window.innerHeight*.55)
                trigger.scrollIntoView({block:'start',behavior:'instant'});
            });
            setOpen(value=>!value);
          }}>{open ? '수정 요청서 접기' : '수정 요청서 만들기'}<span aria-hidden="true">{open?'−':'＋'}</span></button>
        <button type="button" className="msb-btn" onClick={copyExample}>이 사례 링크 복사</button>
      </div>
      <div role="status" className="msb-status">
        {shared === 'copied' ? '원본 사례 링크를 복사했습니다.' : shared &&
          <label>주소를 직접 복사해 주세요.<input readOnly value={shared} onFocus={e=>e.target.select()}/></label>}
      </div>
      <div id="sample-brief" className="msb-panel" hidden={!open}>
        {open && <BriefEditor drafts={drafts} setDrafts={setDrafts} key={sample.id} items={rows} selected={row.id} onSelect={id=>choose(sample.id,Math.max(0,rows.findIndex(r=>r.id===id)))}/>}
      </div>
    </section>
  </div>;
}
