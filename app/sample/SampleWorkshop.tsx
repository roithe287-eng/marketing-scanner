'use client';

import React from 'react';
import type {Sample} from '@/lib/scannerSamples';
import type {PublicAnalysis} from '@/lib/sampleReport';
import {profiles} from '@/lib/sampleProfiles';
import {playbook} from '@/lib/samplePlaybook';
import SampleJourney from './SampleJourney';
import ScannerIcon from '@/components/report/ScannerIcon';

type Props={sample:Sample;analysis:PublicAnalysis;step:number;mask:number;setMask:(n:number)=>void;onStep:(n:number)=>void};
export default function SampleWorkshop({sample,analysis,step,mask,onStep,setMask}:Props) {
  const info=profiles[sample.id];
  const plan=playbook[sample.id][step];
  const [where,before,after,reason,check]=sample.edits[step];
  const applied=Boolean(mask&(1<<step));
  const selected=sample.edits.map((edit,i)=>edit[mask&(1<<i)?2:1]);
  const version=analysis.versions[mask];
  const beforeStep=analysis.versions[mask&~(1<<step)].totals.check;
  const afterStep=analysis.versions[mask|(1<<step)].totals.check;
  const total=version.totals.seen+version.totals.check+version.totals.manual;
  const change=analysis.versions[0].totals.check-version.totals.check;
  function apply(){
    setMask(mask^(1<<step));
    if(step===2&&!applied)requestAnimationFrame(()=>{
      const demo=document.getElementById('mss-journey');
      demo?.focus({preventScroll:true});
      demo?.scrollIntoView({block:'nearest',behavior:document.querySelector('.mss-experience[data-motion="off"]')||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
  }
  const mark=(i:number)=><span className="mss-pin" aria-hidden="true">{mask&(1<<i)?<ScannerIcon name="check" size={15}/>:i+1}</span>;
  const hotspot=(i:number)=><button type="button" className={'mss-hot mss-hot-'+i} onClick={()=>onStep(i)}
    aria-pressed={step===i} data-done={!!(mask&(1<<i))} aria-controls="mss-suggestion"
    aria-label={sample.edits[i][0]+' 점검 · '+selected[i]}>{mark(i)}<span>{selected[i]}</span>{i===2&&<ScannerIcon name="arrow" size={18}/>}</button>;
  return <>
    <div className="mss-kicker"><ScannerIcon name="scan"/>페이지 수정 체험</div>
    <h2 id="mss-edit-heading">{sample.question}</h2>
    <div className="mss-steps" role="group" aria-label="점검할 위치">
      {sample.edits.map(([location],i)=><button type="button" key={i} aria-pressed={step===i}
        aria-controls="mss-suggestion" data-done={!!(mask&(1<<i))} onClick={()=>onStep(i)}>
        {mark(i)}{location}{!!(mask&(1<<i))&&<span className="msx-sr"> 적용됨</span>}
      </button>)}
    </div>
    <div className="mss-work">
      <div className="mss-evidence" key={sample.id}>
        <div className="mss-ad"><span>광고 문구</span><p>{info.ad}</p></div>
        <div className="mss-window">
          <div className="mss-address"><span aria-hidden="true"><i/><i/><i/></span>{info.host}</div>
          <div className="mss-window-body">
            <div className="mss-mast"><strong>{info.name}</strong><span>페이지 예시</span></div>
            <div className="mss-poster">
              <span className="mss-photo" role="img" aria-label={info.product+' 예시 이미지'}/>
              <div><p>{info.hero}</p>{hotspot(0)}</div>
            </div>
            {hotspot(1)}
            {hotspot(2)}
          </div>
        </div>
        <div className="msd-customer">
          <b><ScannerIcon name="focus" size={17}/>방문자 상황</b><p>{plan.situation}</p>
        </div>
        <details className="mss-proof">
          <summary>상세 영역의 원문 확인 <ScannerIcon name="chevron" size={17}/></summary>
          <div><strong>{info.detail}</strong><p>{info.subtitle}</p><p>{info.proof}</p><p>{info.terms}</p></div>
        </details>
      </div>
      <div className="mss-suggestion" id="mss-suggestion">
        <div className="mss-reading" aria-live="polite" aria-atomic="true">
          <div className="mss-reading-head"><b>{where}</b><span data-done={applied}>{applied?'적용 중':'수정 전'}</span></div>
          <div className="mss-pair">
            <div><span>AS-IS · 현재 문구</span><strong>{before}</strong><p><ScannerIcon name="arrow" size={16}/>{plan.before}</p></div>
            <div><span>TO-BE · 수정 제안</span><strong>{after}</strong><p><ScannerIcon name="arrow" size={16}/>{plan.after}</p></div>
          </div>
          <dl className="mss-reasons">
            <div><dt>수정 이유</dt><dd>{reason}</dd></div>
            <div><dt>설정 변경</dt><dd>{analysis.steps[step]}</dd></div>
            <div><dt>완료 기준</dt><dd>{check}</dd></div>
          </dl>
        </div>
        <div className="mss-impact">
          <div><span>이 항목 적용 전후</span><strong>보완 후보 {beforeStep}개 <ScannerIcon name="arrow" size={15}/> {afterStep}개</strong></div>
          <div className="mss-mini-meter" aria-hidden="true">
            <i style={{width:100*afterStep/total+'%'}}/><i style={{width:100*(beforeStep-afterStep)/total+'%'}}/>
          </div>
        </div>
        <button type="button" className="msb-btn is-primary mss-apply" aria-pressed={applied}
          onClick={apply}><ScannerIcon name={applied?'reset':'check'}/>{applied?'이 수정안 되돌리기':step===2?'버튼 수정 후 동작 보기':'이 수정안 적용해 보기'}</button>
      </div>
    </div>
    <div className="mss-progress" role="status">
      <span className="mss-ticks" aria-hidden="true">{[1,2,4].map(k=><i key={k} data-on={Boolean(mask&k)}/>)}</span>
      <b>수정안 {[1,2,4].filter(k=>mask&k).length} / 3 적용</b>
      <span>{mask?'원본 대비 보완 후보 '+Math.abs(change)+'개 '+(change>0?'감소':change<0?'증가':'변동 없음'):'가상 페이지에만 반영됩니다.'}</span>
    </div>
    {!!(mask&4)&&<SampleJourney site={sample.id} key={sample.id}/>}
  </>;
}
