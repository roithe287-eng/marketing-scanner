import ReadingText from './ReadingText';
import EvidenceSource from './EvidenceSource';
import DraftText from './DraftText';
import React from 'react';
import type {LogisticsBriefing} from '@/lib/logisticsBriefing';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {StrategyDetail,StrategyField} from './StrategyDiagrams';
import StrategyReadingTools from './StrategyReadingTools';

function Link({url,children}:{url:string;children:React.ReactNode}){const href=safeHttpUrl(url);return href?<a href={href} target="_blank" rel="noopener noreferrer">{children} ↗</a>:<span>{children}</span>;}
function Evidence({sources}:{sources:LogisticsBriefing['blocks'][number]['evidence']}){
  return sources.length?<details className="logistics-briefing-evidence"><summary className="simple-report-summary"><span>판단에 사용한 자사 원문 {sources.length}개</span></summary>{sources.map(s=><div key={s.url+'#'+s.text}><blockquote>{s.text}</blockquote><EvidenceSource shown url={s.url} text={s.text}/></div>)}</details>:<p className="report-note">이번 수집에서 연결할 자사 원문을 찾지 못했습니다. 해당 내용이 실제 페이지에 있는지 확인하세요.</p>;
}

export default function LogisticsBriefingPanel({plan}:{plan:LogisticsBriefing}){
  return <section className="report-card service-strategy logistics-briefing" aria-label="해외이사 AI 브리핑 대응 설계">
    <p className="report-eyebrow">SEARCH CONTENT · 사례 기반 제안</p>
    <h3>해외이사 검색 고객의 질문에 먼저 답하세요</h3>
    <p className="service-strategy-lead"><ReadingText>{plan.strategy}</ReadingText></p>
    <aside className="logistics-briefing-reference"><strong>참고한 검색 화면의 구조</strong><p>{plan.reference}</p><p><ReadingText>{plan.scope}</ReadingText></p></aside>
    <h4 className="service-strategy-section-title">검색 사례의 구성 → 현재 원문 → 보완안</h4>
    <StrategyReadingTools scopeId="logistics-answer-comparison"/>
    <div className="brief-placement-map" id="logistics-answer-comparison" data-reading-topic="검색 사례·자사 원문 비교" data-reading-terms="해외이사 브리핑 초안 조건 원문" data-reading-graphic="source-gap-map">{plan.blocks.map(s=><article key={s.id}>
      <h5>{s.label}</h5>
      <div className="strategy-test-pair"><StrategyField title="자사에서 확인한 원문 단서">{s.observed.join(' · ')||'수집 범위에서 미확인'}</StrategyField>
        <StrategyField title="추가로 대조할 내용">{s.review.length?s.review.join(' · '):'현재 조건과 설명의 충분성'}</StrategyField></div>
      <p className="brief-location"><b>적용 위치</b><span>{s.placement}</span></p>
      <StrategyDetail label="검색 사례·보완안·작성 초안" subject={s.label}>
        <StrategyField title="검색 사례에서 보인 내용">{s.example}</StrategyField>
        <p>{s.review.length?'수집한 문구에서 위 항목의 근거를 찾지 못했습니다. 실제 페이지에 해당 안내가 있는지 확인하세요.':'관련 문구는 찾았습니다. 설명이 충분한지, 지금도 같은 조건으로 제공하는지 확인하세요.'}</p>
        <Evidence sources={s.evidence}/><StrategyField title="구체적인 보완 제안">{s.action}</StrategyField>
        <div className="strategy-landing-copy"><span>작성 초안 · 대괄호에는 확인된 운영 조건을 입력하세요</span><p><DraftText text={s.draft}/></p></div>
      </StrategyDetail>
    </article>)}</div>
    <h4 className="service-strategy-section-title">{plan.steps.length}단계의 고객 준비·업체 역할·확인 기준</h4>
    <table className="strategy-matrix logistics-lanes" id="logistics-step-roles" data-reading-topic="해외이사 단계별 고객·업체 역할" data-reading-terms="해외이사 준비 서류 상담 포장 고객 업체 준비 사항" data-reading-graphic="responsibility-swimlane">
      <caption className="sr-only">단계마다 고객과 업체가 할 일</caption>
      <thead><tr><th scope="col">단계</th><th scope="col">고객이 준비할 일</th><th scope="col">업체가 설명할 일</th></tr></thead>
      <tbody>{plan.steps.map((s,i)=><tr key={i}><th scope="row"><strong>{i+1}. {s.title}</strong>
        <StrategyDetail label="작성 전 확인·원문" subject={s.title}><p><ReadingText mode="check">{s.verify}</ReadingText></p><Evidence sources={s.evidence}/></StrategyDetail></th>
        <td><span className="strategy-mobile-label" aria-hidden="true">고객이 준비할 일</span>{s.customer}</td>
        <td><span className="strategy-mobile-label" aria-hidden="true">업체가 설명할 일</span>{s.operator}</td></tr>)}</tbody>
    </table>
    <h4 className="service-strategy-section-title">홈페이지·블로그·사진에 맡길 역할</h4>
    <div className="service-strategy-grid">{plan.channels.map(c=><article key={c.name}><h4>{c.name}</h4><p className="service-strategy-role">{c.role}</p><h5>제작 내용</h5><p><ReadingText>{c.deliverable}</ReadingText></p><h5>원문과 상담 연결</h5><p><ReadingText>{c.connection}</ReadingText></p></article>)}</div>
    <h4 className="service-strategy-section-title">실제 자료를 갖춰 작성할 블로그 6편</h4>
    <p>아래 제목과 목차는 기획 초안입니다. 제공 국가·작업 기록·운영 기준을 확인해 채우세요. 주제마다 고객 질문 하나를 정해 답변하세요.</p>
    <div className="service-strategy-grid">{plan.articles.map(a=><article key={a.title}><h4>{a.title}</h4><p className="service-strategy-role"><ReadingText>{a.intent}</ReadingText></p><ol>{a.outline.map(o=><li key={o}>{o}</li>)}</ol><h5>준비할 자료</h5><p><ReadingText>{a.asset}</ReadingText></p><h5>다음 행동</h5><p>{a.cta}</p></article>)}</div>
    <h4 className="service-strategy-section-title">발행·검색 반영·인용·상담을 따로 확인하세요</h4>
    <div className="service-strategy-grid">{plan.verification.map(v=><article key={v.title}><h4>{v.title}</h4><p><ReadingText mode="step">{v.action}</ReadingText></p><h5>기록할 지표</h5><p><ReadingText mode="check">{v.metric}</ReadingText></p></article>)}</div>
    <details className="logistics-briefing-evidence"><summary className="simple-report-summary"><span>공식 안내와 이 제안의 적용 범위</span></summary>{plan.references.map(r=><p key={r.url}><Link url={r.url}>{r.label}</Link><br/>{r.scope}</p>)}</details>
  </section>;
}
