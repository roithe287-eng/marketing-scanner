"use client";
import ReadingText from './ReadingText';
import ReadingDisclosure from '../ReadingDisclosure';
import ReportItemPanels from './ReportItemPanels';
import {revealReportTarget,useReportLocator} from './ReportJumpLink';
import {RoleBox,RoleLabel} from './ReportRole';
import EvidenceFlow from './EvidenceFlow';
import PagePatternGuide from './PagePatternGuide';
import React,{useMemo,useState} from 'react';
import type {NaverOptimization,NaverCheck} from '@/lib/naverSchema';
import {analyzeNaverOptimization} from '@/lib/analyzeNaverOptimization';
import {NAVER_CATEGORIES,NAVER_OWNERS,NAVER_STATUS,NAVER_SCOPE,naverCounts,naverExecutionBrief} from '@/lib/naverKnowledge';
import {safeHttpUrl} from '@/lib/citationMeasurement';

const categoryNotes={search:['Yeti','공개 페이지 → 수집·색인 검토'],ads:['Ads-Naver','광고 URL → 계정 진단'],shopping:['상품·전환','상품 연동 → 판매 정보 대조'],developers:['검색 API','요청·응답 → 관측 해석']} as const;
function CategoryIcon({kind}:{kind:keyof typeof NAVER_CATEGORIES}) {
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{kind==='search'?<><circle cx="13" cy="13" r="8"/><path d="m19 19 8 8M9 11h8M9 15h5"/></>:kind==='ads'?<><rect x="4" y="6" width="24" height="20" rx="4"/><path d="M4 12h24m-18 9 5-5 4 3 5-5"/></>:kind==='shopping'?<><path d="M6 11h20l-2 17H8L6 11Zm6 0V8a4 4 0 0 1 8 0v3"/><path d="m12 19 3 3 6-6"/></>:<><path d="m11 9-7 7 7 7m10-14 7 7-7 7M18 6l-4 20"/></>}</svg>;
}
export default function NaverOptimizationPanel({optimization,targetUrl}:{optimization?:NaverOptimization|null;targetUrl:string}) {
  const report=useMemo(()=>optimization||analyzeNaverOptimization(null,targetUrl),[optimization,targetUrl]);
  const [category,setCategory]=useState<keyof typeof NAVER_CATEGORIES>('search');
  const [selectedId,setSelectedId]=useState('');
  const [filter,setFilter]=useState<'all'|'action'|'manual'>('all');
  const [copyState,setCopyState]=useState<{id:string;message:string;fallback?:boolean}|null>(null);
  const counts=naverCounts(report.checks);const guide=report.mode==='guide';
  const rows=report.checks.filter(c=>c.category===category&&(filter==='all'||c.status===filter));
  const priorities=report.checks.filter(c=>c.status==='action').sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')).slice(0,3);
  useReportLocator('naver-optimization',id=>{
    const check=report.checks.find(c=>`report-naver-check-${c.id}`===id);
    if(!check)return false;
    setCategory(check.category);setFilter('all');setSelectedId(check.id);
    return true;
  });
  function openPriority(check:NaverCheck) {
    setCategory(check.category);
    setFilter('action');
    setSelectedId(check.id);
    requestAnimationFrame(()=>revealReportTarget(`report-naver-check-${check.id}`));
  }
  async function copy(check:NaverCheck) {
    try {await navigator.clipboard.writeText(naverExecutionBrief(report,check));setCopyState({id:check.id,message:'실행 가이드를 복사했습니다.'});}
    catch {setCopyState({id:check.id,message:'아래 작업 지시서를 선택해 복사하세요.',fallback:true});}
  }
  return <section className="report-card naver-workbench" id="naver-optimization" aria-labelledby="naver-optimization-title">
    <div className="report-card-heading naver-heading"><div><p className="report-eyebrow">NAVER · OPTIMIZATION WORKBENCH</p><h3 id="naver-optimization-title">네이버에서 확인할 설정과 운영 작업</h3><p className="report-note">네이버의 검색 수집과 광고·상품 연결을 점검합니다. 항목을 열어 확인할 메뉴와 작업 완료 기준을 보세요.</p></div><span className="naver-reviewed">공식 문서 확인<br/><strong>{report.rulesReviewedAt}</strong></span></div>
    {guide?<div className="naver-legacy"><strong>이 URL의 네이버 관측 기록이 없습니다</strong><p>구버전의 네이버 준비도·기술 점수와 자동 생성 과제는 표시하지 않습니다. 아래는 검증한 기준의 안내이며, 이 URL의 현재 진단 결과가 아닙니다.</p></div>:<><div className="naver-counts">{(Object.keys(NAVER_STATUS) as (keyof typeof NAVER_STATUS)[]).map(status=><div key={status} data-state={status}><span>{NAVER_STATUS[status]}</span><strong>{counts[status]}<small>개</small></strong></div>)}</div><div className="naver-status-bar" aria-hidden="true">{(Object.keys(counts) as (keyof typeof counts)[]).map(status=><span key={status} data-state={status} style={{flex:counts[status]}}/>)}</div></>}
    <p className="report-note naver-scope">{NAVER_SCOPE}{report.observedAt&&<> 관측: <time dateTime={report.observedAt}>{new Date(report.observedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} KST</time></>}</p>
    {!guide&&priorities.length>0&&<div className="naver-priorities"><span>먼저 열어볼 보완 항목</span>{priorities.map((check,i)=><button key={check.id} type="button" aria-label={`${check.title} 점검 열기`} onClick={()=>openPriority(check)}><b>{String(i+1).padStart(2,'0')}</b><span>{check.title}<small>{NAVER_CATEGORIES[check.category]}</small></span><span aria-hidden="true">↗</span></button>)}</div>}
    <div className="naver-categories" role="group" aria-label="최적화 분야 선택">{(Object.keys(NAVER_CATEGORIES) as (keyof typeof NAVER_CATEGORIES)[]).map(key=><button key={key} type="button" data-category={key} aria-pressed={category===key} onClick={()=>{setCategory(key);setFilter('all');setSelectedId('');}}><CategoryIcon kind={key}/><span className="naver-category-label">{NAVER_CATEGORIES[key]}</span><strong>{categoryNotes[key][0]}</strong><small>{categoryNotes[key][1]}</small></button>)}</div>
    <div className="naver-filter" aria-label="점검 상태 필터"><h4>{NAVER_CATEGORIES[category]}</h4>{(['all','action','manual'] as const).map(value=><button type="button" key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>{value==='all'?'전체':NAVER_STATUS[value]}</button>)}<span role="status">{NAVER_CATEGORIES[category]}에서 {rows.length}개 항목 표시</span></div>
    <div className="naver-checks">{rows.length?<ReportItemPanels id="naver-checks" label="네이버 점검 항목" selection={{id:selectedId,onSelect:setSelectedId}} items={rows.map(check=>({id:check.id,label:check.title,children:<details open key={check.id} id={`report-naver-check-${check.id}`} className="naver-check" data-state={check.status}><summary><span className="naver-check-marker" aria-hidden="true">{check.status==='observed'?'✓':check.status==='action'?'!':check.status==='not_applicable'?'−':'?'}</span><span className="naver-check-main"><strong>{check.title}</strong><small>{NAVER_OWNERS[check.owner]} · {check.basis==='official'?'공식 기준':'관측·운영 제안'}</small></span><span className="naver-badge">{NAVER_STATUS[check.status]}</span><span className="naver-expand" aria-hidden="true">+</span></summary><div className="naver-check-body"><div className="naver-check-meta"><span>{NAVER_OWNERS[check.owner]}</span><span>{check.basis==='official'?'공식 안내 기반':'스캐너 관측·운영 제안'}</span></div><EvidenceFlow items={[{label:"확인 근거",role:"current",kicker:guide?undefined:"AS-IS",content:check.evidence},{label:"진단 해석",role:"review",content:check.interpretation}]}/><RoleBox className="naver-execution" role="proposal" label="이렇게 진행하세요" kicker={check.status==="action"?"수정 후의 작성 예시":undefined}><ol>{check.steps.map((step,i)=><li key={i}><span aria-hidden="true">{i+1}</span><p><ReadingText mode="step">{step}</ReadingText></p></li>)}</ol><div className="naver-completion"><RoleLabel role="verify" label="완료 확인"/><p><ReadingText mode="check">{check.completion}</ReadingText></p></div></RoleBox><ReadingDisclosure title="홈페이지 적용 예시" className="report-supporting-detail"><PagePatternGuide title={check.title} topic={check.category==='ads'||check.category==='shopping'||check.category==='developers'?'account':undefined}/></ReadingDisclosure><div className="naver-check-footer"><div className="naver-sources">{report.sources.filter(source=>check.sourceIds.includes(source.id)).map(source=>{const url=safeHttpUrl(source.url);return url&&<a key={source.id} href={url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>;})}</div><button type="button" className="naver-copy" onClick={()=>copy(check)}>실행 가이드 복사</button></div>{copyState?.id===check.id&&<p role="status" className="report-note">{copyState.message}</p>}{copyState?.id===check.id&&copyState.fallback&&<div className="naver-copy-preview"><textarea aria-label={`${check.title} 작업 지시서`} readOnly rows={10} value={naverExecutionBrief(report,check)} onFocus={event=>event.currentTarget.select()}/></div>}</div></details>}))}/>:<p className="report-empty">선택한 조건에 해당하는 항목이 없습니다.</p>}</div>
    <details className="naver-document-list"><summary className="simple-report-summary"><span>공식 문서 {report.sources.length}개 · 확인일과 개정일 보기</span></summary><p className="report-note">문서는 표시된 확인일 기준입니다. 개정일은 공개 페이지에서 확인한 경우에만 표시합니다. 확인일 이후 변경은 자동 반영되지 않습니다.</p><ul>{report.sources.map(source=>{const url=safeHttpUrl(source.url);return <li key={source.id}>{url?<a href={url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>:source.title}<small>확인 {source.reviewedAt}{source.updatedAt?` · 문서 개정 ${source.updatedAt}`:''}</small></li>;})}</ul></details>
  </section>;
}
