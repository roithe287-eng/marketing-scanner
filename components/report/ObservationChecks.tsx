'use client';
import React,{useState,useRef} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {canonicalPage} from '@/lib/geoComparison';
import {citationCounts,observedCount} from '@/lib/observationChecks';
import {seoulDay} from '@/lib/reviewDefaults';
import {verifiedAnswers} from '@/lib/citationReview';
import {readTrafficTable} from '@/lib/trafficImport';
import ReviewCopy from './ReviewCopy';

export function TrafficCheck({report}:{report:MarketingReport}){
  const [allowed,setAllowed]=useState(false);
  const page=canonicalPage(report.pageEvidence?.finalUrl||report.url);
  if(!page)return null;
  return <details className="ms-review" data-hide-on-export>
    <summary>이 URL의 AI 인용과 실제 유입 대조</summary>
    <p>{page}</p>
    <label><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/>해당 사이트의 유입 자료를 사용할 권한과 동의가 있습니다.</label>
    {allowed&&<TrafficInputs key={page} report={report} page={page}/>}
  </details>;
}

function TrafficInputs({report,page}:{report:MarketingReport;page:string}){
  const dates=verifiedAnswers(report).map(r=>Date.parse(r.measuredAt||'')).filter(Number.isFinite).map(seoulDay).sort();
  const [start,setStart]=useState(dates[0]||''),[end,setEnd]=useState(dates.at(-1)||'');
  const [status,say]=useState('');
  const ticket=useRef(0);
  const [google,clicks]=useState(''),[ai,visits]=useState('');
  function reset(){ticket.current++;clicks('');visits('');say('');}
  async function read(data:File|string){
    reset();const id=ticket.current;
    try{
      if(typeof data!=='string'&&data.size>1_000_000)throw Error('1MB 이하 표를 선택하세요.');
      const text=typeof data==='string'?data:await data.text();
      if(id!==ticket.current)return;
      const sample=readTrafficTable(text,page,{start,end});
      setStart(sample.start);setEnd(sample.end);clicks(sample.google??'');visits(sample.ai??'');
      say('일치한 URL의 수치를 채웠습니다. 기간과 수치를 원본에서 확인하세요.');
    }catch(e){if(id===ticket.current)say(e instanceof Error?e.message:'표를 읽지 못했습니다.');}
  }
  const result=citationCounts(report,page,start,end);
  const record=[page,start+' ~ '+end+' (한국시간)','OpenAI API 인용 · '+(result?result.total+'개 유효 질문 중 '+result.cited+'개':'해당 기간 관측 없음'),
    'Google AI 클릭 · '+observedCount(google),'AI 추천 방문 · '+observedCount(ai)].join('\n');
  return <>
    <p>기간을 바꾸거나 동의를 해제하면 입력값이 지워집니다.</p>
    <div className="ms-import">
      <p>필수 열은 URL과 Google AI 클릭 또는 AI 추천 방문입니다. 시작일·종료일이 없으면 아래 기간을 사용합니다.</p>
      <label>유입 집계표 불러오기 · 1MB 이하<input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)void read(file);
      }}/></label>
      <label>표 붙여넣기<input value="" onChange={()=>{}} placeholder="열 이름을 포함한 셀 붙여넣기" onPaste={e=>{e.preventDefault();void read(e.clipboardData.getData('text/plain'));}}/></label>
      <span role="status">{status}</span>
    </div>
    <div className="ms-fields">
      <label>시작일<input type="date" value={start} onChange={e=>{reset();setStart(e.target.value);}}/></label>
      <label>종료일<input type="date" value={end} onChange={e=>{reset();setEnd(e.target.value);}}/></label>
    </div>
    {start&&end&&(start>end?<p role="alert">종료일을 확인하세요.</p>:<>
      <div className="ms-fields">
        <label>Google AI 클릭<input autoComplete="off" inputMode="numeric" maxLength={18} value={google} onChange={e=>{ticket.current++;say("");clicks(e.target.value);}}/></label>
        <label>AI 추천 방문<input autoComplete="off" inputMode="numeric" maxLength={18} value={ai} onChange={e=>{ticket.current++;say("");visits(e.target.value);}}/></label>
      </div>
      <div className="ms-result" role="status">{record}</div>
      {(google.trim()||ai.trim())&&!record.includes('정수 확인 필요')&&<ReviewCopy value={record} key={record} label="대조 내역 복사"/>}
    </>)}
    <p className="ms-sub">입력값은 저장하지 않습니다. 인용·클릭·방문은 집계 기준이 달라 각각 표시합니다.</p>
  </>;
}
