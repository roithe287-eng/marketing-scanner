'use client';
import DraftText from './DraftText';
import {CopyWork} from './CopyWork';
export {CopyWork} from './CopyWork';
import ReadingDisclosure,{ReadingToggle} from '../ReadingDisclosure';
import {CompactText,VisualSteps,SourceSketch} from './ReportVisualSummary';
import WorkLink from './ReportJumpLink';
import ReportItemPanels from './ReportItemPanels';
import {Guidebook} from './SiteGuidebook';
import {buildSiteGuide,guideInstruction} from '@/lib/siteGuidebook';
import {RoleBox,RoleLabel} from './ReportRole';
import ReportEmphasis from './ReportEmphasis';
import EvidenceFlow from './EvidenceFlow';
import React,{useId,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {plainGuide} from '@/lib/reportPlainLanguage';
import {buildPageEdits,changedText,executionBrief,priorityAiBrief,groupExecutionTasks,workOwners,workZones,visibleWorkZones,type ExecutionPlan} from '@/lib/reportExecution';
import {needsVerification} from '@/lib/reportNextAction';
import {reportPhraseKey,reportReadingPoints} from '@/lib/conciseReport';

function taskSummary(id:string,title:string){
 if(id==='official-html-links')return '메뉴가 어떤 주소로 연결되는지 확인하세요';
 if(id==='official-image-source')return '이미지가 열리는지, 설명이 필요한지 확인하세요';
 if(id==='purpose-goal')return '안내 문구에서 실제 다음 단계까지 따라가 보세요';
 if(id==='purpose-scope')return '첫 화면의 안내와 연결된 상세 페이지를 대조하세요';
 if(id.startsWith('purpose-')&&/거래|가격|비용/.test(title))return '금액과 적용 조건을 안내할 항목인지 확인하세요';
 if(id.startsWith('purpose-')&&/이용 대상|고객|대상/.test(title))return '대상과 제외 조건을 구분해 안내하세요';
 return '';
}
function taskIssueAnchor(task:ExecutionPlan['tasks'][number]) {
  const match=/^critical-(\d+)$/.exec(task.id);
  return match?`report-issue-${match[1]}`:undefined;
}

function Heading({eyebrow,title,note}:{eyebrow:string;title:React.ReactNode;note:string}) {return <div className="report-card-heading"><p className="report-eyebrow">{eyebrow}</p><h3>{title}</h3><CompactText className="report-note" text={note}/></div>;}
/** Keep long captured values available without making all neighbouring work taller. */
function TaskEvidence({value,title}:{value:string;title:string}){
 const [expanded,setExpanded]=useState(false);
 const id=useId();
 if(!value)return <p>저장된 근거가 없습니다. 실제 화면에서 확인하세요.</p>;
 const chars=Array.from(value);
 const long=chars.length>86;
 const visible=long&&!expanded?chars.slice(0,78).join('').trimEnd()+'…':value;
 const terms=visible.match(/(?:[0-9,]+(?:[.][0-9]+)?(?:개|건|장|%|회)|미확인|미감지|누락)/g)||[];
 return <><p id={id}><ReportEmphasis text={visible} terms={terms}/></p>
   {long&&<button type="button" className="task-evidence-toggle" aria-controls={id} aria-expanded={expanded}
     aria-label={title+(expanded?' 근거 접기':' 근거 전문 보기')} onClick={()=>setExpanded(!expanded)}>{expanded?'근거 접기':'근거 전문 보기'}</button>}
 </>;
}
export function TodayWork({plan,reportUrl,onRequest}:{plan:ExecutionPlan;reportUrl?:string;onRequest?:(id:string)=>void}) {
 const brief=reportUrl&&plan.first.length?priorityAiBrief(reportUrl,plan.first):undefined;
 return <section className="report-card report-workflow work-today" id="report-today" aria-label="오늘 먼저 할 일">
  {plan.first.length?<ol className="work-today-grid">{plan.first.map((t,i)=>{
   const g=plainGuide(t.title,t.guideScope==='account'?'account':undefined),verify=needsVerification(t);
   const first=reportReadingPoints(t.instructions?.[0]||t.action)[0];
   const preview=first&&first.length<=105&&reportPhraseKey(first)!==reportPhraseKey(t.evidence)?first:verify?'실제 화면이나 운영 설정에서 이 항목을 먼저 확인하세요.':g.action;
   const anchor=t.evidenceAnchor||taskIssueAnchor(t)||t.anchor;
   const evidence=t.evidence.trim();
   const linkLabel=t.criteriaOnly||!evidence?'확인 기준 보기':'근거 보기';
   const hint=taskSummary(t.id,t.title)||g.title;
   const action=t.title==='이미지 ALT'?'정보를 전달하는 이미지에는 설명을 쓰고, 장식용 이미지는 빈 alt 속성으로 구분하세요.':preview;
   return <li key={t.id}>
    <div className="work-card-top"><span className="work-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><span>담당 · {t.ownerLabel}</span></div>
    <SourceSketch type={g.patterns[0].kind}/>
    <header className="work-task-heading"><h4>{t.title}</h4>
     {hint!==t.title&&<p className="report-note">{hint}</p>}
    </header>
    <div className="priority-proof">
     <div><strong>{t.source}</strong><WorkLink id={anchor} ariaLabel={t.title+' '+linkLabel}>{linkLabel}</WorkLink></div>
     <TaskEvidence value={evidence} title={t.title}/>
    </div>
    <RoleBox role={verify?'review':'proposal'} label={verify?'확인 후 적용':'수정 제안'}><p><DraftText text={action}/></p></RoleBox>
    <ReadingDisclosure title="작업 상세 · 위치와 완료 기준" className="task-reading"><RoleBox role="location" label="확인할 곳"><p>{t.location}</p></RoleBox><p className="report-action-line"><strong>완료 기준</strong><span>{t.completion}</span></p>{t.related.map(link=><WorkLink key={link.anchor} id={link.anchor}>{t.related.length===1?'실행 계획에서 작업 열기':link.title}</WorkLink>)}</ReadingDisclosure>
    {onRequest&&<button type="button" data-hide-on-export className="msb-task" aria-label={t.title+' 요청서 만들기'} onClick={()=>onRequest(t.anchor)}>이 작업 전달하기 <span aria-hidden="true">↗</span></button>}
   </li>;
  })}</ol>:<p className="work-empty">이 보고서에는 보완이 필요한 작업이 저장돼 있지 않습니다.</p>}
  {brief&&<div className="work-ai-brief" data-hide-on-export>
    <div className="work-ai-intro"><strong>우선 작업을 AI에 전달하기</strong>
      <p>위 {plan.first.length}개 작업의 진단 근거와 수정 위치, 완료 기준을 요청문으로 복사합니다.</p></div>
    <CopyWork text={brief} label="AI 요청문 복사"/>
    <details><summary className="simple-report-summary"><span>우선 작업 {plan.first.length}개 요청문 미리 보기</span></summary><pre>{brief}</pre></details>
  </div>}
 </section>;
}
export function PageEditPreview({report}:{report:MarketingReport}) {
 const [selected,setSelected]=useState('hero'),items=buildPageEdits(report),item=items.find(t=>t.id===selected)!;
 const id=useId();
 const unchanged=!!item.before&&item.before===item.after;
 return <section className="report-card report-workflow" id="report-page-edits" aria-label="내 페이지 개선 전후">
  <Heading eyebrow="문구 수정" title={<>원문과 <span className="report-type-highlight">수정 제안</span> 비교</>} note="원문을 확보한 항목은 추가하거나 바꾼 표현에 밑줄을 표시합니다. 변경은 실제 사이트 관리자에서 적용하세요."/>
  <div className="work-tabs" role="group" aria-label="개선 전후 항목 선택">{items.map(t=><button type="button" key={t.id} id={`report-edit-${t.id}`} data-report-tab="true" aria-pressed={selected===t.id} aria-controls={id} onClick={()=>setSelected(t.id)}>{t.label}</button>)}</div>
  <div id={id} className="work-edit-content" aria-live="polite"><p className="work-location"><b>수정 위치</b> {item.location}</p><div className="work-before-after"><RoleBox role="current" label={item.before?"변경 전":"변경 전 · 원문 미확인"} kicker="AS-IS"><h4>{item.label}</h4><p>{item.before||item.missing}</p><small>{item.source}</small></RoleBox><RoleBox role="proposal" label="변경 후 · 제안" kicker="TO-BE · 제안"><h4>{unchanged?'현재 문구 유지':item.after.includes('[')?'실제 정보를 넣어 완성할 문장':'수정 제안'}</h4>{!unchanged&&<p>{item.after?(item.before?changedText(item.before,item.after).map((part,i)=>part.changed?<mark key={i}><DraftText text={part.text}/></mark>:<DraftText key={i} text={part.text}/>):<DraftText text={item.after}/>):'저장된 제안이 없습니다.'}</p>}<small>{item.before?(unchanged?'이 항목은 문구를 바꿀 필요가 없습니다.':item.after?'새로 넣거나 고친 표현에는 밑줄이 있습니다.':''): `확인 범위: ${item.source}. 비교할 원문이 확보되지 않아 전후 차이를 표시하지 않았습니다. ‘변경 후’는 새로 작성할 문구입니다. ${item.id==='hero'?'스크립트·이미지로 표시한 제목은 수집에서 빠질 수 있습니다. 화면 제목과 HTML의 H1을 함께 확인하세요.':item.id==='cta'?'현재 페이지에서 보이는 버튼 문구를 수정 제안과 비교하세요.':'관리자 화면의 SEO 설정을 열고, 현재 입력값과 수정 제안을 비교하세요.'}`}</small></RoleBox></div><p className="report-action-line"><strong>완료 기준</strong><span>{item.check}</span></p><ReadingDisclosure key={item.id} title={`${item.label} 수정 방법과 화면 예시`} className="report-supporting-detail"><Guidebook title={item.label} current={item.before} topic={item.id==='hero'?'heading':item.id==='title'?'title':item.id==='description'?'description':'cta'} proposal={item.after} hideRepeatedProposal/></ReadingDisclosure><CopyWork key={'copy-'+item.id} label={`${item.label} 수정안 복사`} text={()=>`대상 URL: ${report.url}\n위치: ${item.location}\n원문 출처: ${item.source}\n현재: ${item.before||item.missing}\n제안·작성 틀: ${item.after}\n완료 확인: ${item.check}\n\n${guideInstruction(buildSiteGuide(report,{title:item.label,current:item.before,proposal:item.after,topic:item.id==='hero'?'heading':item.id==='title'?'title':item.id==='description'?'description':'cta'}))}`}/></div>
 </section>;
}
export function PageWorkMap({plan}:{plan:ExecutionPlan}) {
 const [chosen,setChosen]=useState<string>(),id=useId();
 const selected=chosen||plan.first[0]?.zone||'hero',zone=workZones.find(z=>z.id===selected)!;
 const tasks=plan.tasks.filter(t=>t.zone===selected);
 return <section className="report-card report-workflow" id="report-work-map" aria-label="페이지 수정 위치 안내">
  <Heading eyebrow="WHERE TO EDIT" title={<>어디를 바꿀지, <span className="report-type-highlight">위치로</span> 살펴보세요</>} note="보완 항목을 수정 위치별로 연결한 추천 구조도입니다."/>
  <div className="work-map-layout"><div className="work-wireframe" role="group" aria-label="수정 위치 선택"><div className="work-window" aria-hidden="true"><i/><i/><i/></div>{visibleWorkZones(plan).map((z,i)=><button type="button" key={z.id} data-zone={z.id} aria-pressed={selected===z.id} aria-controls={id} onClick={()=>setChosen(z.id)}><span className="work-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><strong>{z.label}<small>{z.hint}</small></strong><b>{plan.tasks.filter(t=>t.zone===z.id).length}<small>개</small></b></button>)}</div>
   <div className="work-map-detail" id={id}><span className="work-kicker">선택한 위치</span><h4>{zone.label}</h4><p>{zone.hint}</p><p className="work-map-count" role="status">{zone.label}에 해당하는 작업 {tasks.length}개</p>{tasks.length?<ul>{tasks.map(t=><li key={t.id}><WorkLink id={t.anchor}>{t.title}</WorkLink><p>담당 {t.ownerLabel} · 근거 {t.source}</p></li>)}</ul>:<p className="work-empty">선택한 위치에서 먼저 보완할 작업을 찾지 못했습니다.</p>}<RoleBox role="verify" className="work-check" label="완료 확인"><p>{zone.check}</p></RoleBox></div>
  </div>
 </section>;
}
export function ExecutionBoard({report,plan,linkIssueDetails=false}:{report:MarketingReport;plan:ExecutionPlan;linkIssueDetails?:boolean}) {
 return <section className="report-card report-workflow work-board" id="report-execution-board" aria-label="담당별 실행 보드">
  <Heading eyebrow="MAKE YOUR NEXT MOVE" title={<>이제, 할 일을 나누고 <span className="report-type-highlight">실행하세요</span></>} note="담당별로 모은 실행 과제입니다. 실제 수정 권한과 업무 범위에 맞춰 배정하세요."/>
  <div className="work-owner-groups">
   <ReportItemPanels id="execution-tasks" label="담당자·작업 선택" items={workOwners.flatMap(owner=>{
    const tasks=plan.tasks.filter(task=>task.owner===owner.id);
    return groupExecutionTasks(tasks).map(({primary:task,related,members})=>{
     const issueAnchor=linkIssueDetails?taskIssueAnchor(task):undefined;
     const facts:React.ComponentProps<typeof EvidenceFlow>['items']=[
      {label:'수정 위치',role:'location',content:task.location},
      {label:'완료 확인',role:'verify',content:task.completion},
     ];
     if(issueAnchor){
      facts.push({label:'적용 후 볼 지표',role:'review',content:task.kpi});
     }else{
      facts.unshift({label:'확인 근거',role:'current',content:task.evidence});
      facts.splice(2,0,{label:'할 일',role:'proposal',content:task.action});
     }
     return {id:task.id,label:`${owner.label} · ${task.title}`,children:
      <section className="work-owner-group" data-owner={owner.id}>
       <header className="work-owner-summary">
        <strong>{owner.label}</strong><p>{owner.note}</p>
        <CopyWork text={()=>executionBrief(report,tasks,owner.label)} label={`${owner.label} ${tasks.length}개 작업 복사`}/>
       </header>
       <div className="work-owner-body"><div className="work-task-list"><details open id={task.anchor}>
        <summary>
         <span className="work-status">{needsVerification(task)?'먼저 확인':task.status==='fail'?'우선 수정':'수정 진행'}{related.length?` · 관련 진단 ${members.length}개 통합`:''}</span>
         <strong>{task.title}</strong><span aria-hidden="true">＋</span>
        </summary>
        <div className="work-detail">
         <EvidenceFlow label="무엇을 근거로 고치고 어떻게 완료를 확인할까?" items={facts}/>
         {task.ownerHint&&<p className="report-note">추천 담당 · {task.ownerLabel}</p>}
         {linkIssueDetails&&task.evidenceAnchor&&<p className="report-related-link"><WorkLink id={task.evidenceAnchor}>{task.criteriaOnly?'이 작업의 확인 기준 보기':'이 작업이 필요한 이유 보기'}</WorkLink></p>}
         {issueAnchor&&<p className="report-related-link"><WorkLink id={issueAnchor}>페이지에서 확인한 문제와 수정안 보기</WorkLink></p>}
         <ReadingDisclosure title="작업 순서와 적용 예시" className="report-supporting-detail"><Guidebook title={task.title} scope={task.guideScope} instructions={task.instructions} completion={task.completion} current={task.current} evidence={task.evidence} proposal={task.action} hideRepeatedProposal/></ReadingDisclosure>
         {related.map(other=>{
          const otherIssue=linkIssueDetails?taskIssueAnchor(other):undefined;
          return <details key={other.id} id={other.anchor} className="work-related-task"><summary><span>함께 발견된 내용 · {other.title}</span><ReadingToggle variant="report"/></summary><div>
           <p><strong>출처</strong>{other.source}</p>
           {otherIssue?<WorkLink id={otherIssue}>이 이슈의 관측 내용과 수정 제안</WorkLink>:<><p><strong>확인 근거</strong>{other.evidence}</p><p><strong>추가할 작업</strong><DraftText text={other.action}/></p></>}
           {linkIssueDetails&&other.evidenceAnchor&&<WorkLink id={other.evidenceAnchor}>{other.criteriaOnly?'이 작업의 확인 기준 보기':'이 작업이 필요한 이유 보기'}</WorkLink>}
           <p><strong>완료 확인</strong>{other.completion}</p>
           <Guidebook title={other.title} scope={other.guideScope} instructions={other.instructions} completion={other.completion} current={other.current} evidence={other.evidence} proposal={other.action} hideRepeatedProposal/>
          </div></details>;
         })}
         <CopyWork text={()=>executionBrief(report,members)} label={related.length?`관련 작업 ${members.length}개 한 번에 복사`:'작업 내용 복사'}/>
        </div>
       </details></div></div>
      </section>};
    });
   })}/>
   {!plan.tasks.length&&<p className="work-empty">이 보고서에 저장된 실행 작업이 없습니다.</p>}
  </div>
  <ReadingDisclosure title="작업 배정과 완료 확인 순서" className="report-supporting-detail"><VisualSteps kind="execution" label="작업 배정과 완료 확인"/></ReadingDisclosure>
  <div className="work-finish"><div><span className="work-kicker">작업을 마쳤다면</span><h4>같은 URL로 다시 진단하세요.</h4><p>수정한 페이지에서 버튼을 누르고 문의 양식을 테스트하세요. 이어서 측정 기간과 완료 건수를 기록하세요.</p></div><a className="work-link" href="/">새 진단 시작하기 <span aria-hidden="true">→</span></a></div>
 </section>;
}
