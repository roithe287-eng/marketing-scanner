'use client';
import DraftText from './report/DraftText';
import {Guidebook} from './report/SiteGuidebook';
import {RoleBox} from './report/ReportRole';
import React,{useId,useState} from 'react';
import ReportDistribution,{type DistributionGroup} from './report/ReportDistribution';
import type {ChecklistItem,MarketingReport} from '@/lib/reportSchema';
import ReadingDisclosure from './ReadingDisclosure';
import {reportPhraseKey,reportReadingPoints} from '@/lib/conciseReport';
import EvidenceFlow from './report/EvidenceFlow';
import ReportJumpLink,{useReportLocator} from './report/ReportJumpLink';
const states={pass:{label:'관측 충족',symbol:'✓'},warning:{label:'보완 검토',symbol:'!'},fail:{label:'미충족',symbol:'−'},review:{label:'미확인·검토',symbol:'?'},not_applicable:{label:'해당 없음',symbol:'·'}} as const;
const categories:Record<string,string>={seo:'SEO',content:'콘텐츠',trust:'신뢰',conversion:'전환'};
export default function DiagnosisChecklist({checklist,issues=[]}:{checklist:ChecklistItem[];issues?:MarketingReport['criticalIssues']}) {
  const [filter,setFilter]=useState<string|null>(null);
  const [category,setCategory]=useState('');
  const listId=useId();
  // A task link must reveal its source even when a previous filter has excluded it.
  useReportLocator('report-checklist',id=>{
    const row=/^report-check-row-(\d+)$/.exec(id);
    if(!row||!checklist?.[Number(row[1])-1])return false;
    setCategory('');setFilter(null);return true;
  });
  if(!checklist?.length)return null;
  const available=Array.from(new Set(checklist.map(item=>item.category).filter(Boolean)));
  const scoped=category?checklist.filter(item=>item.category===category):checklist;
  const tones={pass:'good',warning:'attention',fail:'action',review:'review',not_applicable:'neutral'} as const;
  const groups:DistributionGroup[]=(Object.keys(states) as (keyof typeof states)[]).map(id=>({
    id,label:states[id].label,tone:tones[id],count:scoped.filter(item=>item.status===id).length,
  }));
  const selected=groups.some(group=>group.id===filter&&group.count>0)?filter:null;
  const priority={fail:0,warning:1,review:2,pass:3,not_applicable:4};
  const visible=scoped.filter(item=>!selected||item.status===selected).sort((a,b)=>priority[a.status]-priority[b.status]);
  return <section id="report-checklist" className="report-checklist" aria-label="기본 진단 체크리스트 상세"><div className="report-card-heading"><h3>기본 진단 체크리스트</h3><p className="report-note">기준 미충족과 보완 검토 항목을 먼저 보여 줍니다. 분야나 상태를 고르면 원문과 수정 방법을 볼 수 있습니다.</p></div>
    {available.length>1&&<label className="checklist-category">점검 분야 <select value={category} aria-controls={listId} onChange={e=>{setCategory(e.target.value);setFilter(null);}}><option value="">전체 분야 ({checklist.length})</option>{available.map(c=><option key={c} value={c}>{categories[c]||c} ({checklist.filter(item=>item.category===c).length})</option>)}</select></label>}
    <ReportDistribution title="기본 점검 상태" groups={groups} selection={selected} onSelect={setFilter} controls={listId}/>
    <div className="report-checklist-rows" id={listId}>{visible.map((item,i)=>{
      const current=reportPhraseKey(item.currentValue),diagnosis=reportPhraseKey(item.diagnosis);
      const explanation=reportReadingPoints(item.diagnosis||'저장된 설명이 없습니다.');
      const instructions=reportReadingPoints(item.guide||'저장된 가이드가 없습니다.');
      const facts:React.ComponentProps<typeof EvidenceFlow>['items']=[];
      if(!current||current!==diagnosis)facts.push({label:'판정 이유',role:'review',content:<ReadingPoints points={explanation}/>});
      const guide=reportPhraseKey(item.guide);
      const related=guide?issues.flatMap((issue,index)=>reportPhraseKey(issue.recommendation)===guide?[{issue,index}]:[]):[];
      const match=related.length===1?related[0]:undefined;
      if(!guide||(guide!==current&&guide!==diagnosis)){
        facts.push({label:match?'연결된 문제를 고치는 방법':'다음에 할 일',role:'proposal',content:match
          ?<ReportJumpLink id={`report-issue-${match.index}`}>{match.issue.title} · 수정 제안 보기</ReportJumpLink>
          :<ReadingPoints points={instructions}/>});
      }
      // Let a long list or a captured paragraph use the full reading width on desktop.
      const extended=(item.currentValue?.length||0)>112 ||
        facts.some(fact=>{
          const points=fact.role==='review'?explanation:match?[match.issue.title]:instructions;
          return points.length>=4 || points.join(' ').length>128;
        });
      return <article id={'report-check-row-'+(checklist.indexOf(item)+1)} key={item.id||i} data-state={item.status} data-extended={extended||undefined}>
        <header><span className="report-check-symbol" aria-hidden="true">{states[item.status].symbol}</span><h4>{item.label}</h4><span className="report-pill">{states[item.status].label}</span>{item.category&&<span className="report-check-category">{categories[item.category]||item.category}</span>}</header>
        {item.currentValue&&<RoleBox role="current" className="report-check-current" label="수집한 값"><p className="checklist-captured-value">{item.currentValue}</p></RoleBox>}
        {facts.length>0&&<EvidenceFlow label={`${item.label}의 판단 이유와 다음 행동`} items={facts}/>}
        {!['pass','not_applicable'].includes(item.status)&&<ReadingDisclosure title={`${item.label} 수정 위치와 적용 방법`}><Guidebook title={item.label} current={item.currentValue} evidence={item.diagnosis} proposal={item.guide} hideRepeatedProposal/></ReadingDisclosure>}
      </article>;
    })}</div>
  </section>;
}

function ReadingPoints({points}:{points:string[]}) {
  if(points.length<=1)return <p><DraftText text={points[0]||''}/></p>;
  return <ul className="report-reading-points">{points.map((text,i)=><li key={i}><DraftText text={text}/></li>)}</ul>;
}
