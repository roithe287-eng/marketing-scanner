import ReadingText from './ReadingText';
import EvidenceSource from './EvidenceSource';
import React from 'react';
import DraftText from './DraftText';
import StrategyReadingTools from './StrategyReadingTools';
import type {NonCommerceBriefing} from '@/lib/nonCommerceBriefing';
import {LongReadingText} from './EvidenceFlow';
import {StrategyDetail,StrategyField,StrategySource} from './StrategyDiagrams';

export default function NonCommerceBriefingPanel({plan}:{plan:NonCommerceBriefing}){
  return <section className="report-card service-strategy" aria-label="업종별 네이버 AI 브리핑 대응">
    <h3>홈페이지 답변을 어디에 게시할까요?</h3><div className="service-strategy-lead"><LongReadingText text={plan.notice}/></div>
    <StrategyReadingTools scopeId="report-briefing-placements"/>
    <div id="report-briefing-placements" className="brief-placement-map" data-reading-topic="홈페이지 질문·답변 배치" data-reading-terms="AI 브리핑 콘텐츠 작성 초안 근거" data-reading-graphic="question-placement">{plan.blocks.map(block=><article key={block.title}>
      <h4>{block.title}</h4><p className="brief-customer-question"><strong>고객 질문</strong> {block.question}</p>
      <div className="brief-location"><b>수정 위치</b><span>{block.placement}</span></div>
      <StrategyDetail label="담을 내용·실행 제안·작성 초안" subject={block.title}>
        <StrategyField title="담을 내용"><ul className="brief-facts">{block.fields.map((field,i)=><li key={i}>{field}</li>)}</ul></StrategyField>
        <StrategyField title="실행 제안"><DraftText text={block.action}/></StrategyField>
        <div className="strategy-landing-copy"><span>작성 초안 · 조건 확인 후 사용</span><p><DraftText text={block.draft}/></p></div>
        {block.evidence.length>0?<StrategyField title={'판단에 사용한 자사 원문 '+block.evidence.length+'개'}>
          {block.evidence.map((s,j)=><div key={j}><blockquote>{s.text}</blockquote><EvidenceSource shown url={s.url} text={s.text}/></div>)}
        </StrategyField>:<p className="report-note">홈페이지에서 이 초안의 근거 문구를 찾지 못했습니다. 게시 전에 실제 운영 조건을 확인하세요.</p>}
      </StrategyDetail>
    </article>)}</div>
    {plan.channels.length>0&&<><h4 className="service-strategy-section-title">채널별 만들 자료와 역할 · {plan.channels.length}개 채널</h4>
      <dl className="brief-channel-roles" id="briefing-channel-roles" data-reading-topic="채널별 제작물과 역할" data-reading-terms="블로그 콘텐츠 채널 제작물" data-reading-graphic="channel-roles">{plan.channels.map(c=><div key={c.title}>
        <dt>{c.title}</dt><dd><strong>{c.role}</strong><p><ReadingText>{c.deliverable}</ReadingText></p></dd>
      </div>)}</dl></>}
    {plan.verification.length>0&&<><h4 className="service-strategy-section-title">게시 후 확인 순서 · {plan.verification.length}단계</h4>
      <ol className="strategy-events" data-page-model="briefing-verification" aria-label="게시 후 확인 순서">
        {plan.verification.map((v,i)=><li key={i}><span className="strategy-stop" aria-hidden="true">{i+1}</span><div>
          <h5>{v.title}</h5><LongReadingText text={v.action}/><div className="strategy-next-action"><strong>확인할 항목</strong><span><ReadingText mode="check">{v.metric}</ReadingText></span></div>
        </div></li>)}
      </ol></>}
    <p className="report-note">참고한 공식 안내 · 콘텐츠 구성의 근거이며 개별 업체의 노출 결과가 아닙니다.</p>
    <div className="service-strategy-links">{plan.references.map(r=><StrategySource key={r.url} url={r.url}>{r.label}</StrategySource>)}</div>
  </section>;
}
