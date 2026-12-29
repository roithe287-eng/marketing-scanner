'use client';
import ReadingText from './ReadingText';
import EvidenceSource from './EvidenceSource';
import {CopyWork} from './CopyWork';
import DraftText from './DraftText';
import {ReadingToggle} from '../ReadingDisclosure';
import React,{useId,useState} from 'react';
import type {AnswerContentPlan,AnswerQuestion,AnswerSource} from '@/lib/answerContentSchema';
import {ANSWER_CONTENT_TITLE,ANSWER_STATUS,answerPlanText,answerQuestionText} from '@/lib/answerContent';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import type {HospitalPlaceReview} from '@/lib/hospitalPlace';
import ReportJumpLink from './ReportJumpLink';
import ReportItemPanels from './ReportItemPanels';
import {PagePatternGrid} from './PagePatternGuide';
import {LongReadingText} from './EvidenceFlow';

function CopyText({text,label}:{text:string;label:string}){
  return <div className="answer-copy"><CopyWork key={text} text={text} label={label}/></div>;
}

function BriefIcon({kind}:{kind:'answer'|'source'|'question'}){
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {kind==='answer'?<><path d="M3.5 5.5h17v11h-9l-5.5 4v-4H3.5z"/><path d="M7.5 9h9m-9 3h6"/></>:kind==='question'?<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></>:<><path d="M5.5 3.5h8l5 5v12h-13Z"/><path d="M13.5 4.5v5h4M9 13h6m-6 3.5h4"/></>}
  </svg>;
}

function BriefingEvidence({evidence,targetUrl,quotedAbove}:{evidence:AnswerSource[];targetUrl:string;quotedAbove:boolean}){
  const [selected,setSelected]=useState(0);
  const excerptId=useId();
  const item=evidence[selected]||evidence[0];
  if(!item)return <p className="briefing-gap">이 질문에 연결된 수집 원문이 없습니다. 게시 전에 해당 페이지의 안내와 실제 운영 조건을 대조하세요.</p>;
  const href=safeHttpUrl(item.url??targetUrl);
  return <details className="briefing-evidence" open={quotedAbove||undefined}>
    <summary className="simple-report-summary"><span><BriefIcon kind="source"/>원문 위치와 출처 <b>{evidence.length}개</b></span></summary>
    <div className="briefing-browser">
      {evidence.length>1&&<div className="briefing-source-picker" role="group" aria-label="답변 근거 선택">{evidence.map((e,i)=>
        <button type="button" key={e.id+i} aria-controls={excerptId} aria-pressed={item===e} onClick={()=>setSelected(i)}>
          <strong>근거 {i+1}</strong><span>{e.location.replace(/^보완 원문\s*·\s*/,'')||'저장된 문구'}</span>
        </button>)}</div>}
      <div id={excerptId} className="briefing-excerpt" aria-live="polite" aria-atomic="true">
        <div className="briefing-origin"><strong>{item.location||'저장된 원문'}</strong>
          {href?<EvidenceSource shown url={href} text={item.text} legacyBody={item.kind==='body'&&!item.location.startsWith('보완 원문')} locator={item.selector||item.location} metadata={item.kind==='title'||item.kind==='description'} visible={item.kind==='body'&&(item.location.startsWith('보완 원문')||!item.url||item.url===targetUrl)}/>:<small>원문 주소 미확인</small>}
        </div>
        <blockquote>{item.text}</blockquote>
        {href&&<small className="briefing-path">{new URL(href).host}{new URL(href).pathname}</small>}
      </div>
    </div>
  </details>;
}

