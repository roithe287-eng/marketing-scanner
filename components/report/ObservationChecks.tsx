'use client';
import React,{useEffect,useState,useRef} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {canonicalPage} from '@/lib/geoComparison';
import {citationCounts,observedCount,repeatedScreens,screenLabels,type ScreenResult} from '@/lib/observationChecks';
import {reviewDefaults,seoulDay,suggestScreen} from '@/lib/reviewDefaults';
import {verifiedAnswers} from '@/lib/citationReview';
import {readTrafficTable} from '@/lib/trafficImport';
import ReviewCopy from './ReviewCopy';

function Trials({name,context,brand,target}:{name:string;context:string;brand:string;target:string}){
  const [values,update]=useState<ScreenResult[]>(['empty','empty','empty']);
  const [suggestion,suggest]=useState<ScreenResult>();
  const next=values.indexOf('empty');
  const result=repeatedScreens(values);
  const text='첫 화면 · '+screenLabels[values[0]]+'\n유효 답변 '+result.valid+'건 중 자사 인용 '+
    (result.rate===null?'비율 산출 불가':result.cited+'건 ('+result.rate+'%)')+
    '\n영역 미출현 '+result.hidden+'건 · 조회 실패 '+result.failed+'건'+
    (result.changed===null?'\n3회 비교 보류':result.changed?'\n세 번의 결과가 달라 추가 확인 권장':'\n세 번 모두 동일한 결과');
  const record=[context,name,...values.map((v,i)=>(i+1)+'회 · '+screenLabels[v]),text].join('\n');
  return <fieldset className="min-w-0 my-3"><legend className="font-bold">{name}</legend>
    {next>=0&&<><label>{next+1}회 답변·출처 붙여넣기
      <input value="" onChange={()=>{}} placeholder="복사한 내용을 붙여 넣으세요" onPaste={e=>{
        e.preventDefault();const raw=e.clipboardData.getData('text/plain');
        suggest(raw.length>30000?'empty':suggestScreen(raw,target,brand));
      }}/></label>
      {suggestion==='empty'?<p role="status">자사명·링크를 확인하기 어렵습니다. 아래에서 직접 선택하세요.</p>:suggestion&&
        <button type="button" onClick={()=>{update(values.map((old,j)=>j===next?suggestion:old));suggest(undefined);}}>
          {next+1}회 · {screenLabels[suggestion]} 확인
        </button>}</>}
    <div className="ms-fields">{values.map((v,i)=><label key={i}>{i+1}회
      <select value={v} onChange={e=>{suggest(undefined);update(values.map((old,j)=>i===j?e.target.value as ScreenResult:old));}}>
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
  const defaults=reviewDefaults(report);
  const screen={brand:defaults.brand,target:report.pageEvidence?.finalUrl||report.url};
  useEffect(()=>{
    setDate(seoulDay(Date.now()));
    setDevice(window.matchMedia('(pointer: coarse) and (max-width: 1024px)').matches?'모바일':'PC');
  },[]);
  const context=[date,device,region.trim(),question.trim()].join(' · ');
  return <details className="ms-review" data-hide-on-export>
    <summary>네이버 AI 브리핑과 AI 탭 · 직접 본 결과 비교</summary>
    <p>같은 질문을 같은 조건으로 세 번 확인하세요. 화면에서 확인한 상태만 입력하며 조건을 바꾸면 결과가 초기화됩니다.</p>
    {!!questions.length&&<label>진단 질문 불러오기<select value={questions.includes(question)?question:''} onChange={e=>ask(e.target.value)}>
      <option value="">직접 입력</option>{questions.map((q,i)=><option key={q} value={q}>{i+1}. {q}</option>)}
    </select></label>}
    <label>네이버에서 확인할 질문<textarea className="ms-query" rows={4} value={question} onChange={e=>ask(e.target.value.replace(/[\r\n]+/g,' '))} autoComplete="off" maxLength={250}/></label>
    <div className="ms-fields">
      <label>확인일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>지역<input value={region} autoComplete="off" placeholder="예) 부산" maxLength={32} onChange={e=>setRegion(e.target.value)}/></label>
      <label>기기<select value={device} onChange={e=>setDevice(e.target.value)}><option>모바일</option><option>PC</option></select></label>
    </div>
    {defaults.region&&region!==defaults.region&&<button type="button" onClick={()=>setRegion(defaults.region)}>사업장 지역에서 확인 · {defaults.region}</button>}
    {question.trim()&&<p><a target="_blank" rel="noopener noreferrer" href={'https://search.naver.com/search.naver?query='+encodeURIComponent(question.trim())}>이 질문으로 네이버 검색 ↗</a></p>}
    {question.trim()&&region.trim()&&date?<div key={JSON.stringify([date,device,region,question])}>
      <p className="ms-sub">공개 답변을 붙여 넣으면 자사명·URL을 이 화면에서만 찾아 분류를 제안합니다. 링크가 실제 출처인지 확인한 뒤 적용하세요.</p>
      <Trials name="AI 브리핑" context={context} {...screen}/><Trials name="AI 탭" context={context} {...screen}/>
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
    <p>AI 답변 실측일을 기본 기간으로 채웁니다. 원본 기간에 맞게 수정하세요. 기간을 바꾸거나 동의를 해제하면 수치가 지워집니다.</p>
    <div className="ms-import">
      <p>표 첫 줄에 URL, 시작일, 종료일, Google AI 클릭, AI 추천 방문을 적어 주세요. 기간 열이 없으면 아래 날짜를 사용합니다. 일반 검색 클릭은 제외합니다.</p>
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
    <p className="ms-sub">현재 보고서의 실측 일자를 사용합니다. 직접 입력한 클릭·방문 수는 이 화면에서만 사용합니다. 세 지표는 집계 기준이 달라 합산하거나 매출 기여도로 환산하지 않습니다.</p>
  </>;
}
