import React from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import {profiles,type SampleId} from '@/lib/sampleProfiles';
import {startPlanPath} from '@/lib/sampleFunnelClient';
import {preview,sampleClickCode} from '@/lib/sampleCheckPreview';
import type {SampleObservation} from '@/lib/sampleReport';

export type ComparedCheck = SampleObservation & {
  changed:boolean;
  priorFact:string;
  before:SampleObservation['state'];
};

const labels={seen:'단서 확인',check:'보완 후보',manual:'직접 확인'};

export default function CheckPreview({row,site,initiallyOpen}:{
  row:ComparedCheck;site:SampleId;initiallyOpen:boolean;
}){
  const [current,topic,owner]=preview(row,profiles[site]);
  function recordClick(event:React.MouseEvent<HTMLAnchorElement>){
    if(!event.isTrusted||event.defaultPrevented||event.button!==(event.type==='auxclick'?1:0))return;
    try{
      const eventId=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
      const sameTab=!event.button&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey;
      const journey=startPlanPath(site,eventId,sameTab);
      void fetch('/api/sample-click',{
        method:'POST',keepalive:true,credentials:'omit',mode:'same-origin',referrerPolicy:'origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId,journey,code:sampleClickCode(site,row)}),
      }).catch(()=>{});
    }catch{/* Pricing navigation works independently of telemetry. */}
  }
  return <details data-state={row.state} data-check={row.id} open={initiallyOpen}>
    <summary>
      <span className="mss-tag">{labels[row.state]}</span>
      <strong>{row.title}</strong>
      <span className="mss-fact">{row.fact}</span>
      <span className="mss-task-tag"><ScannerIcon name="lock" size={14}/>TO-BE</span>
      <ScannerIcon name="chevron" size={18}/>
    </summary>
    <div className="mss-action-pair">
      <div className="mss-current">
        <div className="mss-action-label"><b>AS-IS</b>{row.group}</div>
        <p>{current}</p>
        {row.changed&&<dl className="mss-delta">
          <div><dt>원본 · {labels[row.before]}</dt><dd>{row.priorFact}</dd></div>
          <div><dt>적용 후 · {labels[row.state]}</dt><dd>{row.fact}</dd></div>
        </dl>}
      </div>
      <div className="mss-join"><ScannerIcon name="arrow" size={18}/></div>
      <div className="mss-action" data-action-code={sampleClickCode(site,row)}>
        <div className="mss-action-label"><b>TO-BE</b>실행안<small>{owner}</small></div>
        <strong>{topic}</strong>
        <div className="mss-redacted">
          <div aria-hidden="true" className="mss-fog"><i/><i/><i/></div>
          <a href="/pricing#pricing-plans" onClick={recordClick} onAuxClick={recordClick} aria-label={row.title+' · '+topic+' · 유료 플랜에서 확인 가능 · 이용요금 보기'}>
            <ScannerIcon name="lock" size={16}/>유료 플랜에서 확인 가능<ScannerIcon name="arrow" size={15}/>
          </a>
        </div>
      </div>
    </div>
  </details>;
}
