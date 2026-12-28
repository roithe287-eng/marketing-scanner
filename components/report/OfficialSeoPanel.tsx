'use client';
import ReadingText from './ReadingText';
import ReadingDisclosure from '../ReadingDisclosure';
import {useReportLocator,revealReportTarget} from './ReportJumpLink';
import ReportItemPanels from './ReportItemPanels';
import {CompactText} from './ReportVisualSummary';
import {RoleBox,RoleLabel} from './ReportRole';
import EvidenceFlow from './EvidenceFlow';
import PagePatternGuide from './PagePatternGuide';
import SeoCheckMatrix from './SeoCheckMatrix';
import React,{useMemo,useState} from 'react';
import type {OfficialSeoAudit,OfficialSeoEngine} from '@/lib/officialSeoSchema';
import {analyzeOfficialSeo} from '@/lib/analyzeOfficialSeo';
import {OFFICIAL_SEO_GUIDES,officialGuideQuestion,OFFICIAL_SEO_COVERAGE,OFFICIAL_SEO_SCOPE,OFFICIAL_SEO_EDUCATION,officialSeoCheckSources} from '@/lib/officialSeoCatalog';
import {OFFICIAL_SEO_TOPICS,OFFICIAL_SEO_STATUS,type OfficialSeoTopic} from '@/lib/officialSeoKnowledge';
const names={naver:'네이버',google:'Google'};
export default function OfficialSeoPanel({audit,targetUrl}:{audit?:OfficialSeoAudit|null;targetUrl:string}) {
 const report=useMemo(()=>audit||analyzeOfficialSeo(null,targetUrl),[audit,targetUrl]);
 const [engine,setEngine]=useState<'all'|OfficialSeoEngine>('all'),[status,setStatus]=useState('action');
 const [catalogOpen,setCatalogOpen]=useState(false),[topic,setTopic]=useState('all'),[query,setQuery]=useState(''),[page,setPage]=useState(0);
 const [selectedCheck,setSelectedCheck]=useState('');
 useReportLocator('official-seo',id=>{
  const check=report.checks.find(c=>`report-official-check-${c.id}`===id);
  if(!check)return false;
  if(engine!=='all'&&!check.engines.includes(engine)){setEngine('all');setPage(0);}
  setStatus(check.status);setSelectedCheck(check.id);
  return true;
 });
 const engineChecks=report.checks.filter(c=>engine==='all'||c.engines.includes(engine));
 const rows=engineChecks.filter(c=>status==='all'||c.status===status);
 const filtered=useMemo(()=>{
  const terms=query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/u).filter(Boolean);
  return OFFICIAL_SEO_GUIDES.filter(g=>(engine==='all'||g.engine===engine)&&(topic==='all'||g.topic===topic)&&matches(g));
  function matches(g:typeof OFFICIAL_SEO_GUIDES[number]){
   const haystack=[g.title,officialGuideQuestion(g),g.category,g.url,...g.guidance,...(g.properties||[]).flatMap(p=>[p.scope,...p.required,...p.recommended,...p.conditional])].join(' ').normalize('NFKC').toLocaleLowerCase();
   return terms.every(term=>haystack.includes(term));
  }
 },[engine,topic,query]);
 const pages=Math.max(1,Math.ceil(filtered.length/20)),current=Math.min(page,pages-1);
 function showTopic(next:string){
  setTopic(next);
  setQuery('');
  setPage(0);
  setCatalogOpen(true);
  revealReportTarget('report-search-document-library');
 }
 return <section className="report-card official-seo" id="official-seo" aria-labelledby="official-seo-title">
  <div className="report-card-heading"><div><h3 id="official-seo-title">네이버·Google 공식 검색 기준</h3><p className="report-note">검색로봇의 접근과 페이지 정보 표시를 점검합니다. 항목마다 네이버와 Google에서 적용하는 조건을 비교하세요.</p></div><div className="naver-reviewed"><span>기준 확인일</span><time dateTime={report.catalogVersion}>{report.catalogVersion}</time></div></div>
  <div className="official-seo-coverage"><strong>네이버 {OFFICIAL_SEO_COVERAGE.naver} · Google {OFFICIAL_SEO_COVERAGE.google} 문서</strong><span>반영 {OFFICIAL_SEO_COVERAGE.reviewed}개 · 교육 PDF 2종{OFFICIAL_SEO_COVERAGE.unavailable>0?` · 원문 재확인 필요 ${OFFICIAL_SEO_COVERAGE.unavailable}개`:null}</span></div>
  <CompactText className="report-note" text={OFFICIAL_SEO_SCOPE} summary="관측된 항목과 직접 확인할 항목을 구분합니다. 검색 노출·순위는 보장하지 않습니다."/>
  {report.mode==='guide'?<p className="naver-legacy">이 주소에서 공식 검색 기준으로 점검한 기록이 없습니다. 다시 진단하면 현재 페이지의 결과를 볼 수 있습니다.</p>:<SeoCheckMatrix checks={report.checks} engine={engine} status={status} onSelect={(nextEngine,nextStatus)=>{setEngine(nextEngine);setStatus(nextStatus);setPage(0);revealReportTarget('official-seo-results');}}/>}
  <div className="official-seo-controls">
   <label><span id="official-engine-label">검색엔진</span><select aria-labelledby="official-engine-label" value={engine} onChange={e=>{setEngine(e.target.value as typeof engine);setPage(0);}}><option value="all">전체</option><option value="naver">네이버</option><option value="google">Google</option></select></label>
   <label><span id="official-status-label">검사 결과</span><select aria-labelledby="official-status-label" value={status} onChange={e=>setStatus(e.target.value)}>{Object.entries(OFFICIAL_SEO_STATUS).map(([key,label])=><option key={key} value={key}>{label} ({engineChecks.filter(c=>c.status===key).length})</option>)}<option value="all">전체 ({engineChecks.length})</option></select></label>
   <span role="status">{engine==='all'?'전체 검색엔진':names[engine]} · {status==='all'?'전체 상태':OFFICIAL_SEO_STATUS[status as keyof typeof OFFICIAL_SEO_STATUS]} {rows.length}개 표시</span>
  </div>
  <div className="naver-checks" id="official-seo-results" role="region" aria-label="선택한 검색 점검 항목">{rows.length?<ReportItemPanels selection={{id:selectedCheck,onSelect:setSelectedCheck}} id="official-checks" label="공통 검색 점검 항목" items={rows.map(check=>({id:check.id,label:check.title,children:<details open key={check.id} id={`report-official-check-${check.id}`} className="naver-check" data-state={check.status}>
   <summary><span className="naver-check-main"><strong>{check.title}</strong><small>{check.engines.map(e=>names[e]).join(' · ')} · {OFFICIAL_SEO_TOPICS[check.topic as OfficialSeoTopic]}</small></span><span className="naver-badge">{OFFICIAL_SEO_STATUS[check.status]}</span><span aria-hidden="true">+</span></summary>
   <div className="naver-check-body"><EvidenceFlow items={[{label:"확인 근거",role:"current",kicker:report.mode==="guide"?undefined:"AS-IS",content:check.evidence},{label:"진단 해석",role:"review",content:check.interpretation}]}/><RoleBox className="naver-execution" role="proposal" label="적용 순서와 수정 후 확인 방법" kicker={check.status==="action"?"수정 후의 작성 예시":undefined}><ol className="official-seo-steps">{check.steps.map((step,i)=><li key={i}><span aria-hidden="true">{i+1}</span><p><ReadingText mode="step">{step}</ReadingText></p></li>)}</ol><div className="naver-completion"><RoleLabel role="verify" label="완료 확인"/><p><ReadingText mode="check">{check.completion}</ReadingText></p></div></RoleBox><ReadingDisclosure title="홈페이지 적용 예시" className="report-supporting-detail"><PagePatternGuide title={check.title}/></ReadingDisclosure><div className="naver-check-footer"><div className="naver-sources">{officialSeoCheckSources(check).slice(0,3).map(source=><a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer">{names[source.engine]} · {source.title} ↗</a>)}</div><button type="button" className="naver-copy" aria-controls="report-search-document-library" onClick={()=>showTopic(check.topic)}>이 항목의 공식 문서 열기</button></div></div>
  </details>}))}/>:<p className="report-empty">선택한 검색엔진과 상태에 해당하는 점검 항목이 없습니다. {report.checks.length>0&&<button type="button" className="report-secondary-button" onClick={()=>{setEngine('all');setStatus('all');setPage(0);}}>전체 점검 항목 보기</button>}</p>}</div>
  <details className="official-seo-library" id="report-search-document-library" open={catalogOpen} onToggle={e=>setCatalogOpen(e.currentTarget.open)}><summary className="simple-report-summary"><span>공식 문서와 속성 찾기 · {OFFICIAL_SEO_GUIDES.length}개 문서</span></summary>
   <div className="official-seo-controls"><label className="official-seo-search">문서 주제·질문·속성 검색<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="예: Product, 파비콘, noindex"/></label><label>분야<select value={topic} onChange={e=>{setTopic(e.target.value);setPage(0);}}><option value="all">전체 분야</option>{Object.entries(OFFICIAL_SEO_TOPICS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>
   <p className="official-result-count" role="status">{filtered.length.toLocaleString('ko-KR')}개 문서{query.trim()?' · 검색어 ‘'+query.trim()+'’':''}</p>
   <p className="report-note">속성은 해당 콘텐츠 유형이나 기능을 쓸 때 적용하세요. 필수값의 형식과 허용값, 노출 조건은 공식 명세에서 확인할 수 있습니다.</p>
   {!filtered.length&&<div className="report-empty">조건에 맞는 공식 문서가 없습니다. <button type="button" className="report-secondary-button" onClick={()=>{setQuery('');setTopic('all');setEngine('all');setPage(0);}}>모든 문서 보기</button></div>}
   <div className="official-seo-guides"><ReportItemPanels id="official-docs" label="공식 문서 선택" items={filtered.slice(current*20,(current+1)*20).map(guide=>({id:guide.id,label:names[guide.engine]+' · '+officialGuideQuestion(guide),children:<details open key={guide.id} className="official-seo-guide"><summary><span><small>{names[guide.engine]} · {guide.category}</small><strong>{officialGuideQuestion(guide)}</strong></span><span>{guide.status==='unavailable'?'재확인 필요':'문서 안내'}</span></summary><div><p className="report-note">적용: {guide.applicability} · {OFFICIAL_SEO_TOPICS[guide.topic as OfficialSeoTopic]}</p>{guide.guidance.map((text,i)=><p key={i}>{text}</p>)}{guide.properties?.length? <div className="official-seo-properties">{guide.properties.map((group,i)=><div key={i}><h5>{group.scope} · 해당 유형/기능 사용 시</h5>{(['required','recommended','conditional'] as const).map(key=>group[key].length?<p key={key}><strong>{{required:'필수',recommended:'권장·선택',conditional:'조건·대안'}[key]}</strong><span className="seo-property-list">{group[key].map((value,i)=><code key={i}>{value}</code>)}</span></p>:null)}</div>)}</div>:null}{guide.reviewNote?<p className="report-note"><ReadingText>{guide.reviewNote}</ReadingText></p>:null}<a href={guide.reviewedUrl||guide.url} target="_blank" rel="noopener noreferrer">{guide.title} · 공식 문서 ↗</a></div></details>}))}/></div>
   <div className="official-seo-pagination"><span aria-live="polite">{filtered.length?`전체 ${filtered.length}개 중 ${current*20+1}–${Math.min((current+1)*20,filtered.length)}번째 문서`:'문서 0개'}</span>{pages>1&&<><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>이전 문서 목록</button><button type="button" disabled={current>=pages-1} onClick={()=>setPage(current+1)}>다음 문서 목록</button></>}</div>
   <div className="naver-sources">{OFFICIAL_SEO_EDUCATION.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>)}</div>
  </details>
 </section>;
}
