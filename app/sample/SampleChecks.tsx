'use client';

import React,{useState} from 'react';
import type {SampleProfile} from '@/lib/sampleProfiles';
import type {PublicAnalysis,SampleCheckState,SampleTotals} from '@/lib/sampleReport';
import ScannerIcon from '@/components/report/ScannerIcon';

const labels={seen:'단서 확인',check:'보완 후보',manual:'직접 확인'};
const states=['seen','check','manual'] as const;
const tones=['#2455d8','#db731e','#a3b4cb'];
function Counts({totals}:{totals:SampleTotals}) {
  const total=totals.seen+totals.check+totals.manual;
  return <div className="mss-ring">
    <svg aria-hidden="true" viewBox="0 0 140 140">
      {states.map((key,index)=>{
        const n=totals[key];
        const start=states.slice(0,index).reduce((sum,k)=>sum+totals[k],0);
        return n?<circle key={key} cx="70" cy="70" r="58" pathLength={total} fill="none" stroke={tones[index]}
          strokeWidth="14" strokeDasharray={(n-.18)+' '+(total-n+.18)} strokeDashoffset={-start} transform="rotate(-90 70 70)"/>:null;
      })}
    </svg>
    <span><strong>{total}</strong>전체 점검</span>
  </div>;
}

function Shift({before,after,preview}:{before:SampleTotals;after:SampleTotals;preview:boolean}){
  const diff=before.check-after.check;
  return <div className="mp-shift">
    <h3>{preview?'수정안 3개 적용 미리보기':'선택한 수정안 적용 결과'}
      <b>{diff?'보완 후보 '+Math.abs(diff)+'개 '+(diff>0?'감소':'증가'):'변화 없음'}</b>
    </h3>
    {[before,after].map((row,index)=>{
      const cells=states.flatMap((key,i)=>Array<string>(row[key]).fill(tones[i]));
      return <div key={index} aria-label={states.map(k=>labels[k]+' '+row[k]+'개').join(', ')} role="group">
        <span>{!index?'원본':preview?'전체 적용 시':'적용 후'}</span>
        <span className="mp-cells" aria-hidden="true">{cells.map((color,i)=>
          <i key={i} style={{background:color,animationDelay:8*i+'ms'}}/>)}</span>
        <strong>보완 후보 {row.check}개</strong>
      </div>;
    })}
    <p>{states.map((k,i)=><span key={k}><i style={{background:tones[i]}}/>{labels[k]}</span>)}</p>
  </div>;
}

