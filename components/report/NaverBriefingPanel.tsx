'use client';
import React,{useId,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {briefingLink,briefingQuestions,briefingTarget,briefingNotice,briefingScope,briefCounts,changeTrial,
  decisionLabels,displayLabels,newTrial,trialSummary,type BriefingTrial} from '@/lib/naverBriefingReview';
import ReportChoice from './ReportChoice';
import ReportJumpLink from './ReportJumpLink';
import ReviewCopy from './ReviewCopy';
import './NaverBriefingPanel.css';

function TrialTable({question,site,rows,onChange}:{question:string;site:string;rows:BriefingTrial[];onChange:(rows:BriefingTrial[])=>void}){
  const counts=briefCounts(rows);
  const recorded=rows.some(r=>r.display!=='pending');
  function select(row:BriefingTrial,i:number,field:'display'|'brand'|'source',title:string){
    const choices=field==='display'?displayLabels:decisionLabels;
    return <label>{title}
      <select aria-label={(i+1)+'회 '+title} autoComplete="off" disabled={field!=='display'&&row.display!=='shown'}
        value={row[field]} onChange={event=>{
          const value=event.target.value,now=new Date();
          onChange(rows.map((item,index)=>index===i?changeTrial(item,field,value,now):item));
        }}>
        {Object.entries(choices).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
    </label>;
  }
  const record=trialSummary(question,site,rows);
  return <div className="ms-review nb-trials" data-hide-on-export>
    <h4>직접 확인 기록 <span>최대 3회</span></h4>
    <p>답변에 브랜드명이 나오는지, 출처에 <b>{site||'자사 홈페이지'}</b> 링크가 있는지 따로 확인하세요.</p>
    {rows.map((row,i)=>{
      if(i&&rows[i-1].display==='pending'&&rows.slice(i).every(r=>r.display==='pending'))return null;
      return <fieldset className="nb-trial" key={i} data-display={row.display}>
        <legend>{i+1}회 {row.at&&<span>{row.at} 입력 · 한국시간</span>}</legend>
        <div className="ms-fields">
          {select(row,i,'display','검색 화면')}
          {select(row,i,'brand','브랜드 언급')}
          {select(row,i,'source','자사 출처')}
        </div>
      </fieldset>;
    })}
    <div role="status" aria-live="polite">
      {recorded&&<><ul className="ms-facts"><li>브랜드 언급 {counts.brand}</li><li>자사 출처 {counts.source}</li></ul>
        <p className="ms-sub">브리핑 표시 {counts.shown}회 · 미표시 {counts.absent}회 · 확인 불가 {counts.failed}회<br/>{counts.shown?'브리핑이 표시된 회차 중 각 항목을 확인한 경우만 집계합니다.':'계산 불가 · 브리핑이 표시된 회차가 없습니다.'}</p></>}
    </div>
    {recorded&&<ReviewCopy key={record} value={record} label="확인 기록 복사"/>}
    <p className="ms-sub">{briefingScope}</p>
  </div>;
}

export default function NaverBriefingPanel({report,canReview}:{report:MarketingReport;canReview:boolean}){
  const questions=briefingQuestions(report);
  const site=briefingTarget(report);
  const [selection,choose]=useState(questions.length?'0':'custom');
  const [custom,setCustom]=useState('');
  const [records,save]=useState<Record<string,BriefingTrial[]>>({});
  const id=useId();
  const item=questions[Number(selection)];
  const query=item?.question??custom.trim();
  const href=briefingLink(query);
  const recordKey=item?'question:'+item.question:'custom';
  const choices=questions.map((q,i)=>({value:String(i),label:q.question}));
  if(canReview)choices.push({value:'custom',label:'검색어 직접 입력'});
  return <section className="report-card nb-review" aria-label="네이버 AI 브리핑 확인">
    <p className="nb-lead">{briefingNotice}</p>
    {choices.length>1?<div className="nb-picker"><label htmlFor={id}>확인할 질문</label>
      <ReportChoice id={id} value={selection} onSelect={choose} choices={choices}/></div>
      :item?<h4>{item.question}</h4>:null}
    {item?.anchor?<div className="nb-evidence">
      <strong>{item.excerpt?'홈페이지 근거':'홈페이지에서 보완할 내용'}</strong>
      {item.excerpt&&<p>{item.excerpt}</p>}
      {item.missing?<p className="nb-gap">추가 확인 · {item.missing}</p>:!item.excerpt&&<p>질문에 답할 수 있는 조건과 예외를 본문에 함께 적어 주세요.</p>}
      <ReportJumpLink id={item.anchor}>답변 초안과 원문 위치 보기</ReportJumpLink>
    </div>:item?<p>진단에서 가져온 검색어입니다. 네이버의 답변이나 추천 검색어가 아닙니다.</p>
      :!canReview?<p>대표 상품이나 서비스에 관한 질문을 검색한 뒤 브랜드명과 홈페이지 출처를 각각 확인하세요.</p>:null}
    {canReview&&<div data-hide-on-export>
      {!item&&<label className="nb-custom">검색어 직접 입력
        <input type="text" autoComplete="off" value={custom} maxLength={160} placeholder="상품명이나 고객 질문" onChange={e=>{setCustom(e.target.value);save(prev=>({...prev,custom:[]}));}}/>
        <span>개인정보나 영업 비밀은 입력하지 마세요. 검색어를 바꾸면 이 질문의 기록이 초기화됩니다.</span>
      </label>}
      <div className="nb-action">
        {href?<a href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">네이버에서 직접 확인 <span aria-hidden="true">↗</span></a>
          :<span>주소와 연락처를 제외하고 검색어를 두 글자 이상 입력하세요.</span>}
        {href&&<span>새 창에서 열립니다. 검색어에 따라 브리핑이 표시되지 않을 수 있습니다.</span>}
      </div>
      {href&&<TrialTable key={recordKey} site={site} question={query}
        rows={records[recordKey]?.length?records[recordKey]:[newTrial(),newTrial(),newTrial()]}
        onChange={rows=>save(prev=>({...prev,[recordKey]:rows}))}/>}
    </div>}
  </section>;
}