function BriefingQuestion({q,targetUrl}:{q:AnswerQuestion;targetUrl:string}){
  const quotedAbove=!!q.draft&&q.draft===q.evidence.map(e=>e.text).join('\n');
  return <article className="answer-question">
    <div className="briefing-query"><BriefIcon kind="question"/><h4>{q.question}</h4></div>
    <div className="briefing-answer">
      <div className="briefing-answer-meta"><span><BriefIcon kind="answer"/>{quotedAbove?(q.missingFacts.length?'홈페이지 참고 문구':'홈페이지에서 확인한 문구'):q.draft?'홈페이지 원문으로 작성한 답변 초안':'운영 정보 확인 후 완성할 답변'}</span><small data-state={q.status}>{ANSWER_STATUS[q.status]}</small></div>
      {quotedAbove?<blockquote className="briefing-answer-text">{q.draft}</blockquote>:<p className="briefing-answer-text"><DraftText text={q.draft||q.template}/></p>}
      {!q.draft&&<small>[대괄호] 안은 고객에게 안내할 실제 비용·기간·조건 등으로 바꿔 쓰세요.</small>}
      <BriefingEvidence evidence={q.evidence} targetUrl={targetUrl} quotedAbove={quotedAbove}/>
      <div className="briefing-decision">
        {q.explanation&&q.explanation!==q.draft&&<div className="briefing-interpretation"><strong>답변에 담을 내용</strong><LongReadingText text={q.explanation}/></div>}
        {!!q.missingFacts.length&&<div className="briefing-review-link">
          <ReportJumpLink id={`report-question-check-${q.id}`}>게시 전 확인할 항목 {q.missingFacts.length}개</ReportJumpLink>
          <ul>{q.missingFacts.map(fact=><li key={fact}>{fact}</li>)}</ul>
        </div>}
      </div>
    </div>
  </article>;
}

function BriefingFollowup({q,index}:{q:AnswerQuestion;index:number}){
  return <><details className="briefing-details" id={`report-question-check-${q.id}`}><summary className="report-caption-fold"><span>적용 위치와 작성 순서</span><ReadingToggle variant="report"/></summary><div className="report-pair-grid briefing-steps">
      <div><strong><BriefIcon kind="source"/>적용 위치</strong><p><ReadingText>{q.placement}</ReadingText></p></div>

      {!!q.steps.length&&<div><strong><BriefIcon kind="question"/>작성 순서</strong><ol>{q.steps.map(step=><li key={step}><ReadingText mode="step">{step}</ReadingText></li>)}</ol></div>}
      {q.draft&&q.missingFacts.length>0&&<div><strong><BriefIcon kind="answer"/>추가 작성 형식</strong><p><DraftText text={q.template}/></p></div>}
    </div></details>
    <CopyText text={answerQuestionText(q)} label={'질문 '+(index+1)+' · 답변 초안 복사'}/>
  </>;
}

