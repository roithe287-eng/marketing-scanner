'use client';
import ReadingText from './ReadingText';
import React,{Fragment,useState} from 'react';
import {diagnosticAddress} from '@/lib/websiteDisplay';
import type {SiteDiagnostics} from '@/lib/siteDiagnosticsSchema';
import {useReportLocator} from './ReportJumpLink';
import ReportItemPanels from './ReportItemPanels';
import EvidenceFlow from './EvidenceFlow';
import {RoleBox} from './ReportRole';
import {DiagnosticCell,InternalLinkAuditCard} from './SearchAuditCards';

import CaptureTime from './CaptureTime';
const status={observed:'관측 확인',review:'직접 확인',action:'보완 필요'};
const resourceStatus={observed:'응답 관측',missing:'해당 경로 없음',blocked:'수집 제한',unavailable:'확인 불가',unsupported:'형식·범위 확인'};
const findingGroups=[
  {id:'metadata',label:'제목·설명·대표 URL',pattern:/^(?:duplicate|missing|clipped|streamed|canonical|noindex|twitter)/},
  {id:'medical',label:'의료기관·의료진',pattern:/^medical-/},
  {id:'signals',label:'태그·이미지·기술 신호',pattern:/^(?:jquery|analytics|background|sitemap)/},
];
// A URL may wrap at each path boundary without changing the copied address.
export function DiagnosticAddressText({address}:{address:string}){
  return <bdi dir="ltr">{address.replace(/^https?:\/\//i,'').split('/').map((part,i,parts)=>
    <Fragment key={i}>{part}{i<parts.length-1&&<>/<wbr/></>}</Fragment>
  )}</bdi>;
}
export default function SiteDiagnosticsPanel({audit}:{audit?:SiteDiagnostics}){
  const [filter,setFilter]=useState('all');
  const [selectedCheck,setSelectedCheck]=useState('');
  useReportLocator('report-site-diagnostics',id=>{
    const finding=audit?.findings.find(f=>`report-finding-${f.id}`===id);
    if(!finding)return false;
    setFilter('all');setSelectedCheck(finding.id);return true;
  });
  if(!audit)return <section className="report-card"><h3>페이지·기술 정밀 점검</h3><p className="report-note">이 주소의 기술 점검 기록이 없습니다. 다시 진단하면 중복 페이지, 구조화 데이터, AI 봇 접근 정책을 확인할 수 있습니다.</p></section>;
  const titles=audit.pages.map(page=>page.title);
  const addressLabel=(url:string)=>diagnosticAddress(url,titles);
  const available=findingGroups.filter(group=>audit.findings.some(f=>group.pattern.test(f.id)));
  const selected=available.find(group=>group.id===filter);
  const rows=selected?audit.findings.filter(f=>selected.pattern.test(f.id)):audit.findings;
  return <section className="report-card official-seo site-diagnostics" id="report-site-diagnostics" aria-labelledby="site-diagnostics-title">
    <div className="report-card-heading"><div><h3 id="site-diagnostics-title">페이지·기술 정밀 점검</h3></div><div className="naver-reviewed"><span>관측 시각</span><CaptureTime value={audit.observedAt}/></div></div>
    <p className="report-note">{audit.scopeNote}</p>
    <div className="naver-counts"><div data-state="observed"><span>수집한 HTML</span><strong>{audit.pages.length}<small>페이지</small></strong></div><div data-state="action"><span>보완 필요</span><strong>{audit.findings.filter(f=>f.status==='action').length}<small>항목</small></strong></div><div data-state="manual"><span>직접 확인</span><strong>{audit.findings.filter(f=>f.status==='review').length}<small>항목</small></strong></div></div>
    <InternalLinkAuditCard audit={audit.internalLinks} titles={titles}/>
    <div className="official-seo-controls"><label>확인할 점검 분야<select value={selected?.id||'all'} onChange={e=>setFilter(e.target.value)}><option value="all">전체 항목 ({audit.findings.length})</option>{available.map(group=><option key={group.id} value={group.id}>{group.label} ({audit.findings.filter(f=>group.pattern.test(f.id)).length})</option>)}</select></label><span role="status">{selected?.label||'전체 분야'}에서 {rows.length}개 점검 항목 표시</span></div>
    {rows.length?<ReportItemPanels selection={{id:selectedCheck,onSelect:setSelectedCheck}} id="site-diagnostic-checks" label="정밀 점검 결과" items={rows.map(f=>({id:f.id,label:f.title,children:<details id={`report-finding-${f.id}`} className="naver-check" data-state={f.status==='review'?'manual':f.status} open><summary><strong>{f.title}</strong><span className="naver-badge">{status[f.status]}</span><span aria-hidden="true">+</span></summary><div className="naver-check-body"><EvidenceFlow items={[{label:'확인 근거',role:'current',content:f.evidence}]}/><RoleBox role="proposal" label="다음에 확인할 것"><p><ReadingText mode="step">{f.action}</ReadingText></p></RoleBox><div className="naver-sources diagnostic-addresses">{f.urls.map(url=><a key={url} href={url} target="_blank" rel="noopener noreferrer"><DiagnosticAddressText address={addressLabel(url)}/><span aria-hidden="true">↗</span></a>)}{f.id.startsWith('medical-')&&<a href="https://schema.org/MedicalClinic" target="_blank" rel="noopener noreferrer">Schema.org 의료기관 명세 ↗</a>}</div></div></details>}))}/>:<p className="report-empty">선택한 분야에는 표시할 기술 점검 항목이 없습니다.</p>}
    <div className="site-diagnostics-records">
    <details className="naver-check"><summary><strong>수집한 페이지와 추가 접속 결과<small>{audit.pages.length}개 페이지 · 추가 요청 {audit.attempts.length}건</small></strong><span aria-hidden="true">+</span></summary><div className="naver-check-body">
      {audit.pages.length?<div className="site-diagnostics-pages">{audit.pages.map(p=><div key={p.url}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.title&&p.title!==p.url?p.title:addressLabel(p.url)} ↗</a>{p.title&&p.title!==p.url&&<small>{addressLabel(p.url)}</small>}<p>{p.description||'메타 설명 미감지'}</p><small>대표 URL: {p.canonicals.map(addressLabel).join(' · ')||'미감지'}{p.noindex?' · noindex 선언':''}</small></div>)}</div>:<p>비교에 필요한 페이지 원문을 수집하지 못했습니다.</p>}
      {audit.attempts.length>0&&<details><summary className="simple-report-summary"><span>추가 요청 결과 {audit.attempts.length}건</span></summary>{audit.attempts.map((a,i)=><article className="request-record" key={i}><strong>{resourceStatus[a.status]}</strong><span>{addressLabel(a.url)}</span><p>{a.note}</p></article>)}</details>}
    </div></details>
    <details className="naver-check"><summary><strong>사이트맵과 llms.txt 확인</strong><span aria-hidden="true">+</span></summary><div className="naver-check-body">
      <EvidenceFlow items={[{label:'사이트맵',role:'current',content:`${resourceStatus[audit.sitemap.status]} · ${addressLabel(audit.sitemap.url)}\nrobots.txt에 동일 URL 선언: ${audit.sitemap.declared?'감지':'미감지'} · URL 표본 ${audit.sitemap.entries}개 · lastmod ${audit.sitemap.lastmod}개 · 날짜 이상 ${audit.sitemap.invalidDates}개 · 미래 날짜 ${audit.sitemap.futureDates}개\n${audit.sitemap.note}${audit.sitemap.sampled?' · 일부 표본만 검사':''}`},{label:'llms.txt · 선택 파일',role:'review',content:`${resourceStatus[audit.llms.status]} · ${addressLabel(audit.llms.url)}\n${audit.llms.note}`}]} />
      <p className="report-note">사이트맵이 없어도 작은 사이트는 검색될 수 있습니다. lastmod(마지막 수정일)는 실제 콘텐츠 변경일이며 오래된 날짜 자체를 결함으로 보지 않습니다. llms.txt는 Google 검색의 필수 조건이 아니며 존재 여부를 점수에 반영하지 않습니다.</p>
      <div className="naver-sources"><a href="https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap" target="_blank" rel="noopener noreferrer">Google 사이트맵 기준 ↗</a><a href="https://developers.google.com/search/docs/fundamentals/ai-optimization-guide" target="_blank" rel="noopener noreferrer">Google AI 검색 기준 ↗</a></div>
    </div></details>
    <details className="naver-check"><summary><strong>AI 검색·학습·사용자 요청 정책 <small>봇 {audit.crawlers.length}종</small></strong><span aria-hidden="true">+</span></summary><div className="naver-check-body">
      <p className="report-note">입력 경로에 적용되는 robots.txt 선언입니다. 실제 봇 방문·WAF 통과·색인·인용 성공을 뜻하지 않습니다. 학습 허용은 운영자 선택이며 차단에 감점하지 않습니다. 사용자 요청 봇은 규칙 적용 방식이 다릅니다.</p>
      {audit.crawlers.length?<div className="site-diagnostics-scroll" role="region" aria-label="검색봇별 접근 규칙" tabIndex={0}><table><caption className="sr-only">봇이 하는 일과 이 주소에 적용되는 접근 규칙</caption><thead><tr><th scope="col">봇·역할</th><th scope="col">규칙 선언</th><th scope="col">해석</th></tr></thead><tbody>{audit.crawlers.map(c=><tr key={c.agent}><th scope="row"><a href={c.source} target="_blank" rel="noopener noreferrer">{c.agent} ↗</a><small>{c.role}</small></th><DiagnosticCell label="규칙 선언"><strong>{c.status==='allowed'?'차단 규칙 없음':c.status==='blocked'?'차단 규칙 감지':'미확인'}</strong><small>{c.rule}</small></DiagnosticCell><DiagnosticCell label="해석">{c.note}</DiagnosticCell></tr>)}</tbody></table></div>:<p className="report-note">이 보고서에는 AI 봇별 접근 정책이 저장돼 있지 않습니다.</p>}
    </div></details>
    </div>
  </section>;
}
