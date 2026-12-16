'use client';

import {watchPricing} from '@/lib/sampleFunnelClient';
import React,{useState,useEffect} from 'react';
import {formatWon,planInquiryHref,scannerPlans} from '@/lib/pricing';
import {maxPublishedCount,monthlyPlans,planName,suggestedPlan,unitCost} from '@/lib/planGuide';
import ScannerIcon from '@/components/report/ScannerIcon';

function Capacity({count,limit}:{count:number;limit:number|null}){
  const share=limit?count/limit*100:0;
  return <div className="sp-ring" aria-hidden="true">
    <svg viewBox="0 0 142 142" fill="none">
      <circle stroke="#86beff" strokeDasharray="1.3 5.5" strokeWidth="4" strokeOpacity=".54" cx="71" cy="71" r="66"/>
      <circle stroke="#2a507b" strokeWidth="10" cx="71" cy="71" r="54"/>
      <circle stroke={limit?'#78f0db':'#a6caff'} strokeWidth="10" strokeLinecap="round" cx="71" cy="71" r="54" pathLength="100" transform="rotate(-90 71 71)" strokeDasharray={limit?share+' '+(100-share):'1 4'}/>
    </svg>
    <div><strong>{limit?count:maxPublishedCount+'+'}</strong><span>{limit?'총 '+limit+'회 중':'맞춤 상담'}</span></div>
  </div>;
}

