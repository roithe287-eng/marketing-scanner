'use client';
import ReadingText from './ReadingText';
import DraftText from './DraftText';
import ReportChoice from './ReportChoice';
import {RoleBox,RoleLabel} from './ReportRole';
import EvidenceFlow from './EvidenceFlow';
import PagePatternGuide from './PagePatternGuide';
import React,{createContext,useContext,useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildSiteGuide,guideInstruction,type GuideRequest} from '@/lib/siteGuidebook';
import ReportSourceLibrary from './ReportSourceLibrary';
import {GUIDE_SOURCES,naverGuideCondition} from '@/lib/guideKnowledge';

const GuideContext=createContext<MarketingReport|null>(null);
export function SiteGuideProvider({report,children}:{report:MarketingReport;children:React.ReactNode}){return <GuideContext.Provider value={report}>{children}</GuideContext.Provider>;}
type GuidebookProps=GuideRequest&{compact?:boolean;hideRepeatedProposal?:boolean};
export function Guidebook(props:GuidebookProps){
 return <GuidebookContent key={[props.title,props.topic,props.keyword,props.current,props.scope].join('::')} {...props}/>;
}
function GuidebookContent(props:GuidebookProps){
 const report=useContext(GuideContext);
 const [selectedKey,setSelectedKey]=useState('');
 const guide=useMemo(()=>report?buildSiteGuide(report,{...props,selectedKey}):null,[report,props.title,props.proposal,props.keyword,props.topic,props.current,props.evidence,props.instructions,props.scope,props.completion,selectedKey]);
 const [status,setStatus]=useState(''),[fallback,setFallback]=useState(false);
 if(!guide)return null;
 const g=guide,sources=[...new Set([...g.effect.sources,...g.route.sources])];
 async function copyGuide(){try{await navigator.clipboard.writeText(guideInstruction(g));setStatus('실행 가이드를 복사했습니다.');setFallback(false);}catch{setFallback(true);setStatus('아래 작업 지시서를 선택해 복사하세요.');}}
 return <div className="guidebook guidebook-compact">
  <PagePatternGuide title={props.title} topic={g.topic}/>
  {!props.compact&&<section className="guide-application" aria-label="적용 전에 확인할 조건">
   <header className="guide-application-heading"><RoleLabel role="proposal" label="적용 전에 확인할 조건"/><button type="button" className="report-secondary-button" onClick={copyGuide}>실행 가이드 복사</button></header>
   {g.targets.length>1&&<label className="guide-target-select">수정할 원문 · {g.targets.length}개 중 선택<ReportChoice value={g.focus?.key||''} onSelect={setSelectedKey} choices={g.targets.map((e,i)=>{
     const location=g.targets.filter(t=>t.text===e.text).length>1?` · ${e.section?.label||e.href||e.tag.toUpperCase()}`:'';
     return {value:e.key,label:`${i+1}. ${(e.text.length>90?e.text.slice(0,90)+'…':e.text)||'이미지'}${location}`};
   })}/></label>}
   <div className="guide-field-list">{g.fields.map((f,i)=><article key={f.label+i}><h6><span>{String(i+1).padStart(2,'0')}</span>{f.label}</h6><EvidenceFlow label={`${f.label} 현재와 수정안`} items={[{label:"변경 전",kicker:"AS-IS",role:"current",content:f.before},{label:"변경 후 · 적용 방법",kicker:"TO-BE · 제안",role:"proposal",content:f.action},{label:"완료 조건",role:"verify",content:f.done}]}/></article>)}</div>
   {g.missing&&g.topic!=='account'&&<p className="guide-unconfirmed">수집한 HTML에서 해당 요소를 찾지 못했습니다. 실제 페이지에서 수정할 위치를 먼저 확인하세요.</p>}
   {g.proposal&&!props.hideRepeatedProposal&&<RoleBox className="guide-proposal" role="proposal" label="적용할 문구" kicker="TO-BE · 제안"><p><DraftText text={g.proposal}/></p></RoleBox>}
   {status&&<p role="status" className="guide-note">{status}</p>}{fallback&&<label className="guide-fallback">전체 작업 지시서<textarea onFocus={event=>event.currentTarget.select()} readOnly rows={8} value={guideInstruction(g)}/></label>}
  </section>}
  <div className="guide-outcomes">
   <RoleBox role="proposal" label="기대 효과"><p><ReadingText>{g.effect.expected}</ReadingText></p><small><ReadingText>{g.effect.limit}</ReadingText></small></RoleBox>
   <RoleBox role="verify" label="완료 후 확인"><p><ReadingText mode="check">{g.effect.metric}</ReadingText></p>{naverGuideCondition(g.topic)&&<small>{naverGuideCondition(g.topic)}</small>}</RoleBox>
   <RoleBox role="current" label="판단 근거"><p><ReadingText>{g.effect.mechanism}</ReadingText></p><div className="guide-links">{sources.map(id=><a href={GUIDE_SOURCES[id].url} key={id} target="_blank" rel="noopener noreferrer">{GUIDE_SOURCES[id].title} ↗</a>)}</div><small>공식 문서 확인일 <time dateTime={g.reviewedAt}>{g.reviewedAt}</time></small></RoleBox>
  </div>
 </div>;
}
export function SiteGuidebookOverview({report,sources}:{report:MarketingReport;sources?:import('@/lib/reportContent').SourceLibrary}){return <ReportSourceLibrary report={report} sources={sources}/>;}
