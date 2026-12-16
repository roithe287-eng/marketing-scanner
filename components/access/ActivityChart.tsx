'use client';
import React,{useState} from 'react';
import {metrics,numberText as n,type Metric} from '@/lib/adminCharts';
import type {ActivityStats,ActivityPeriod} from '@/lib/saas/activityTypes';

type Day={day:string;value:number};
export function DailyBars({days,metric}:{days:Day[];metric:Metric}){
  const [day,setDay]=useState('');
  const i=days.findIndex(d=>d.day===day);
  const index=i<0?days.length-1:i;
  const current=days[index];
  if(!current)return <p className="ad-no-chart">표시할 일별 기록이 없습니다.</p>;
  const max=Math.max(...days.map(d=>d.value));
  const format=(date:string)=>date.slice(5).replace('-','.');
  return <div className="ad-series">
    <div className="ad-cursor" role="status"><span>{current.day.replaceAll('-','.')} · {metrics[metric]}</span><strong>{n(current.value)}회</strong></div>
    <div className="ad-plot">
      <div className="ad-bars" aria-hidden="true">{days.map((d,j)=>
        <div key={d.day} data-selected={j===index}><i style={{height:(max?100*d.value/max:0)+'%',animationDelay:j*12+'ms'}}/></div>)}</div>
      {days.length>1&&<input aria-label="날짜별 이용 횟수" type="range" style={{'--day-width':100/days.length+'%'} as React.CSSProperties} min={0} max={days.length-1} value={index}
        aria-valuetext={current.day+' '+metrics[metric]+' '+n(current.value)+'회'}
        onChange={e=>setDay(days[Number(e.target.value)].day)}/>}
    </div>
    <div className="ad-axis"><span>{format(days[0].day)}</span><span>{max?'하루 최대 '+n(max)+'회':'기록 없음'}</span><span>{days.length>1&&format(days.at(-1)!.day)}</span></div>
  </div>;
}

export default function ActivityChart({days,stats,period,metric,onSelect}:{days:Day[];stats:ActivityStats;period:ActivityPeriod;metric:Metric;onSelect:(metric:Metric)=>void}){
  return <div className="ad-chart sf-night">
    <div className="ad-chart-title"><h3>이용 추이</h3><span>{period==='all'?'누적 합계 · 그래프는 최근 30일':'한국시간 기준'}{days.length>1?' · 날짜를 눌러 확인':''}</span></div>
    <div className="ad-chart-grid">
      <div className="ad-chart-keys" role="group" aria-label="그래프로 볼 지표">{(Object.keys(metrics) as Metric[]).map(key=>
        <button type="button" key={key} onClick={()=>onSelect(key)} aria-pressed={metric===key}>
          <span>{metrics[key]}</span><strong>{n(stats[key])}<small>회</small></strong>
        </button>)}</div>
      <DailyBars key={metric+period} days={days} metric={metric}/>
    </div>
  </div>;
}
