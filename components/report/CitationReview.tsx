'use client';
import React,{useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {competitorGaps,factConflicts,verifiedAnswers,type FactType} from '@/lib/citationReview';
import {comparisonTime} from '@/lib/geoComparison';
import {reviewDefaults,seoulDay} from '@/lib/reviewDefaults';
import ReviewCopy from './ReviewCopy';

type Gap=ReturnType<typeof competitorGaps>[number];
function GapAction({item}:{item:Gap}){
  const [confirmed,setConfirmed]=useState(false);
  const action=[item.owner+' 담당 · '+item.topic+' 보강',item.target,'고객 질문 · '+item.question,
    '대조한 원문 · '+item.url,'확인한 표현 · '+item.quote,
    '자사 수집 범위에서 해당 조건을 찾지 못했습니다. 실제 페이지를 확인하고 누락된 경우 자사 기준과 예외를 명시해 주세요.'];
  return <div className="ms-result">
    <strong>{item.question}</strong>
    <p><a href={item.url} target="_blank" rel="noopener noreferrer">{new URL(item.url).hostname} 원문 ↗</a> · {item.quote}</p>
    <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>같은 상품·서비스를 제공하는 경쟁사의 공식 페이지임을 확인했습니다.</label>
    {confirmed&&<>
      <strong>{action[0]}</strong>
      <p><a href={item.target} target="_blank" rel="noopener noreferrer">{item.target} ↗</a></p>
      <p>{action.at(-1)}</p><ReviewCopy label="수정 요청 복사" value={action.join('\n')}/>
    </>}
  </div>;
}
export function GapReview({report}:{report:MarketingReport}){
  const gaps=competitorGaps(report);
  if(!gaps.length)return verifiedAnswers(report).length?<details className="ms-review" data-hide-on-export>
    <summary>경쟁사 인용 대조 · 보강 후보 보류</summary>
    <p>질문과 관련된 누락 조건을 자사 원문과 외부 인용 원문 양쪽에서 대조할 근거가 부족합니다. 경쟁 우위나 열위로 판정하지 않습니다.</p>
  </details>:null;
  return <details className="ms-review" data-hide-on-export>
    <summary>자사 대신 외부 페이지가 인용된 질문 · 보강 후보 {gaps.length}건</summary>
    <p>자사명이 없는 질문 중 실제 인용 주소와 비교 후보의 수집 주소가 일치한 경우입니다. 경쟁사 여부를 확인하고 담당자에게 전달하세요.</p>
    {gaps.map(item=><GapAction item={item} key={JSON.stringify(item)}/>)}
    <p className="ms-sub">수집한 범위만 비교합니다. 특정 문구가 인용의 원인인지는 알 수 없습니다.</p>
  </details>;
}

const days=Array.from('월화수목금토일',v=>v+'요일');
export function FactReview({report}:{report:MarketingReport}){
  const defaults=reviewDefaults(report);
  const [branch,setBranch]=useState(defaults.branch),[since,setSince]=useState('');
  const [single,one]=useState(false);
  const first=(Object.keys(defaults.values) as FactType[]).find(k=>defaults.values[k])||'휴무일';
  const [type,setType]=useState<FactType>(first),[value,setValue]=useState(defaults.values[first]);
  const rows=verifiedAnswers(report).filter(r=>r.brandMentioned);
  const brand=defaults.brand;
  if(!brand||!rows.length)return null;
  const measured=rows.map(r=>Date.parse(r.measuredAt||'')).filter(Number.isFinite).map(seoulDay).sort().at(-1);
  const ready=!!((single||branch.trim())&&since&&(type==='납기'?/^[1-9]\d{0,2}$/.test(value):value.trim().length>=2));
  const conflicts=ready?factConflicts(rows,{brand,type,value,branch:single?'':branch,singleSite:single,since}):[];
  return <details className="ms-review" data-hide-on-export>
    <summary>운영 정보와 다른 AI 답변 찾기 · {rows.length}건 대조</summary>
    <p>{brand} 운영자가 확인한 최신 기준을 입력하세요. 입력값은 이 화면에서만 사용합니다.</p>
    {defaults.values[type]&&<p className="ms-sub">홈페이지에서 찾은 후보 · {defaults.values[type]}{type==='납기'?'영업일':''} · 적용 시점과 예외를 확인하세요.</p>}
    {!defaults.franchise&&!defaults.branch&&<label><input type="checkbox" checked={single} onChange={e=>one(e.target.checked)}/>지점 구분이 없는 단일 사업장입니다.</label>}
    <div className="ms-fields">
      {!single&&<label>지점명<input autoComplete="off" value={branch} maxLength={40} placeholder="예) 부산점" onChange={e=>setBranch(e.target.value)}/></label>}
      <label>적용 시작일<input type="date" value={since} onChange={e=>setSince(e.target.value)}/></label>
      <label>대조할 항목<select value={type} onChange={e=>{setType(e.target.value as FactType);setValue(defaults.values[e.target.value as FactType]);}}>
        <option>휴무일</option><option>납기</option><option>서비스 지역</option>
      </select></label>
      <label>{type==='휴무일'?'매주 쉬는 날':type==='납기'?'확정 납기 (영업일)':'서비스 가능 지역'}
        {type==='휴무일'?<select value={value} onChange={e=>setValue(e.target.value)}><option value="">요일 선택</option>{days.map(d=><option key={d}>{d}</option>)}</select>:
          <input autoComplete="off" maxLength={type==='납기'?3:30} placeholder={type==='납기'?'예) 3':'예) 해운대구'} value={value} onChange={e=>setValue(e.target.value)}/>}
      </label>
    </div>
    {measured&&measured!==since&&<button type="button" onClick={()=>setSince(measured)}>최근 실측일({measured})부터 대조</button>}
    <div aria-live="polite">{ready?conflicts.length?conflicts.map((c,i)=><div className="ms-result" key={i}>
      <strong>상충 가능성 · {type} {value}{type==='납기'?'영업일':''}</strong>
      <blockquote>“{c.sentence}”</blockquote><p>{c.question} · {comparisonTime(c.date)}</p>
    </div>):<p>조건에 맞는 상충 문장을 찾지 못했습니다. 정확성 판정은 보류합니다.</p>:<p>사업장과 적용 시작일, 기준값을 확인하세요.</p>}</div>
    <p className="ms-sub">적용일 이후 답변에서 업체와 선택한 사업장에 해당하는 일부 표현을 찾습니다. 해당 지점과 날짜를 다시 확인하세요. 연결된 출처가 오류의 원인인지는 확인할 수 없습니다.</p>
  </details>;
}
