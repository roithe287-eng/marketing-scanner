'use client';
import React,{useEffect,useState} from 'react';
import {clickSectors,clickSummary,type ClickPeriod,type ClickSnapshot,type GroupBy,type Sector} from '@/lib/sampleClickStats';
import {numberText as n} from '@/lib/adminCharts';
import {koreanTime} from './activityFormat';
import type {FunnelSnapshot} from '@/lib/sampleFunnel';
import type {ActionSnapshot} from '@/lib/sampleActions';
import SampleActionPanel from './SampleActionPanel';
import SampleFunnelPanel from './SampleFunnelPanel';
import {DailyBars} from './ActivityChart';
import ScannerIcon from '@/components/report/ScannerIcon';

const reports=[['funnel','전환 퍼널','chart'],['actions','실행안 전환','compare'],['clicks','클릭 순위','focus']] as const;
type Report=typeof reports[number][0];
const periods=[['1','오늘'],['7','7일'],['30','30일'],['all','누적 전체']] as const;
const modes=[['topic','실행안별'],['item','점검 항목별']] as const;
function share(count:number,total:number){
  const percent=100*count/total;
  return percent<0.1?'<0.1%':percent.toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
}

export default function SampleClickDashboard({active,revision}:{active:boolean;revision:number}){
  const [report,setReport]=useState<Report>('funnel');
  const [actions,setActions]=useState<ActionSnapshot|null>(null);
  const isActions=report==='actions';
  useEffect(()=>{
    const selected=new URLSearchParams(location.search).get('analysis');
    if(selected==='actions'||selected==='clicks')setReport(selected);
  },[]);
  function choose(value:Report){
    setReport(value);
    const url=new URL(location.href);
    if(value==='funnel')url.searchParams.delete('analysis');
    else url.searchParams.set('analysis',value);
    history.replaceState(history.state,'',url);
  }
  const [period,setPeriod]=useState<ClickPeriod>('7');
  const [sector,setSector]=useState<Sector>('all');
  const [group,setGroup]=useState<GroupBy>('topic');
  const [data,setData]=useState<(ClickSnapshot & {funnel:FunnelSnapshot|null})|null>(null);
  const [error,setError]=useState(false),[retry,setRetry]=useState(0);

  useEffect(()=>{
    if(!active)return;
    setError(false);
    const controller=new AbortController();
    let pending=false;
    async function refresh(){
      if(pending||document.hidden)return;
      pending=true;
      try{
        const r=await fetch(isActions?'/api/admin?view=sample-actions':'/api/admin?view=sample-clicks',{cache:'no-store',signal:controller.signal});
        if(controller.signal.aborted)return;
        if(r.status===401||r.status===403){setData(null);setActions(null);window.location.replace('/login');return;}
        if(!r.ok)throw new Error();
        const snapshot=await r.json();
        if(!controller.signal.aborted){
          if(isActions)setActions(snapshot);else setData(snapshot);
          setError(false);
        }
      }catch{if(!controller.signal.aborted)setError(true);}
      finally{pending=false;}
    }
    void refresh();
    const timer=window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[active,revision,retry,isActions]);

  const current=isActions?actions:data;
  const view=data&&!isActions?clickSummary(data,period,sector,group):null;
  const first=view?.ranked[0];
  const leaders=view?.ranked.filter(row=>row.rank===1).length||0;
  const byTopic=group==='topic';
  const selected=clickSectors.find(s=>s.id===sector)?.sector||'전체 업종';
  return <section id="admin-sample-clicks" tabIndex={-1} hidden={!active} aria-busy={active&&!error&&!current}>
    <div className="admin-section-head">
      <h2>체험판 전환 분석</h2>
      <p className="access-muted">{current?koreanTime(current.updatedAt)+' 기준 · 1분마다 갱신':error?'집계 미확인':'집계 불러오는 중…'}</p>
    </div>
    <div className="af-switch" role="group" aria-label="체험판 통계 보기">
      {reports.map(([id,label,icon])=><button type="button" key={id} aria-pressed={report===id}
        onClick={()=>choose(id)}><ScannerIcon name={icon} size={18}/>{label}</button>)}
    </div>
    <p className="access-muted">{report==='funnel'?'체험판에서 실행안을 보고 이용 문의를 마치기까지, 같은 탭에서 30분 이내에 이어진 방문을 집계합니다.'
      :isActions?'어떤 실행안이 실제 문의로 이어졌는지 열람 수와 유료 플랜 클릭 수를 기준으로 비교합니다.'
      :'체험판의 점검 근거에서 ‘유료 플랜에서 확인 가능’을 누른 횟수입니다. 한 사람이 여러 번 누르면 각각 집계합니다.'}</p>
    {error&&<div role="alert" className="access-error">체험판 통계를 불러오지 못했습니다. {current&&'마지막으로 확인한 집계입니다.'}
      <button type="button" className="access-secondary" onClick={()=>setRetry(v=>v+1)}>다시 시도</button></div>}
    {current&&<>
      <div className="admin-dashboard-controls">
        <div role="group" aria-label="체험판 집계 기간">{periods.map(([value,label])=>
          <button key={value} type="button" aria-pressed={period===value} onClick={()=>setPeriod(value)}>{label}</button>)}</div>
        <label>체험 업종<select value={sector} onChange={e=>setSector(e.target.value as Sector)}>
          <option value="all">전체 업종</option>
          {clickSectors.map(s=><option key={s.id} value={s.id}>{s.sector}</option>)}
        </select></label>
      </div>
      {isActions&&actions&&<SampleActionPanel snapshot={actions} period={period} sector={sector} selected={selected}/>}
      {data&&view&&(report==='funnel'?(data.funnel
        ?<SampleFunnelPanel snapshot={data.funnel} period={period} sector={sector} selected={selected}/>
        :<div className="access-error" role="alert">전환 통계를 불러오지 못했습니다. <button className="access-secondary" type="button" onClick={()=>setRetry(v=>v+1)}>다시 시도</button></div>
      ):<>
      <div className="ad-chart sf-night ac-report">
        <div className="ad-chart-title"><h3>{selected} · 클릭 추이</h3>
          <span>{period==='all'?'그래프는 최근 30일 · ':''}한국시간 기준{view.days.length>1&&' · 날짜를 눌러 확인'}</span></div>
        <div className="ad-chart-grid">
          <div className="ac-highlight" aria-live="polite" aria-atomic="true">
            <span>{period==='all'?'누적':period==='1'?'오늘':'최근 '+period+'일'} 클릭 수</span>
            <strong>{n(view.total)}<small>회</small></strong>
            {first&&<div>
              <span>{leaders>1?'공동 1위 · '+leaders+'개':(byTopic?'실행안':'점검 항목')+' 1위'} · {leaders>1?'각 ':''}{n(first.count)}회</span>
              <b>{leaders>1?'아래 순위에서 함께 확인하세요':first.title}</b>
            </div>}
          </div>
          <DailyBars key={sector+period} label="유료 플랜 클릭" days={view.days}/>
        </div>
      </div>
      <div className="ac-heading">
        <h3>클릭 순위</h3>
        <div role="group" aria-label="순위 기준">{modes.map(([value,label])=>
          <button type="button" key={value} aria-pressed={group===value} onClick={()=>setGroup(value)}>{label}</button>)}</div>
      </div>
      {first?<div key={group+sector+period}>
        <p className="access-muted">{byTopic?'수정 전후에 제시된 실행안을 구분합니다. 순위를 펼치면 업종별 클릭 수가 보입니다.':'같은 점검 항목에 속한 실행안을 합산합니다. 순위를 펼치면 실행안별 클릭 수가 보입니다.'}</p>
        <ol className="ac-list" aria-label={byTopic?'실행안별 클릭 순위':'점검 항목별 클릭 순위'}>
          {view.ranked.map(row=><li key={row.id}>
            <details>
              <summary>
                <b className="ac-rank" data-top={row.rank===1}>{row.rank}위</b>
                <span className="ac-name">{row.title}{row.detail&&<small>{row.detail}</small>}</span>
                <span className="ac-track" aria-hidden="true"><i style={{width:(100*row.count/view.total)+'%'}}/></span>
                <span className="ac-count">{n(row.count)}회<small>{share(row.count,view.total)}</small></span>
                <ScannerIcon name="arrow" size={16}/>
              </summary>
              <dl>{row.parts.map(part=><div key={part.name}><dt>{part.name}</dt><dd>{n(part.count)}회</dd></div>)}</dl>
            </details>
          </li>)}
        </ol>
      </div>:<div className="ac-empty" role="status">
        <strong>{data.firstDay?'선택한 조건에 해당하는 클릭이 없습니다.':'첫 클릭을 기다리고 있습니다.'}</strong>
        {data.firstDay?<button type="button" className="access-secondary" onClick={()=>{setPeriod('all');setSector('all');}}>전체 업종 누적 보기</button>
          :<p>체험판에서 실행안의 유료 플랜 버튼을 누르면 순위가 표시됩니다.</p>}
      </div>}
      <p className="access-muted ac-note">{data.firstDay&&'첫 집계일 '+data.firstDay.replaceAll('-','.')+' · '}비중은 선택한 조건의 전체 클릭 수를 기준으로 합니다. 표시 순서와 노출 횟수가 달라 클릭률이나 결제 전환율로 해석할 수 없습니다. 브라우저가 전송을 차단하면 일부 클릭이 빠질 수 있습니다.</p>
      </>)}
    </>}
  </section>;
}
