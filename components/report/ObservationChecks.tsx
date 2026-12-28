'use client';
import React,{useEffect,useState,useRef} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {canonicalPage} from '@/lib/geoComparison';
import {citationCounts,observedCount,repeatedScreens,screenLabels,type ScreenResult} from '@/lib/observationChecks';
import {reviewDefaults,seoulDay} from '@/lib/reviewDefaults';
import {verifiedAnswers} from '@/lib/citationReview';
import {readTrafficTable} from '@/lib/trafficImport';
import {naverEvidence,naverSearchLinks,pastedQuery} from '@/lib/naverClipboard';
import {NaverReading,useNaverRun} from './NaverRun';
import ReviewCopy from './ReviewCopy';

function Trials({name,context,brand,target,question}:{question:string;name:string;context:string;brand:string;target:string}){
  const [values,update]=useState<ScreenResult[]>(['empty','empty','empty']);
  const [suggestion,suggest]=useState<ReturnType<typeof naverEvidence>>();
  function inspect(data:DataTransfer){
    const raw=data.getData('text/plain')||data.getData('text/uri-list');
    suggest(naverEvidence(raw,data.getData('text/html'),target,brand,question,name));
  }
  const next=values.indexOf('empty');
  const result=repeatedScreens(values);
  const text='첫 화면 · '+screenLabels[values[0]]+'\n유효 답변 '+result.valid+'건 중 자사 인용 '+
    (result.rate===null?'비율 산출 불가':result.cited+'건 ('+result.rate+'%)')+
    '\n영역 미출현 '+result.hidden+'건 · 조회 실패 '+result.failed+'건'+
    (result.changed===null?'\n3회 비교 보류':result.changed?'\n세 번의 결과가 달라 추가 확인 권장':'\n세 번 모두 동일한 결과');
  const record=[context,name,...values.map((v,i)=>(i+1)+'회 · '+screenLabels[v]),text].join('\n');
  return <fieldset className="min-w-0 my-3"><legend className="font-bold">{name}</legend>
    {next>=0&&<><label>{next+1}회 출처 확인
      <input value="" onChange={()=>{}} placeholder="출처 링크 끌어놓기" onDrop={e=>{e.preventDefault();inspect(e.dataTransfer)}} onDragOver={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();inspect(e.clipboardData)}}/>
    </label>
      {suggestion&&<div className="ms-hint" role="status">
        {suggestion.reason}
        {suggestion.links.slice(0,3).map(link=><div key={link}>{link}</div>)}
        {suggestion.kind!=='empty'&&<button type="button" onClick={()=>{
          update(values.map((old,j)=>j===next?suggestion.kind:old));suggest(undefined);
        }}>{next+1}회 · {screenLabels[suggestion.kind]} 확인</button>}
      </div>}</>}
    <div className="ms-fields">{values.map((v,i)=><label key={i}>{i+1}회
      <select value={v} onChange={e=>{suggest(undefined);update(values.map((old,j)=>i===j?e.target.value as ScreenResult:old));}}>
        {Object.entries(screenLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </label>)}</div>
    {values.some(v=>v!=='empty')&&<div className="ms-result" role="status">{text}</div>}
    {!values.includes('empty')&&<ReviewCopy key={record} value={record} label={name+' 결과 복사'}/>}
  </fieldset>;
}

export function NaverChecks({report}:{report:MarketingReport}){
  const auto=useNaverRun();
  const questions=Array.from(new Set(report.llmCitationTest?.results.filter(r=>r.engine==='chatgpt').map(r=>r.question)||[]));
  const [custom,ask]=useState<string>(),[device,setDevice]=useState('모바일');
  const question=custom??auto?.query??questions[0]??'';
  const [region,setRegion]=useState(''),[date,setDate]=useState('');
  const defaults=reviewDefaults(report);
  const links=naverSearchLinks(question);
  const screen={question,brand:defaults.brand,target:report.pageEvidence?.finalUrl||report.url};
  useEffect(()=>{
    setDate(seoulDay(Date.now()));
    setDevice(window.matchMedia('(pointer: coarse) and (max-width: 1024px)').matches?'모바일':'PC');
  },[]);
  const context=[date,device,region.trim()||'지역 미지정',question.trim()].join(' · ');
  return <details className="ms-review" data-hide-on-export>
    <summary>네이버 AI 브리핑과 AI 탭 비교{auto?.result?' · '+(auto.result.brief.state==='cited'||auto.result.tab.state==='cited'?'자사 인용':'결과 보기'):''}</summary>
    <NaverReading/>
    <p>직접 확인 · 최대 3회. 조건을 바꾸면 기록이 지워집니다.</p>
    {!!questions.length&&<label>진단 질문 불러오기<select value={questions.includes(question)?question:''} onChange={e=>ask(e.target.value)}>
      <option value="">직접 입력</option>{questions.map((q,i)=><option key={q} value={q}>{i+1}. {q}</option>)}
    </select></label>}
    <label>질문 또는 네이버 검색 주소<textarea className="ms-query" rows={2}
      placeholder="검색어 입력 또는 네이버 검색 주소 붙여넣기"
      onPaste={e=>{const q=pastedQuery(e.clipboardData.getData('text/plain'));if(q){e.preventDefault();ask(q);}}} value={question} onChange={e=>ask(e.target.value.replace(/[\r\n]+/g,' '))} autoComplete="off" maxLength={250}/></label>
    <div className="ms-fields">
      <label>확인일<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>지역 (선택)<input value={region} autoComplete="off" placeholder="미지정" maxLength={32} onChange={e=>setRegion(e.target.value)}/></label>
      <label>기기<select value={device} onChange={e=>setDevice(e.target.value)}><option>모바일</option><option>PC</option></select></label>
    </div>
    {defaults.region&&region!==defaults.region&&<button type="button" onClick={()=>setRegion(defaults.region)}>사업장 지역에서 확인 · {defaults.region}</button>}
    {question.trim()&&date?<div key={JSON.stringify([date,device,region,question])}>
      <nav className="ms-search" aria-label="네이버 검색 화면">
        <a target="_blank" rel="noopener noreferrer" href={links.brief}>통합검색 · 브리핑 ↗</a>
        <a target="_blank" rel="noopener noreferrer" href={links.tab}>AI 탭 열기 ↗</a>
      </nav>
      <p className="ms-sub">출처 전체보기를 열고 링크를 끌어놓거나 답변과 출처를 붙여넣으세요.</p>
      <Trials name="AI 브리핑" context={context} {...screen}/><Trials name="AI 탭" context={context} {...screen}/>
    </div>:<p>질문과 확인일을 입력하세요.</p>}
    <p className="ms-sub">미출현·실패는 비율에서 제외합니다. 결과는 저장되지 않습니다.</p>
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