export default function AnswerContentPanel({plan,hasBriefing=false,opportunityFirst=false,placeReview,clinicWebAllowed=true}:{plan?:AnswerContentPlan|null;hasBriefing?:boolean;opportunityFirst?:boolean;placeReview?:HospitalPlaceReview;clinicWebAllowed?:boolean}){
  const keyword=plan?.primaryKeyword;
  return <>
    <section className="report-card answer-content briefing-panel" id="answer-content" aria-labelledby="answer-content-title">
      <header className="briefing-heading"><span className="briefing-symbol"><BriefIcon kind="answer"/></span><div>
        <h3 className="answer-header" id="answer-content-title">{ANSWER_CONTENT_TITLE}</h3><p>홈페이지에 넣을 질문과 답변 초안입니다. <ReportJumpLink id="report-view-geo-naver-briefing">네이버 AI 브리핑 분석 보기</ReportJumpLink></p>
      </div></header>
      {!plan?<><p className="briefing-unavailable">고객이 먼저 궁금해할 두 가지를 질문으로 적어 보세요. 누가 이용할 수 있고, 어떤 조건이 필요한가요?</p>
        <details className="briefing-details"><summary className="report-caption-fold"><span>콘텐츠 분석 기록</span><ReadingToggle variant="report"/></summary><div><p>이 주소의 질문·답변 분석 기록이 없습니다. 다시 진단하면 홈페이지 내용에 맞는 초안을 볼 수 있습니다.</p></div></details>
        <PagePatternGrid label="질문과 답변의 구성 예시" patterns={[{kind:'faq',title:'고객 질문',detail:'대상·범위·이용 방법'},{kind:'proof',title:'답변 근거',detail:'현재 홈페이지의 원문'},{kind:'action',title:'다음 행동',detail:'방문·문의·신청 방법'}]}/></>:<>
        {keyword?<>
          <div className="briefing-topics"><strong>질문 주제</strong><span>{keyword.term}</span>{plan.secondaryKeywords.map(k=><span key={k.term}>{k.term}</span>)}</div>
          {plan.topicScope==='mixed'&&<p className="briefing-unavailable">여러 주제를 다루는 페이지입니다. 실제 제공하는 상품이나 서비스를 대표 주제로 선택하세요.</p>}
          {plan.questions.length?<ReportItemPanels briefing id="answer-questions" label="고객 질문 선택" items={plan.questions.map((q,i)=>({
            id:q.id,label:q.question,status:{code:q.status,label:ANSWER_STATUS[q.status]},children:<BriefingQuestion key={q.id} q={q} targetUrl={plan.targetUrl}/>,followup:<BriefingFollowup key={'followup-'+q.id} q={q} index={i}/>
          }))}/>:<p className="briefing-unavailable">이 페이지에서 확인할 고객 질문이 아직 없습니다.</p>}
        </>:<p className="briefing-unavailable">수집한 내용이 부족해 페이지의 대표 주제를 정하기 어렵습니다. {opportunityFirst?'누구에게 무엇을 제공하는지 설명한 페이지의 주소를 확인하세요.':'개별 상품이나 서비스를 소개하는 페이지로 다시 진단하세요.'}</p>}
        <div className="report-pair-grid briefing-pair">
          {keyword&&<details className="briefing-details briefing-keywords"><summary className="report-caption-fold"><span>이 질문의 근거가 된 문구</span><ReadingToggle variant="report"/></summary><div>{[keyword,...plan.secondaryKeywords].map(k=>
            <section key={k.term}><h4>{k.term}</h4><p><ReadingText>{k.reason}</ReadingText></p>{k.evidence.map(e=><blockquote key={e.id}><strong>{e.location}</strong>{e.text}</blockquote>)}</section>)}</div></details>}
          <details className="briefing-details answer-scope-detail"><summary className="report-caption-fold"><span>질문 선정 방법과 분석 범위</span><ReadingToggle variant="report"/></summary><div><p className="answer-tags">{plan.mode==='ai-assisted'?'페이지 맞춤 질문':plan.mode==='limited'&&opportunityFirst?'페이지 주제 기반 가이드':'기본 질문 가이드'} · {plan.scope==='submitted-page-and-business'?'페이지·서비스 상세 기반':plan.scope==='submitted-page-and-products'?'페이지·상품 표본 기반 질문':'입력 페이지 기반'} · {hasBriefing?'브리핑 결과는 별도 집계':'실제 네이버 노출 미측정'}</p><p><ReadingText>{plan.notice}</ReadingText></p>
            {plan.mode!=='ai-assisted'&&<p>{plan.mode==='limited'?'수집한 본문이 적어 기본 질문을 보여 줍니다.':'페이지 주제에 맞춘 기본 질문입니다.'} 게시하기 전에 비용·기간 등 실제 운영 조건을 확인하세요.</p>}
          </div></details>
        </div>
        {keyword&&<footer className="briefing-footer"><ReportJumpLink id="report-site-guide">원문·링크 모음</ReportJumpLink><CopyText text={answerPlanText(plan)} label="추천 질문과 답변 개선안 전체 복사"/></footer>}
      </>}
    </section>
  </>;
}
