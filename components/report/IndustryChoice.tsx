'use client';
import React,{useState} from 'react';
import {reviseIndustry,type PeerEvidence} from '@/lib/industryRevision';
import ReviewCopy from './ReviewCopy';
import type {IndustryOption} from '@/lib/industryOptions';
import {visitorProfiles} from '@/lib/visitorProfiles';
import {companyFields} from '@/lib/companyFields';
import {POSITION_INDUSTRIES,positionProfile,type PositionCategory} from '@/lib/industryPositioning';
import {services} from '@/lib/serviceProfiles';

const categories=(Object.keys(POSITION_INDUSTRIES) as PositionCategory[]).filter(k=>k!=='etc');
const options=[
  {name:'기관·방문 서비스',list:visitorProfiles},
  {name:'전문 서비스',list:services.map(s=>({id:'service-'+s.id,label:s.label}))},
  {name:'기업·산업 분야',list:companyFields},
  {name:'업종·업태',list:categories.map(id=>({id,label:POSITION_INDUSTRIES[id]}))},
];
const normalize=(s:string)=>s.normalize('NFKC').trim().toLowerCase().replace(/[\s·ㆍ/]+/g,'');

/** A reader's selection prepares a separate comparison, never the captured report. */
export default function IndustryChoice({peers=[],correction=false,conflict=false,suggestions=[],multiple=false}:{peers?:PeerEvidence[];correction?:boolean;conflict?:boolean;suggestions?:IndustryOption[];multiple?:boolean}){
  const [canApply,setCanApply]=useState(false);
  React.useEffect(()=>{setCanApply(!!document.querySelector('.scanner-retry textarea#geo-questions:not(:disabled)'));});
  const [value,select]=useState('');
  const [query,search]=useState('');
  const service=services.find(s=>'service-'+s.id===value);
  const company=visitorProfiles.find(s=>s.id===value)||companyFields.find(c=>c.id===value);
  const category=categories.find(c=>c===value);
  const profile=category?positionProfile(category):null;
  const fields=company?.fields||service?.fields||profile?.criteria.map(c=>c.label);
  const label=company?.label||service?.label||profile?.label;
  const factory=(company||service)?.category==='manufacturing'||category==='manufacturing';
  const identity=company?('pattern' in company?company.pattern:company.identity):service?.identity;
  const plan=fields&&label?reviseIndustry(label,fields,factory,identity,peers):null;
  const term=normalize(query);
  const groups=options.map(g=>({...g,list:g.list.filter(item=>normalize(item.label).includes(term))})).filter(g=>g.list.length);
  const count=groups.reduce((n,g)=>n+g.list.length,0);
  return <div className="industry-review-note scanner-choice" data-hide-on-export>
    <strong>업종별 점검 기준 선택</strong>
    {suggestions.length>0&&<div className="industry-picks">
      <p>{multiple?'먼저 점검할 사업을 선택하세요.':'페이지에서 찾은 표현입니다. 맞는 분야를 선택하면 세부 기준이 열립니다.'}</p>
      <div>{suggestions.map(option=><button type="button" key={option.id}
        aria-pressed={value===option.id} onClick={()=>{search('');select(option.id);}}>
        <span>{option.word}</span><strong>{option.label}</strong>
      </button>)}</div>
    </div>}
    <div className="scanner-select-row">
      <input type="search" autoComplete="off" maxLength={48} aria-label="업종 검색" placeholder="업종 검색" value={query}
        onChange={e=>{search(e.target.value);select('');}}/>
      <select aria-label="업종별 점검 기준" value={value} disabled={!count} onChange={e=>select(e.target.value)}>
        <option value="">{count?'업종 선택 · '+count+'개':'검색 결과 없음'}</option>
        {groups.map(g=><optgroup key={g.name} label={g.name}>{g.list.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>)}
      </select>
    </div>
    <div aria-live="polite">
      {fields?<><strong>직접 선택한 기준 · {company?.label||service?.label||profile?.label}</strong>
        <ol style={{paddingInlineStart:'1.4em',margin:'8px 0',lineHeight:1.75,textAlign:'left'}}>
          {fields.map(field=><li key={field}>{field}</li>)}
        </ol>
        <p>{company?.firstStep||service?.firstStep||profile?.criteria[0].action}</p>
        {plan&&<div className="ms-review" key={value}>
          <strong>새 비교 후보 · {label}</strong>
          {plan.urls.length?<><p>수집한 페이지에서 새 업종과 일치하는 표현을 찾았습니다. 같은 상품이나 서비스를 제공하는지 확인하세요.</p>
            <ol>{plan.urls.map(url=><li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{url} ↗</a></li>)}</ol></>
            :<p>저장된 자료에서 조건에 맞는 업체를 찾지 못했습니다.</p>}
          <p>추가 후보 찾기 · 네이버 검색</p>
          <ol>{plan.queries.map(q=><li key={q}><a href={'https://search.naver.com/search.naver?query='+encodeURIComponent(q)} target="_blank" rel="noopener noreferrer">{q} ↗</a></li>)}</ol>
          <strong>다음 진단에 사용할 질문</strong>
          <ol>{plan.questions.map(q=><li key={q}>{q}</li>)}</ol>
          {canApply&&<button type="button" onClick={()=>document.dispatchEvent(new CustomEvent('scanner:questions',{detail:plan.questions}))}>다음 진단에 질문 3개 채우기</button>}
          <ReviewCopy value={plan.questions.join('\n')} label="질문 3개 복사"/>
          <p className="ms-sub">진단을 시작하기 전까지 질문을 바꿀 수 있습니다. 질문을 채우거나 복사할 때는 진단 횟수가 차감되지 않습니다.</p>
        </div>}
        <p>선택한 기준은 이 화면에만 적용됩니다. 원문과 진단 점수는 그대로 유지됩니다.</p></>
        :!count?<p>검색어를 줄이거나 지우면 다른 업종을 찾을 수 있습니다.</p>
        :correction?<p>납품처와 구분해 직접 판매하는 상품이나 제공하는 서비스를 고르세요.</p>:suggestions.length?null:<p>{multiple?'사업별 점검 기준을 선택해 비교하세요.':conflict?'제목과 본문에서 서로 다른 사업이 확인됩니다.':'원문에 주력 업무를 판단할 단서가 부족합니다.'} 업종을 고르면 먼저 살펴볼 네 가지 항목이 표시됩니다.</p>}
    </div>
  </div>;
}

export function IndustryCorrection(props:React.ComponentProps<typeof IndustryChoice>){
  const [opened,setOpened]=useState(false);
  return <details data-hide-on-export onToggle={e=>setOpened(e.currentTarget.open)}>
    <summary className="simple-report-summary"><span>업종을 바꿔 비교 후보와 질문 다시 보기</span></summary>
    {opened&&<IndustryChoice {...props} correction/>}
  </details>;
}
