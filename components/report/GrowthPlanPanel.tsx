'use client';
import ReadingDisclosure from '../ReadingDisclosure';
import ReportJumpLink from './ReportJumpLink';
import ReportItemPanels from './ReportItemPanels';
import {CompactText} from './ReportVisualSummary';
import {growthGuideTopic} from '@/lib/siteGuidebook';
import {Guidebook} from './SiteGuidebook';
import {RoleBox} from './ReportRole';
import React,{useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildGrowthPlan,growthBrief,GROWTH_STATUS,type GrowthArea} from '@/lib/growthPlan';
import {GROWTH_CONCEPTS,GROWTH_SOURCES,GROWTH_TITLE,GROWTH_UPDATES} from '@/lib/growthKnowledge';
import {reportGoal} from '@/lib/reportGoal';

export default function GrowthPlanPanel({report}:{report:MarketingReport}) {
  const plan=useMemo(()=>buildGrowthPlan(report),[report]);
  const goal=reportGoal(report.sitePurpose);
  const [filter,setFilter]=useState<'all'|GrowthArea>('all');
  const [copyState,setCopyState]=useState(''),[fallback,setFallback]=useState('');
  const filtered=plan.tasks.filter(t=>filter==='all'||t.areas.includes(filter));
  async function copy(id:string) {
    const task=plan.tasks.find(t=>t.id===id);if(!task)return;
    const text=growthBrief(report,task);setFallback('');
    try{await navigator.clipboard.writeText(text);setCopyState(id);}catch{setCopyState('');setFallback(text);}
  }
  return <section className="report-card report-growth" aria-label="SEO GEO AEO 실행 가이드" id="report-growth-plan">
    <div className="report-card-heading"><h3>{GROWTH_TITLE}</h3><p className="report-note">검색 유입·AI 인용·고객 질문 중 목표를 선택하세요. 목표별로 바꿀 위치와 확인할 지표가 열립니다.</p></div>
    <div className="growth-plan-heading"><div><h4>{plan.site} 실행 가이드</h4><p>{plan.tasks.length}개 작업 · {plan.tasks.filter(t=>t.status==='action').length}개 우선 보완 검토 · 공식 문서 확인 {plan.reviewedAt}</p></div>{plan.url&&<ReportJumpLink id="report-site-guide">원문·링크 모음</ReportJumpLink>}</div>
    {!plan.hasTechnicalEvidence&&<p className="growth-evidence-note">이 보고서에는 새 기술 관측값이 없습니다. 해당 항목은 ‘담당자 확인’으로 표시합니다. 저장된 제목이나 본문이 있으면 그 내용으로 작업을 제안합니다.</p>}
    <div className="report-filter-row" role="group" aria-label="실행 가이드 관점 필터">{(['all','SEO','GEO','AEO'] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==='all'?'전체 작업':f==='SEO'?'검색 유입 (SEO)':f==='GEO'?'AI 인용 (GEO)':'질문 답변 (AEO)'} <small>{f==='all'?plan.tasks.length:plan.tasks.filter(t=>t.areas.includes(f)).length}</small></button>)}<span role="status">{filtered.length}개 작업</span></div>
    <div className="growth-actions"><ReportItemPanels id="growth-tasks" label="실행 가이드 선택" items={filtered.map((task,i)=>({id:task.id,label:task.title,children:<details open className="growth-action" key={task.id}>
      <summary><span className="growth-action-index">{String(i+1).padStart(2,'0')}</span><span><span className="growth-action-meta">{task.channel} · {task.areas.join(' / ')}</span><strong>{task.title}</strong><small>담당 · {task.owner}</small></span><span className={`report-pill ${task.status==='action'?'warning':''}`}>{GROWTH_STATUS[task.status]}</span></summary>
      <div className="growth-action-body">
        <div className="report-role-pair">
          <RoleBox role="proposal" label="적용 목표 / 작성 틀" kicker="TO-BE · 제안"><CompactText text={task.toBe}/></RoleBox>
          <RoleBox role="location" label="어디를 수정하나요?"><CompactText text={task.location}/></RoleBox>
        </div>
        <div className="report-role-pair">
          <RoleBox role="verify" label="변화를 확인할 지표"><p>{task.kpi}</p></RoleBox>
          <RoleBox role="verify" label="완료 확인"><CompactText text={task.verify}/></RoleBox>
        </div>
        <ReadingDisclosure title="확인 근거·실행 순서·공식 문서" className="report-supporting-detail">
          <RoleBox role="current" label="이 URL에서 확인한 근거" kicker="AS-IS"><CompactText text={task.evidence} verbatim/></RoleBox>
          <h5>실행 순서 · {task.steps.length}단계</h5>
          <ol className="growth-steps">{task.steps.map((step,n)=><li key={step}><span>{n+1}</span><p>{step}</p></li>)}</ol>
          <RoleBox role="proposal" label="사이트에서 기대하는 변화"><CompactText text={task.change}/></RoleBox>
          <Guidebook compact title={task.title} evidence={task.evidence} instructions={task.steps} topic={growthGuideTopic(task.id)} proposal={task.toBe}/>
          <div className="naver-sources">{task.sources.map(id=><a href={GROWTH_SOURCES[id].url} key={id} target="_blank" rel="noopener noreferrer">{GROWTH_SOURCES[id].title} ↗</a>)}</div>
        </ReadingDisclosure>
        <div className="growth-action-footer"><button type="button" className="report-secondary-button" onClick={()=>copy(task.id)}>{copyState===task.id?'작업 지시서 복사됨':'담당자용 작업 지시서 복사'}</button></div>
      </div>
    </details>}))}/></div>
    <span className="sr-only" role="status">{copyState?'작업 지시서를 복사했습니다.':fallback?'자동 복사를 사용할 수 없습니다. 아래 내용을 선택해 복사하세요.':''}</span>
    {fallback&&<label className="growth-copy-fallback">직접 선택해서 복사하세요<textarea readOnly value={fallback} rows={10}/></label>}
    <ReadingDisclosure title={goal?`검색 유입부터 ${goal.label}까지의 지표 보기`:'검색에서 클릭한 뒤 문의·구매하기까지 지표 보기'}><div className="growth-concepts">{GROWTH_CONCEPTS.map(c=><article key={c.id} data-area={c.id}><span>{c.id}</span><h4>{c.title}</h4><p>{c.text}</p><small>확인할 지표</small><strong>{c.metric}</strong></article>)}</div>
    <ol className="growth-path" aria-label="사이트 개선과 측정의 연결"><li><span aria-hidden="true">01</span><strong>읽을 수 있는 페이지</strong><p>접근·색인 확인</p></li><li><span aria-hidden="true">02</span><strong>선택할 이유가 있는 제목</strong><p>노출·클릭률 확인</p></li><li><span aria-hidden="true">03</span><strong>근거가 있는 답변</strong><p>AI 노출·인용 관측</p></li><li><span aria-hidden="true">04</span><strong>완료할 수 있는 행동</strong><p>{goal?.label||'문의·구매 확인'}</p></li></ol></ReadingDisclosure>
    <details className="growth-official-updates"><summary className="simple-report-summary"><span>공식 가이드와 대조해 수정한 내용</span></summary><div>{GROWTH_UPDATES.map(u=><article key={u.title}><h4>{u.title}</h4><p>{u.text}</p><a href={GROWTH_SOURCES[u.source].url} target="_blank" rel="noopener noreferrer">공식 근거 ↗</a></article>)}</div></details>
  </section>;
}