export default function PlanFinder(){
  useEffect(watchPricing,[]);
  const [raw,setRaw]=useState('1');
  const [pdf,setPDF]=useState(false);
  const valid=/^[1-9]\d{0,5}$/.test(raw);
  const count=valid?Number(raw):0;
  const selected=valid?suggestedPlan(count,pdf):null;
  const presets=[1,...monthlyPlans.map(p=>p.count),maxPublishedCount+1];
  return <>
    <section className="sf-night sp-guide" aria-label="이용권 찾기">
      <div className="sf-caption"><ScannerIcon name="scan" size={17}/>이용요금</div>
      <h1>한 달에 <em>몇 번</em> 진단하세요?</h1>
      <p className="sp-lead">예상 횟수에 맞는 이용권과 비용을 확인하세요.</p>
      <div className="sp-console">
        <div className="sp-choose">
          <label htmlFor="sp-number">월 예상 진단 횟수</label>
          <div className="sp-input">
            <button type="button" aria-label="진단 횟수 1회 줄이기" disabled={!valid||count<=1} onClick={()=>setRaw(String(count-1))}>−</button>
            <div><input id="sp-number" inputMode="numeric" autoComplete="off" value={raw} maxLength={6}
              aria-invalid={!valid} aria-describedby="sp-count-note" onFocus={e=>e.target.select()}
              onChange={e=>setRaw(e.target.value.trim().replace(/^0+(?=\d)/,''))}/><span>회</span></div>
            <button type="button" aria-label="진단 횟수 1회 늘리기" disabled={count>=999999} onClick={()=>setRaw(String(count+1))}>+</button>
          </div>
          <div className="sp-presets" role="group" aria-label="횟수 빠른 선택">
            {presets.map(n=><button key={n} type="button" aria-pressed={n>maxPublishedCount?count>maxPublishedCount:n===count}
              onClick={()=>setRaw(String(n))}>{n>maxPublishedCount?'대량':n+'회'}</button>)}
          </div>
          <p id="sp-count-note">{!valid?'1부터 999,999까지 정수로 입력하세요.':'같은 페이지를 수정한 뒤 재진단하면 1회가 더 필요합니다.'}</p>
          {count===1?<div className="sp-pdf" role="group" aria-label="1회권 PDF 선택">
            {[false,true].map(v=><button key={String(v)} type="button" aria-pressed={v===pdf} onClick={()=>setPDF(v)}>
              {v===pdf&&<ScannerIcon name="check" size={16}/>}{v?'PDF 포함':'화면만 확인'}</button>)}
          </div>:<p className="sp-included"><ScannerIcon name={selected?.pdf?'check':'send'} size={17}/>
            {selected?.monthly?'모든 월 이용권에 PDF가 포함됩니다.':selected?'PDF 제공 범위는 별도 협의합니다.':'아래에서 전체 이용권을 비교할 수 있습니다.'}</p>}
        </div>
        <div className="sp-result" aria-live="polite" aria-atomic="true">
          {selected?<><div className="sp-quote">
            <Capacity count={count} limit={selected.count}/>
            <div><strong>{planName(selected)}</strong>
              <p key={selected.id}>{selected.price===null?'별도 협의':<>{formatWon(selected.price)}<small>원{selected.monthly?' / 월':''}</small></>}</p>
              <span>{selected.price===null?'이용 범위 맞춤 안내':'부가세 포함'}</span>
            </div>
          </div>
          <div className="sp-math">
            {selected.monthly?<><span>{count}회 이용 시 <b>회당 {unitCost(selected.price,count)}</b></span><span>잔여 <b>{selected.count-count}회</b></span></>:
              <span>{selected.price===null?'월 '+formatWon(count)+'회 기준으로 이용 조건을 문의하세요.':pdf?'보고서 보관 기간 내 PDF 재다운로드 가능':'화면에서 종합 진단 확인 · PDF 미포함'}</span>}
          </div>
          <a className="sf-btn sp-submit" href={planInquiryHref(selected.id)+'#inquiry-request'}>{selected.id==='volume'?'대량 이용 문의':'이 이용권으로 문의'}<ScannerIcon name="arrow"/></a></>
          :<div className="sp-empty"><ScannerIcon name="edit" size={26}/><strong>예상 횟수를 확인해 주세요.</strong><button type="button" onClick={()=>setRaw('1')}>1회로 다시 선택</button></div>}
        </div>
      </div>
      <p className="sp-foot">이용권 1개 기준으로 안내합니다. 문의만으로 결제되지 않습니다.</p>
      <nav aria-label="요금 안내 바로가기"><a href="#pricing-plans">전체 가격 비교 <ScannerIcon name="down" size={15}/></a><a href="#report-preview">보고서 미리보기 <ScannerIcon name="down" size={15}/></a></nav>
    </section>
    <section id="pricing-plans" aria-labelledby="sp-all">
      <header className="sf-heading"><h2 id="sp-all">이용권 한눈에 비교하기</h2><p>모든 금액은 부가세 포함이며, 월 이용권의 회당 금액은 제공 횟수를 모두 썼을 때 기준입니다.</p></header>
      <div className="sp-cards">
        {scannerPlans.map(plan=>{
          const active=plan.id===selected?.id;
          return <article key={plan.id} className="sf-panel sp-card" data-current={active} id={'plan-'+plan.id}>
            <div className="sp-title"><h3>{plan.name}</h3><span>{plan.monthly?'PDF 포함':plan.label}</span></div>
            <p className="sp-price">{plan.price===null?'별도 협의':<>{formatWon(plan.price)}<small>원{plan.monthly?' / 월':''}</small></>}</p>
            <div className="sp-unit">{plan.price==null?'진단 횟수와 제공 범위 협의':'진단 1회당 '+unitCost(plan.price,plan.count)}</div>
            <p className="sp-desc">{plan.description}</p>
            <div className="sp-limit"><ScannerIcon name={plan.monthly?'chart':plan.pdf?'save':plan.pdf===false?'scan':'send'} size={18}/>
              {plan.monthly?'매월 '+plan.count+'회 · PDF 다운로드':plan.id==='volume'?maxPublishedCount+'회 초과 · 맞춤 상담':plan.pdf?'진단 1회 · PDF 다운로드':'진단 1회 · 화면 확인'}</div>
            <a className={'sf-btn'+(active?' sf-primary':'')} href={planInquiryHref(plan.id)+'#inquiry-request'} aria-label={planName(plan)+' 이용 문의'}>
              {active&&<ScannerIcon name="check" size={16}/>}{active?'선택 조건으로 문의':plan.id==='volume'?'대량 이용 문의':'이용 문의'}<ScannerIcon name="arrow" size={16}/></a>
          </article>;
        })}
      </div>
    </section>
  </>;
}
