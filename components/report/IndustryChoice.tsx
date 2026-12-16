'use client';
import React,{useState} from 'react';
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

/** A reader's selection changes only this checklist, never the captured report. */
export default function IndustryChoice({conflict=false,suggestions=[],multiple=false}:{conflict?:boolean;suggestions?:IndustryOption[];multiple?:boolean}){
  const [value,select]=useState('');
  const [query,search]=useState('');
  const service=services.find(s=>'service-'+s.id===value);
  const company=visitorProfiles.find(s=>s.id===value)||companyFields.find(c=>c.id===value);
  const category=categories.find(c=>c===value);
  const profile=category?positionProfile(category):null;
  const fields=company?.fields||service?.fields||profile?.criteria.map(c=>c.label);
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
        <p>선택한 기준은 이 화면에만 적용됩니다. 원문과 진단 점수는 그대로 유지됩니다.</p></>
        :!count?<p>검색어를 줄이거나 지우면 다른 업종을 찾을 수 있습니다.</p>
        :suggestions.length?null:<p>{multiple?'사업별 점검 기준을 선택해 비교하세요.':conflict?'제목과 본문에서 서로 다른 사업이 확인됩니다.':'원문에 주력 업무를 판단할 단서가 부족합니다.'} 업종을 고르면 먼저 살펴볼 네 가지 항목이 표시됩니다.</p>}
    </div>
  </div>;
}
