'use client';

import PublicCopy from './PublicCopy';
import React,{useEffect,useState} from 'react';
import {DIRECTORY_REGIONS as areas,SEMAS_FILE} from '@/lib/localDirectoryFields';
import {HIRA_QUARTER_SOURCE,HIRA_LICENSE} from '@/lib/localSourceRows';
import type {PublicSample,RegionStats} from '@/lib/samplePublicData';
import ScannerIcon from '@/components/report/ScannerIcon';

type SetKey='hira'|'store';
const names={hira:'의료기관',store:'상가업소'};
const periods=(stats:RegionStats)=>stats.period.replace(/\.0?/,'년 ')+'월';
const fmt=(n:number)=>n.toLocaleString('ko-KR');
const pc=(stats:RegionStats,i:number)=>100*stats.counts[i]/stats.total;
// Tile cartogram, not a map of boundaries. All regions use equal areas.
const tiles:Record<typeof areas[number],[number,number]>={
  서울:[2,2],부산:[5,5],대구:[4,4],인천:[1,2],광주:[1,5],대전:[3,4],울산:[5,4],
  세종:[2,3],경기:[3,2],강원:[4,1],충북:[3,3],충남:[1,3],전북:[2,4],전남:[2,5],
  경북:[4,3],경남:[4,5],제주:[2,6],
};

