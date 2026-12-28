'use client';
import React,{useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {canonicalPage} from '@/lib/geoComparison';
import {citationCounts,observedCount,repeatedScreens,screenLabels,type ScreenResult} from '@/lib/observationChecks';
import ReviewCopy from './ReviewCopy';

function Trials({name,context}:{name:string;context:string}){
  const [values,update]=useState<ScreenResult[]>(['empty','empty','empty']);
  const result=repeatedScreens(values);
  const text='첫 화면 · '+screenLabels[values[0]]+'\n유효 답변 '+result.valid+'건 중 자사 인용 '+
    (result.rate===null?'비율 산출 불가':result.cited+'건 ('+result.rate+'%)')+
    '\n영역 미출현 '+result.hidden+'건 · 조회 실패 '+result.failed+'건'+
    (result.changed===null?'\n3회 비교 보류':result.changed?'\n세 번의 결과가 달라 추가 확인 권장':'\n세 번 모두 동일한 결과');
  const record=[context,name,...values.map((v,i)=>(i+1)+'회 · '+screenLabels[v]),text].join('\n');
  return <fieldset className="min-w-0 my-3"><legend className="font-bold">{name}</legend>
    <div className="ms-fields">{values.map((v,i)=><label key={i}>{i+1}회
      <select value={v} onChange={e=>update(values.map((old,j)=>i===j?e.target.value as ScreenResult:old))}>
        {Object.entries(screenLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>)}</div>
    <div className="ms-result" role="status">{text}</div>
    {!values.includes('empty')&&<ReviewCopy key={record} value={record} label={name+' 결과 복사'}/>}
  </fieldset>;
}

export function NaverChecks({report}:{report:MarketingReport}){
  const questions=Array.from(new Set(report.llmCitationTest?.results.filter(r=>r.engine==='chatgpt').map(r=>r.question)||[]));
  const [question,ask]=useState(questions[0]||''),[device,setDevice]=useState('모바일');
  const [region,setRegion]=useState(''),[date,setDate]=useState('');
  const context=[date,device,region.trim(),question.trim()].join(' · ');
  return <details className="ms-review" data-hide-on-export>
    <summary>네이버 AI 브리핑과 AI 탭 · 직접 본 결과 비교</summary>
    <p>같은 질문을 같은 조건으로 세 번 확인하세요. 화면에서 확인한 상태만 입력하며 조건을 바꾸면 결과가 초기화됩니다.</p>
    {!!questions.length&&<label>진단 질문 불러오기<select value={questions.includes(question)?question:''} onChange={e=>ask(e.target.value)}>
      <option value="">직접 입력</option>{questions.map(q=><option key={q}>{q}</option>)}
    </select></label>}
    <label>네이버에 입력한 질문<input value={question} onChange={e=>ask(e.target.value)} autoComplete="off" maxLength={250}/></label>
    <div className="ms-fields">
      <label>확인일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>지역<input value={region} autoComplete="off" placeholder="예) 부산" maxLength={32} onChange={e=>setRegion(e.target.value)}/></label>
      <label>기기<select value={device} onChange={e=>setDevice(e.target.value)}><option>모바일</option><option>PC</option></select></label>
    </div>
    {question.trim()&&region.trim()&&date?<div key={JSON.stringify([date,device,region,question])}>
      <Trials name="AI 브리핑" context={context}/><Trials name="AI 탭" context={context}/>
    </div>:<p>질문과 확인일, 지역을 입력하면 두 화면을 따로 기록할 수 있습니다.</p>}
    <p className="ms-sub">조회 실패와 영역 미출현은 비율에서 제외합니다. 직접 확인한 값은 저장하거나 API 관측에 합치지 않습니다.</p>
  </details>;
}

export function TrafficCheck({report}:{report:MarketingReport}){
  const [allowed,setAllowed]=useState(false);
  const page=canonicalPage(report.pageEvidence?.finalUrl||report.url);
  if(!page)return null;
  return <details className="ms-review" data-hide-on-export>
    <summary>이 URL의 AI 인용과 실제 유입 대조</summary>
    <p>{page}</p>
    <label><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/>해당 사이트의 유입 자료를 사용할 권한과 동의가 있습니다.</label>
    {allowed&&<TrafficInputs report={report} page={page}/>}
  </details>;
}

function TrafficInputs({report,page}:{report:MarketingReport;page:string}){
  const [start,setStart]=useState(''),[end,setEnd]=useState('');
  const [google,clicks]=useState(''),[ai,visits]=useState('');
  function reset(){clicks('');visits('');}
  const result=citationCounts(report,page,start,end);
  const record=[page,start+' ~ '+end+' (한국시간)','OpenAI API 인용 · '+(result?result.total+'개 유효 질문 중 '+result.cited+'개':'해당 기간 관측 없음'),
    'Google AI 클릭 · '+observedCount(google),'AI 추천 방문 · '+observedCount(ai)].join('\n');
  return <>
    <p>같은 URL과 기간으로 필터링한 원본 수치를 입력하세요. AI 클릭을 구분할 수 없으면 비워 두세요. 기간을 바꾸거나 동의를 해제하면 입력값이 지워집니다.</p>
    <div className="ms-fields">
      <label>시작일<input type="date" value={start} onChange={e=>{reset();setStart(e.target.value);}}/></label>
      <label>종료일<input type="date" value={end} onChange={e=>{reset();setEnd(e.target.value);}}/></label>
    </div>
    {start&&end&&(start>end?<p role="alert">종료일을 확인하세요.</p>:<>
      <div className="ms-fields">
        <label>Google AI 클릭<input autoComplete="off" inputMode="numeric" maxLength={18} value={google} onChange={e=>clicks(e.target.value)}/></label>
        <label>AI 추천 방문<input autoComplete="off" inputMode="numeric" maxLength={18} value={ai} onChange={e=>visits(e.target.value)}/></label>
      </div>
      <div className="ms-result" role="status">{record}</div>
      {(google.trim()||ai.trim())&&!record.includes('정수 확인 필요')&&<ReviewCopy value={record} key={record} label="대조 내역 복사"/>}
    </>)}
    <p className="ms-sub">현재 보고서의 실측 일자를 사용합니다. 직접 입력한 클릭·방문 수는 이 화면에서만 사용합니다. 세 지표는 집계 기준이 달라 합산하거나 매출 기여도로 환산하지 않습니다.</p>
  </>;
}
