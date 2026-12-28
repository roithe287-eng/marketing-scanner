'use client';
import ReadingText from './ReadingText';
import React,{useId,useState} from 'react';
import {calculateSimpleGoal,describeGoal,formatGoalRate,type SimpleGoalInputs} from '@/lib/growthKpi';
import {GROWTH_MEASUREMENT,GROWTH_SOURCES} from '@/lib/growthKnowledge';
import {CopyWork} from './CopyWork';
import type {reportGoal} from '@/lib/reportGoal';
type Mode='conversion'|'search';
type Props={targetUrl:string;platform?:'naver-store';goal?:ReturnType<typeof reportGoal>};
type Draft={inputs:SimpleGoalInputs;period:string};
const empty=():SimpleGoalInputs=>({opportunities:'',completed:'',targetCompleted:''});
const newDraft=():Draft=>({inputs:empty(),period:'최근 28일'});
const count=(n:number|null)=>n===null?'미입력':n.toLocaleString('ko-KR')+'회';

export default function GrowthKpiPanel(props:Props) {
 return <GoalCalculator key={JSON.stringify([props.targetUrl,props.platform,props.goal?.label])} {...props}/>;
}
function GoalCalculator({targetUrl,platform,goal}:Props) {
 const store=platform==='naver-store',initialChannel=store?'직접 확인한 스토어 유입':'Google 자연 검색';
 const id=useId();
 const [mode,setMode]=useState<Mode>('conversion');
 const [channels,setChannels]=useState({conversion:initialChannel,search:initialChannel});
 const [drafts,setDrafts]=useState<Record<string,Draft>>({});
 const channel=channels[mode],scope=mode+'|'+channel;
 const {inputs,period}=drafts[scope]||newDraft();
 function edit(change:(draft:Draft)=>Draft){
   setDrafts(previous=>({...previous,[scope]:change(previous[scope]||newDraft())}));
 }
 const result=calculateSimpleGoal(inputs),search=mode==='search',unit=search?'검색 노출':'방문',done=search?'검색 클릭':goal?.label||'문의·구매 완료';
 const rateLabel=formatGoalRate(result.rate),detail=describeGoal(result,unit,done);
 const entered=Object.values(inputs).filter(value=>value.trim()).length;
 const inputSource='직접 입력';
 const hasErrors=Object.keys(result.errors).length>0;
 const requiredLabel=result.required===null?'미산출':count(result.required);
 const labels={opportunities:search?'현재 검색 노출수':'현재 방문 횟수',completed:search?'현재 검색 클릭수':goal?`‘${goal.label}’까지 이어진 방문 횟수`:'문의·구매가 완료된 방문 횟수',targetCompleted:search?'원하는 검색 클릭수':goal?`목표 ‘${goal.label}’ 방문 횟수`:'목표로 하는 완료 방문 횟수'};
 const helps={opportunities:search?'검색 결과에 페이지가 표시된 횟수':store?'같은 집계 기준의 방문 횟수를 직접 입력하세요.':'GA4의 세션 수를 입력하세요.',completed:search?'위 노출과 같은 기간의 클릭수':'같은 방문에서 같은 행동이 여러 번 완료되어도 1회로 셉니다.',targetCompleted:'같은 길이의 기간에 달성하고 싶은 목표'};
 function update(key:keyof SimpleGoalInputs,value:string){edit(draft=>({...draft,inputs:{...draft.inputs,[key]:value}}));}
 const copyText=[inputSource+' · '+done+' 목표 계산',targetUrl,channel+' · '+(period.trim()||'기간 미입력'),
   '현재 '+unit+' '+count(result.values.opportunities)+' 중 '+done+' '+count(result.values.completed),
   '현재 비율 '+rateLabel,'목표 '+done+' '+count(result.values.targetCompleted),'필요 '+unit+' '+requiredLabel,detail,
   '입력한 기간과 같은 길이의 기간에 현재 비율이 유지된다고 가정합니다.'].join('\n');
 return <section id={store?undefined:"report-simple-kpi"} className="report-card report-growth-kpi" aria-label="간단 목표 계산기">
  <div className="report-card-heading"><h3>{search?'목표 클릭 수를 얻는 데 필요한 노출 수':'목표 완료 건수에 필요한 방문 수'}</h3><p className="report-note">현재 수치 두 개와 목표 수치를 입력하세요. 현재의 클릭률 또는 완료율이 유지될 때 필요한 규모를 계산합니다.</p></div>
  <div className="work-tabs simple-kpi-tabs" role="group" aria-label="계산할 목표 선택">{[['conversion',goal?`${goal.label} 목표`:'문의·구매 목표'],['search','검색 클릭 목표']].map(([key,label])=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>setMode(key as Mode)}>{label}</button>)}</div>
  <div className="growth-kpi-context"><label>계산에 사용할 유입 채널<select value={channel} onChange={e=>{const value=e.target.value;setChannels(previous=>({...previous,[mode]:value}));}}>{store?<><option>직접 확인한 스토어 유입</option><option>직접 확인한 검색 유입</option><option>직접 확인한 광고 유입</option></>:<><option>Google 자연 검색</option><option>네이버 웹 자연 검색</option>{!search&&<><option>전체 유입</option><option>AI 서비스 유입</option></>}</>}</select></label><label>집계 기간<input value={period} maxLength={100} onChange={e=>{const value=e.target.value;edit(draft=>({...draft,period:value}));}} placeholder="집계 기간"/></label></div>
  <div className="simple-kpi-fields">{(Object.keys(labels) as (keyof SimpleGoalInputs)[]).map((key,i)=><label htmlFor={`${id}-${key}`} key={key}><span><b>{i+1}</b>{labels[key]} <small>(회)</small></span><input id={`${id}-${key}`} type="number" inputMode="numeric" min="0" max="1000000000000" step="1" value={inputs[key]} placeholder="숫자 입력" aria-invalid={!!result.errors[key]} aria-describedby={`${id}-${key}-help`} onChange={e=>update(key,e.target.value)}/><small id={`${id}-${key}-help`}>{result.errors[key]?'입력 확인 · '+result.errors[key]:helps[key]}</small></label>)}</div>
  <div className="simple-kpi-result" aria-live="polite" aria-atomic="true">
   {entered===3&&!hasErrors?<><h4>{inputSource} · {channel}</h4>
    <dl className="goal-summary">
     <div><dt>현재 {search?'클릭률':'완료율'}</dt><dd>{rateLabel}<small>{unit} {count(result.values.opportunities)} 중 {done} {count(result.values.completed)}</small></dd></div>
     <div><dt>목표 {done}</dt><dd>{count(result.values.targetCompleted)}<small>{period.trim()||'기간 미입력'}</small></dd></div>
     <div><dt>필요 {unit}</dt><dd>{requiredLabel}<small>현재 비율 유지 가정</small></dd></div>
    </dl></>:<><h4>{hasErrors? `입력 오류 ${Object.keys(result.errors).length}개 · 표시된 칸을 확인하세요`: `수치 ${entered} / 3개 입력`}</h4>{result.rate!==null&&<p>현재 {search?'클릭률':'완료율'} {rateLabel}</p>}{entered<3&&<p>남은 수치 {3-entered}개를 입력하면 목표를 계산합니다.</p>}</>}
   {(hasErrors||entered===3||result.required===0)&&<p><ReadingText>{detail}</ReadingText></p>}
  </div>
  <p className="report-note">{search?'같은 기간·채널에서 집계한 노출 수와 클릭 수를 입력하세요.':'같은 기간·채널·완료 기준으로 집계한 수치를 입력하세요.'} 필요한 {search?'노출':'방문'} 수는 소수점 이하를 올림합니다.</p>
  <div className="growth-kpi-controls"><button type="button" className="report-secondary-button" disabled={!entered} onClick={()=>edit(draft=>({...draft,inputs:empty()}))}>이 채널의 수치 비우기</button>
   <CopyWork key={JSON.stringify([scope,period,inputs])} text={copyText} label="계산 내용 복사" disabled={hasErrors||result.values.targetCompleted===null||(result.required===null&&(result.values.opportunities===null||result.values.completed===null))}/>
  </div>
  {store?<div className="smartstore-empty"><strong>판매자센터 또는 광고 보고서에서 같은 기간의 수치를 가져오세요.</strong><p>이 계산기는 스토어 통계와 연동하지 않습니다. 직접 입력할 때 기간·유입·집계 단위를 맞추세요. 방문 횟수와 주문 건수처럼 기준이 다른 값은 따로 보세요.</p></div>:<details open className="growth-measurement"><summary className="simple-report-summary"><span>{search?'검색 노출·클릭 수 확인 위치':'방문·완료 수 확인 위치'}</span></summary><div>{GROWTH_MEASUREMENT.filter(m=>search?/Search Console|서치어드바이저|검색/.test(m.where):/GA4|애널리틱스/.test(m.where)).map(m=><article key={m.title}><h4>{goal&&!search&&m.title==='사이트 문의·구매'?`${goal.label} · 사이트 방문`:m.title}</h4><strong>{m.where}</strong><p><ReadingText mode="check">{m.metric}</ReadingText></p><p>{!search&&goal?`${goal.check} 집계 기간과 채널을 맞추고, 실제 완료와 연결된 방문만 입력하세요.`:m.note}</p><a href={GROWTH_SOURCES[m.source].url} target="_blank" rel="noopener noreferrer">공식 측정 가이드 ↗</a></article>)}</div></details>}
 </section>;
}