function Chart({stats,kind,selected}:{stats:RegionStats;kind:SetKey;selected:number}){
  const share=pc(stats,selected);
  return <section className="mp-breakdown" data-kind={kind} aria-label={areas[selected]+' '+names[kind]}>
    <div className="mp-donut">
      <svg viewBox="0 0 80 80" aria-hidden="true" fill="none" strokeWidth="8">
        <circle cx="40" cy="40" r="34" stroke="#e3eaf4"/>
        <circle className="mp-portion" cx="40" cy="40" r="34" pathLength="100" stroke="currentColor"
          strokeDasharray={share+' '+(100-share)} transform="rotate(-90 40 40)"/>
      </svg>
      <b>{share.toFixed(1)}%</b>
    </div>
    <div><span>{areas[selected]} · {names[kind]}</span><strong>{fmt(stats.counts[selected])}<small>건</small></strong>
      <p>전국 {fmt(stats.total)}건 중 {share.toFixed(1)}%</p></div>
  </section>;
}
function Bars({stats}:{stats:RegionStats}){
  const max=Math.max(...stats.counts);
  return <div className="mp-bars" aria-hidden="true">
    {stats.counts.map((n,i)=><i key={i} style={{height:(100*n/max)+'%',animationDelay:i*28+'ms'}}/>)}
  </div>;
}
export default function RegionAtlas({data,open,toggle}:{data:PublicSample;open:boolean;toggle:()=>void}){
  const [selected,setSelected]=useState(areas.indexOf('부산'));
  const [mode,setMode]=useState<SetKey>(data.hira?'hira':'store');
  useEffect(()=>{
    function read(){
      if(location.hash.split('?')[0]!=='#public-regions')return;
      const query=new URLSearchParams(location.hash.split('?')[1]);
      const key=query.get('type');
      const area=areas.findIndex(a=>a===query.get('area'));
      if((key==='hira'||key==='store')&&data[key])setMode(key);
      if(area!==-1)setSelected(area);
    }
    read();window.addEventListener('hashchange',read);
    return ()=>window.removeEventListener('hashchange',read);
  },[data]);
  const current=data[mode];
  const items=(['hira','store'] as const).flatMap(key=>{
    const stats=data[key];return stats?[{key,stats}]:[];
  });
  if(!current)return <p className="mp-unavailable">공표 자료의 지역별 집계를 불러오지 못했습니다. 가상 사례는 계속 체험할 수 있습니다.</p>;
  const max=Math.max(...current.counts);
  const order=areas.map((name,i)=>({name,i,count:current.counts[i]})).sort((a,b)=>b.count-a.count);
  const top=order.slice(0,4);
  if(!top.some(row=>row.i===selected))top.push(order.find(row=>row.i===selected)!);
  const samePeriod=items.every(i=>periods(i.stats)===periods(current));
  return <section className="mp-atlas" id="mp-data" tabIndex={-1} aria-labelledby="mp-totals">
    <div className="mp-national">
      <div className="mp-period"><h2 id="mp-totals">실제 공표 자료</h2><p>{samePeriod?periods(current)+' 기준':'자료별 기준월 확인'}</p></div>
      {items.map(({key,stats})=><div key={key} className="mp-figure" data-kind={key}>
        <div><span>{names[key]}{!samePeriod?' · '+periods(stats):''}</span><strong>{fmt(stats.total)}<small>건</small></strong></div>
        <Bars stats={stats}/>
      </div>)}
      <button type="button" className="mp-region-button" aria-expanded={open} aria-controls="mp-regions" onClick={toggle}>
        <ScannerIcon name="chart" size={18}/>{open?'지역별 집계 접기':'17개 시도 비교'}<ScannerIcon name="chevron" size={16}/>
      </button>
    </div>
    <div className="mp-regions" id="mp-regions" hidden={!open}>
      <h3>지역을 선택해 등록 건수를 비교하세요</h3>
      <div className="mp-atlas-grid">
        <div>
          {items.length>1&&<div className="mp-metric" role="group" aria-label="지역별 분포 기준">
            {items.map(({key})=><button type="button" key={key} onClick={()=>setMode(key)} aria-pressed={mode===key}>{names[key]}</button>)}
          </div>}
          <div className="mp-cartogram" role="group" aria-label="시도별 등록 건수 분포" data-kind={mode}>
            {areas.map((name,i)=>{
              const [x,y]=tiles[name];
              return <button type="button" key={name} aria-pressed={selected===i} aria-controls="mp-comparison"
                aria-label={name+' '+names[mode]+' '+fmt(current.counts[i])+'건'}
                style={{gridColumn:x,gridRow:y}} onClick={()=>setSelected(i)}>
                <i aria-hidden="true" style={{opacity:0.06+Math.sqrt(current.counts[i]/max)*.29}}/>{name}
              </button>;
            })}
          </div>
          <p className="mp-scale" data-kind={mode}><span>적음</span><i/><span>많음</span></p>
        </div>
        <div id="mp-comparison">
          <div className="mp-both" aria-live="polite" aria-atomic="true">
            {items.map(({key,stats})=><Chart key={key} stats={stats} kind={key} selected={selected}/>)}
          </div>
          <h4>{names[mode]} 등록 건수 상위 4개 지역{top.length>4?'과 '+areas[selected]:''}</h4>
          <div className="mp-ranking" data-kind={mode}>
            {top.map(({name,i,count})=><button type="button" key={name} aria-pressed={selected===i} onClick={()=>setSelected(i)}>
              <span>{name}</span><i><b style={{width:100*count/max+'%'}}/></i><strong>{fmt(count)}건</strong>
            </button>)}
          </div>
        </div>
      </div>
      <PublicCopy key={mode+selected} hash={'regions?type='+mode+'&area='+encodeURIComponent(areas[selected])} label={areas[selected]+' 비교 링크 복사'}/>
      <p className="mp-info">공표본의 주소를 서비스의 17개 지역 분류로 묶었습니다. 비중은 각 자료의 전국 건수 기준입니다. {items.length>1&&'한 업체가 두 자료에 모두 포함될 수 있습니다.'}</p>
      <p className="mp-info">등록 건수만으로 현재 영업 여부나 상권 경쟁도를 판단할 수 없습니다.</p>
    </div>
    <div className="mp-attribution">
      {data.hira&&<a target="_blank" rel="noopener noreferrer" href={HIRA_QUARTER_SOURCE}>건강보험심사평가원 · 전국 병의원 및 약국 현황 중 병원정보</a>}
      {data.hira&&<a target="_blank" rel="noopener noreferrer" href={HIRA_LICENSE}>공공누리 제1유형</a>}
      {data.store&&<a target="_blank" rel="noopener noreferrer" href={SEMAS_FILE}>소상공인시장진흥공단 · 상가(상권)정보</a>}
    </div>
  </section>;
}
