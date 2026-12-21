'use client';

import React, {useEffect,useRef,useState} from 'react';
import type {PublicSample} from '@/lib/samplePublicData';
import PublicSignal from './PublicSignal';
import SectorDemo from './SectorDemo';
import SampleDelivery from './SampleDelivery';
import {defaultChoice,parseDelivery,deliveryLink} from '@/lib/sampleDelivery';
import type {MarkupExamples} from '@/lib/sampleMarkup';
import ScannerIcon from '@/components/report/ScannerIcon';
import ScoreExplorer from '@/components/report/ScoreExplorer';
import {diagnosisAxes} from '@/lib/diagnosisVisuals';
import {scannerSamples} from '@/lib/scannerSamples';
import {profiles} from '@/lib/sampleProfiles';
import {axisFor,parseSampleHash,sampleHash,sampleState} from '@/lib/sampleLocation';
import type {SampleReports} from '@/lib/sampleReport';
import SampleWorkshop from './SampleWorkshop';
import {watchSample} from '@/lib/sampleFunnelClient';
import SampleChecks from './SampleChecks';

function reveal(id:string) {
  requestAnimationFrame(()=>{
    const el=document.getElementById(id);
    if(!el)return;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'start',behavior:document.querySelector('.mss-experience[data-motion="off"]')||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
}

const clinic=scannerSamples.find(s=>s.id==='clinic')!;
const steps=[
  ['진단 요약','mss-overview'],['페이지 수정','mss-workshop'],['담당자 요청','sample-brief'],['전후 비교','mss-checks'],
] as const;

export default function SampleExperience({reports,examples,publicData,visible=true,paused=false,toggle,motionControl,workshopFor}:{
  workshopFor?:keyof SampleReports;visible?:boolean;reports:SampleReports;examples:MarkupExamples;publicData:PublicSample;
  paused?:boolean;toggle:()=>void;motionControl:React.ReactNode;
}) {
  const [state,setState]=useState(()=>sampleState(scannerSamples.find(s=>s.id===workshopFor)??clinic));
  const canvas=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.toggleAttribute('data-in-view',entry.isIntersecting);
    });
    canvas.current?.querySelectorAll('.mp-hero,.mp-national,.mp-regions,.mss-summary,.mss-edit,.msd-sheet,.mss-checks').forEach(el=>observer.observe(el));
    return ()=>observer.disconnect();
  },[]);
  const {sample,axis,step,mask}=state;
  const [resolved,setResolved]=useState(false);
  useEffect(()=>{if(visible&&resolved)return watchSample(sample.id);},[sample.id,resolved,visible]);
  const [choice,setChoice]=useState(defaultChoice);
  const [shared,setShared]=useState('');
  const copyId=useRef(0);
  const memory=useRef(new Map<string,typeof state>());
  const analysis=reports[sample.id];
  const info=profiles[sample.id];
  const position=scannerSamples.indexOf(sample);
  const previous=scannerSamples[(position+scannerSamples.length-1)%scannerSamples.length];
  const next=scannerSamples[(position+1)%scannerSamples.length];
  const jumpTo=useRef<typeof state|null>(null);
  const scores=diagnosisAxes.map(a=>info.ratings[a.key][0]);
  const active=diagnosisAxes[axis];
  const assessment=info.ratings[active.key];
  const counts=analysis.versions[0].totals;
  const total=counts.seen+counts.check+counts.manual;
  useEffect(()=>{
    if(workshopFor)return;
    function read(){
      if(location.hash==='#report'||location.hash.startsWith('#tool-')||location.hash.startsWith('#case-'))return;
      if (['#scanner-start','#mss-plans','#mss-proof-heading','#mss-checks'].includes(location.hash)||location.hash.startsWith('#public-'))return;
      const parsed=location.hash?parseSampleHash(location.hash):sampleState(clinic);
      memory.current.set(parsed.sample.id,parsed);
      setState(parsed);setShared('');copyId.current++;
      const preset=parseDelivery(location.hash);
      setChoice(preset??defaultChoice);
      jumpTo.current=preset||location.hash.match(/^#(clinic|education|b2b|property|food|beauty)(?:$|-)/)?parsed:null;
    }
    read();
    // Wait for the shared hash before attributing the initial sector.
    setResolved(true);
    window.addEventListener('hashchange',read);
    return ()=>{window.removeEventListener('hashchange',read);copyId.current++;};
  },[workshopFor]);
  // A shared link can also expand the simulated journey above the brief.
  // Wait for the selected state and the Korean font before measuring its position.
  useEffect(()=>{
    if(jumpTo.current!==state)return;
    let cancelled=false;
    const stop=()=>{cancelled=true;};
    const show=async()=>{
      await document.fonts?.ready;
      requestAnimationFrame(()=>{
        if(cancelled||jumpTo.current!==state)return;
        jumpTo.current=null;
        const el=document.getElementById(parseDelivery(location.hash)?'sample-brief':'mss-options');
        el?.focus({preventScroll:true});
        el?.scrollIntoView({block:'start',behavior:'instant'});
      });
    };
    if(document.readyState==='complete')void show();
    else window.addEventListener('load',show,{once:true});
    window.addEventListener('pointerdown',stop,{once:true});
    window.addEventListener('keydown',stop,{once:true});
    return ()=>{
      stop();
      window.removeEventListener('load',show);
      window.removeEventListener('pointerdown',stop);
      window.removeEventListener('keydown',stop);
    };
  },[state]);
  function choose(next:typeof state){
    memory.current.set(next.sample.id,next);
    copyId.current++;
    setShared('');setState(next);
    const keep=next.sample.id===sample.id&&parseDelivery(location.hash);
    if(!workshopFor)history.replaceState(history.state,'',keep?deliveryLink(sampleHash(next),choice):sampleHash(next));
  }
  function changeCase(s:typeof sample,goToStart=false) {
    if(s.id!==sample.id){
      choose(memory.current.get(s.id)??sampleState(s));
      setChoice(defaultChoice);
    }
    else if(location.hash.startsWith('#public-'))choose(state);
    if(goToStart)reveal('mss-options');
  }
  function selectStep(index:number) {
    choose(sampleState(sample,index===step?axis:axisFor(sample,index),mask));
  }
  async function copyExample(){
    const hash=sampleHash(state);
    const link=location.origin+'/sample'+(parseDelivery(location.hash)?deliveryLink(hash,choice):hash);
    const id=++copyId.current;
    try {await navigator.clipboard.writeText(link);if(id===copyId.current)setShared('copied');}
    catch {if(id===copyId.current)setShared(link);}
  }
  return <div ref={canvas} className="mss-experience" data-site={sample.id} data-motion={paused?'off':'on'}>
    {!workshopFor && <header className="mss-intro sv-intro">
      <h1>고객이 망설이는 <span><em>한 줄</em>을 바꿔 보세요</span></h1>
      <p>업종을 고르고 고객이 보게 될 다음 화면까지 확인하세요.</p>
      <button className="ms-public-link" type="button" onClick={()=>reveal('mp-source')}>공공데이터 대조하기 →</button>
      {motionControl}
    </header>}
    <nav className="mss-options" id="mss-options" tabIndex={-1} aria-label="체험 업종">
      {scannerSamples.map(s=><button type="button" key={s.id} aria-pressed={sample.id===s.id}
        onClick={()=>changeCase(s)}>
        <ScannerIcon name={s.id} size={21}/>{s.sector}
      </button>)}
    </nav>
    {!workshopFor && <div className="sv-block" data-scene="report"><SectorDemo sample={sample} analysis={analysis} mask={mask} step={step} start={position}
      go={reveal} select={selectStep} update={mask=>choose({...state,mask})}/></div>}
    <section className="mp-tour" aria-labelledby="mp-tour-title">
      <h2 id="mp-tour-title">업종별 진단 리포트</h2>
      <p>가상 페이지를 직접 고쳐 보고, 담당자에게 보낼 작업 요청서까지 만들어 보세요.</p>
      <nav aria-label="진단 체험 바로가기">
        {steps.map(([label,id],i)=><button key={id} type="button" onClick={()=>reveal(id)}>
          <b>0{i+1}</b>{label}
        </button>)}
      </nav>
    </section>
    <section className="mss-summary mss-sheet" id="mss-overview" tabIndex={-1} aria-labelledby="mss-company">
      <div className="mss-identity">
        <div className="mss-site">
          <span className="mss-photo" aria-hidden="true"/>
          <div><div className="mss-company-row"><h2 id="mss-company">{info.name}</h2><span>가상 사례</span></div>
            <p><strong>판별 업종</strong> {analysis.sector} <span>·</span> {info.goal}</p></div>
        </div>
        <button className="mss-copy" onClick={copyExample} type="button">
          <ScannerIcon name={shared==='copied'?'check':'link'} size={18}/>{shared==='copied'?'링크 복사 완료':'이 사례 링크 복사'}
        </button>
      </div>
      <div role="status" className="mss-feedback">
        {shared==='copied'?'선택한 항목과 적용 상태를 담았습니다. 작성한 요청서는 제외됩니다.':shared&&
          <label>사례 주소를 직접 복사하세요.<input readOnly value={shared} onFocus={e=>e.target.select()}/></label>}
      </div>
      <div className="mss-overview">
        <div className="mss-overview-top">
          <h3>원본 진단 <span>8개 영역</span></h3>
          <button className="mss-jump" type="button" onClick={()=>reveal('mss-checks')}>
            <i aria-hidden="true"/> {total}개 점검 중 보완 후보 {counts.check}개 <ScannerIcon name="down" size={16}/>
          </button>
        </div>
        <ScoreExplorer values={scores} active={axis} detailId="mss-finding"
          onSelect={i=>choose(sampleState(sample,i,mask))}/>
        <p className="mss-caption">원본의 예시 점수입니다. 영역을 누르면 아래에서 진단 근거를 볼 수 있습니다.</p>
      </div>
      <div className="mss-finding" id="mss-finding">
        <div className="mss-selected" aria-live="polite" aria-atomic="true">
          <div className="mss-highlight"><span>{active.label}</span><strong>{assessment[0]}<small>점</small></strong></div>
          <div><b>{axis===axisFor(sample)?'우선 점검':'진단 근거'} · {sample.edits[step][0]}</b>
            <p>{assessment[2]}</p></div>
        </div>
        <div className="msd-shortcuts">
          <button type="button" onClick={()=>reveal('mss-workshop')}>수정 위치 보기 <ScannerIcon name="down" size={17}/></button>
          <button type="button" onClick={()=>reveal('sample-brief')}>담당자별 요청서 <ScannerIcon name="send" size={16}/></button>
        </div>
      </div>
    </section>
    <section className="mss-sheet mss-edit" id="mss-workshop" tabIndex={-1} aria-labelledby="mss-edit-heading">
      <SampleWorkshop sample={sample} analysis={analysis} mask={mask} step={step}
        setMask={v=>choose({...state,mask:v})} onStep={selectStep}/>
      <div className="mss-follow">
        <button type="button" className="msb-btn" onClick={()=>reveal('sample-brief')}><ScannerIcon name="send"/>담당자별 요청서 보기</button>
        <button type="button" className="msb-btn" onClick={()=>reveal('mss-checks')}>점검 결과 비교 <ScannerIcon name="down" size={17}/></button>
      </div>
    </section>
    <SampleDelivery sample={sample} step={step} code={examples[sample.id][step]} hash={sampleHash(state)}
      choice={choice} onStep={selectStep} onChoice={next=>{
        setShared('');copyId.current++;setChoice(next);
        if(!workshopFor)history.replaceState(history.state,'',deliveryLink(sampleHash(state),next));
      }}/>
    <SampleChecks key={sample.id} analysis={analysis} mask={mask} site={sample.id} setMask={v=>choose({...state,mask:v})}
      onEdit={i=>{if(i!==undefined)selectStep(i);reveal('mss-workshop');}} onPlans={()=>reveal('mss-plans')}/>
    <nav className="mss-cycle" aria-label="다른 업종 체험">
      <button type="button" onClick={()=>changeCase(previous,true)} aria-label={'이전 사례 · '+previous.sector}>
        <ScannerIcon name="arrow" size={17}/>{previous.sector}
      </button>
      <button type="button" onClick={()=>reveal('mss-options')}>업종 목록</button>
      <button type="button" onClick={()=>changeCase(next,true)} aria-label={'다음 사례 · '+next.sector}>
        {next.sector}<ScannerIcon name="arrow" size={17}/>
      </button>
    </nav>
    {!workshopFor && <PublicSignal embedded data={publicData} go={reveal} paused={paused} toggle={toggle}
      onExample={id=>changeCase(scannerSamples.find(s=>s.id===id)!,true)}/>}
  </div>;
}