type Props={info:SampleProfile;analysis:PublicAnalysis;mask:number;setMask:(n:number)=>void;onEdit:(step?:number)=>void;onPlans:()=>void};
export default function SampleChecks({analysis,info,mask,setMask,onEdit,onPlans}:Props) {
  const [filter,setFilter]=useState<SampleCheckState|'all'|'changed'>('all');
  const [expanded,setExpanded]=useState(false);
  const version=analysis.versions[mask],baseline=analysis.versions[0];
  const rows=version.visible.map((i,j)=>{
    const row=analysis.observations[i],before=analysis.observations[baseline.visible[j]];
    return {...row,before:before.state,priorFact:before.fact,changed:row.state!==before.state};
  }).sort((a,b)=>Number(b.changed)-Number(a.changed)||Number(b.state==='check')-Number(a.state==='check'));
  const changed=rows.filter(row=>row.changed);
  const tabs=[
    {id:'all',label:'전체',size:rows.length},
    {id:'check',label:'보완 후보',size:rows.filter(row=>row.state==='check').length},
    {id:'changed',label:'판정 변경',size:changed.length},
  ] as const;
  const active=filter==='changed'&&!mask?'all':filter;
  const filtered=rows.filter(r=>active==='all'||(active==='changed'?r.changed:r.state===active));
  const list=expanded?filtered:filtered.slice(0,4);
  const total=version.totals.seen+version.totals.check+version.totals.manual;
  return <section className="mss-sheet mss-checks" id="mss-checks" tabIndex={-1} aria-labelledby="mss-check-heading">
    <div className="mss-kicker"><ScannerIcon name="compare"/>원본과 수정본 비교</div>
    <h2 id="mss-check-heading">마케팅과 화면 점검 결과</h2>
    <p className="mss-sub">가상 페이지의 문구와 설정에 실제 점검 기준 {total}개를 적용했습니다.</p>
    <div className="mss-results">
      <div className="mss-totals">
        <Counts totals={version.totals}/>
        <div className="mss-counts" role="status">
          <div><span>점검 구분</span><span>원본</span><span>{mask?'적용 후':'현재'}</span></div>
          {states.map((key,i)=><div key={key}>
            <span><i style={{background:tones[i]}}/>{labels[key]}</span>
            <span>{baseline.totals[key]}개</span><strong data-state={key}>{version.totals[key]}개</strong>
          </div>)}
        </div>
      </div>
      <div className="mss-search">
        <div><ScannerIcon name="search" size={17}/> 검색 결과 미리보기 <span>{mask&1?'수정본':'원본'}</span></div>
        <small>{info.host}</small>
        <strong>{version.title}</strong>
        <p>{version.description||'검색 설명이 비어 있습니다. 첫 화면 제목 수정안을 적용해 보세요.'}</p>
      </div>
    </div>
    <Shift before={baseline.totals} after={mask?version.totals:analysis.versions[7].totals} preview={!mask} key={mask}/>
    <div className="mss-launch">
      <h3>광고 집행 전 점검</h3>
      <p>전체 {total}개 중 광고와 관련된 {version.stages.reduce((n,s)=>n+s.total,0)}개를 세 단계로 나눴습니다. 단계를 누르면 관련 수정안으로 이동합니다.</p>
      <div className="mss-stages">
        {version.stages.map((stage,j)=><button type="button" key={stage.title} onClick={()=>onEdit(j)}>
          <span><b>0{j+1}</b> {stage.title}<ScannerIcon name="arrow" size={16}/></span>
          <span className="mss-segments" aria-hidden="true">{Array.from({length:stage.total},(_,n)=>
            <i key={n} data-kind={n<stage.count?'check':n<stage.count+stage.manual?'manual':'seen'}/>)}</span>
          <span><strong>보완 후보 {mask&&baseline.stages[j].count!==stage.count?baseline.stages[j].count+' → ':''}{stage.count}개</strong>직접 확인 {stage.manual}개</span>
        </button>)}
      </div>
    </div>
    <div className="mss-compare-actions">
      <button type="button" className="msb-btn is-primary" onClick={()=>{setMask(mask===7?0:7);setFilter(mask===7?'all':'changed');setExpanded(false);}}>
        <ScannerIcon name={mask===7?'reset':'check'}/>{mask===7?'전체 원본으로 복원':'수정안 3개 모두 적용'}
      </button>
      <button type="button" className="msb-btn" onClick={()=>onEdit()}>수정 위치로 이동</button>
    </div>
    <div className="mss-check-head">
      <h3 id="mss-proof-heading" tabIndex={-1}>점검 근거 <span>{total}개 중 {rows.length}개 공개</span></h3>
      <div className="mss-filter" role="group" aria-label="공개 항목 필터">
        {tabs.map(t=><button key={t.id} type="button" aria-pressed={t.id===active}
          disabled={t.id==='changed'&&!mask} onClick={()=>{setFilter(t.id);setExpanded(false);}}>{t.label} <b>{t.size}</b></button>)}
      </div>
    </div>
    <div className="mss-observations" aria-label="점검 항목별 근거">
      {list.map(row=><details key={row.id} data-state={row.state}>
        <summary>
          <span className="mss-tag">{labels[row.state]}</span>
          <strong>{row.title}</strong>
          <span className="mss-fact">{row.fact}</span>
          <ScannerIcon name="chevron" size={18}/>
        </summary>
        <div>
          <span>{row.group}{row.changed&&' · '+labels[row.before]+' → '+labels[row.state]}</span>
          {row.changed&&row.priorFact!==row.fact&&<dl className="mss-delta">
            <div><dt>원본</dt><dd>{row.priorFact}</dd></div>
            <div><dt>적용 후</dt><dd>{row.fact}</dd></div>
          </dl>}
          <p>{row.action}</p>
        </div>
      </details>)}
      {!list.length&&<p role="status">공개한 {rows.length}개 항목 중 이 조건에 맞는 결과가 없습니다.</p>}
    </div>
    {filtered.length>4&&<button className="mss-more" type="button" aria-expanded={expanded}
      onClick={()=>{if(expanded){const heading=document.getElementById('mss-proof-heading');heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'start'});}setExpanded(!expanded);}}>
      {expanded?'점검 근거 접기':'나머지 '+(filtered.length-4)+'개 보기'}<ScannerIcon name="chevron" size={17}/></button>}
    <p className="mss-caption">단서는 HTML에서 확인한 정보입니다. 실제 노출과 전환은 별도로 확인해야 합니다.</p>
    <div className="mss-limit">
      <ScannerIcon name="lock" size={21}/>
      <div><strong>체험에서는 {total-rows.length}개 항목을 집계에만 포함합니다.</strong>
        <p>내 URL의 세부 근거와 수정 제안은 유료 진단에서 확인하세요.</p></div>
      <button type="button" onClick={onPlans}>이용 안내 <ScannerIcon name="down" size={16}/></button>
    </div>
  </section>;
}
