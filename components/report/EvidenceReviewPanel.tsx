'use client';
import ReadingText from './ReadingText';
import React from 'react';
import ReadingDisclosure from '../ReadingDisclosure';
import ReportJumpLink,{revealReportTarget} from './ReportJumpLink';
import {CompactText} from './ReportVisualSummary';
import type {EvidenceReview} from '@/lib/evidenceReview';

export default function EvidenceReviewPanel({review}:{review:EvidenceReview}) {
  const criterionId=React.useId();
  const criterionLabels={pass:'충족',warning:'보완 검토',fail:'미충족',review:'미확인'};
  return <section id="report-html-observations" className="report-card report-evidence-review" aria-label="8개 영역 근거와 측정 범위">
    <div className="report-card-heading">
      <h3>원문에서 확인한 사실과 남은 질문</h3>
      <dl className="criterion-totals">
        <div><dt>기준을 판정할 수 있는 HTML 항목</dt><dd>{review.assessed}개</dd></div>
        <div><dt>기준을 충족한 항목</dt><dd>{review.passed}개</dd></div>
        <div><dt>미확인</dt><dd>{review.unknown}개</dd></div>
      </dl>
    </div>
    {review.criteria.length>0&&<nav className="report-criterion-map" style={{'--group-columns':review.criteria.length} as React.CSSProperties} aria-label="HTML 항목별 판정 근거">
      {review.criteria.map((item,i)=><a key={item.id} href={`#${criterionId}-${i}`} data-status={item.status} aria-label={`${item.label} · ${criterionLabels[item.status]} 판정 근거 보기`}
        onClick={event=>{
          if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
          if(revealReportTarget(`${criterionId}-${i}`))event.preventDefault();
        }}>
        <strong>{item.label}</strong><span>{criterionLabels[item.status]}</span>
      </a>)}
    </nav>}
    {review.axes.length > 0 && <div className="report-evidence-overview">
      <div className="report-evidence-columns" aria-hidden="true"><span>진단 영역</span><span>담당자가 추가로 확인할 점</span></div>
      <ul role="list" aria-label="영역별로 다음에 확인할 내용">
        {review.axes.map(axis => <li key={axis.key} className="report-evidence-row">
          <div className="report-evidence-topic">
            <h4>{axis.label}</h4>
            <span className="report-pill">{axis.status === 'unmeasured' ? '미측정' : '원문 관측·검토'}</span>
          </div>
          <div className="report-evidence-next">
            <strong className="report-evidence-next-label">담당자가 추가로 확인할 점</strong>
            <CompactText text={axis.nextStep}/>
            <ReadingDisclosure title={`${axis.label} 관측 근거`} className="report-supporting-detail">
              <CompactText text={axis.evidence} verbatim/>
            </ReadingDisclosure>
          </div>
        </li>)}
      </ul>
    </div>}
    <ReadingDisclosure title={`HTML 항목 충족률의 산식과 원문 근거 · ${review.criteria.length}개`} className="report-supporting-detail">
      <p className="report-note"><ReadingText>{review.note}</ReadingText></p>
      <p className="report-note">수집 시각(한국시간) {Number.isFinite(Date.parse(review.capturedAt))?<time dateTime={review.capturedAt}>{new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(review.capturedAt))}</time>:'기록 없음'}</p>
      <p className="report-note"><ReportJumpLink id="report-site-guide">원문·링크 모음</ReportJumpLink></p>
      <div className="report-evidence-criteria">
        {review.criteria.map((criterion,i) => <article key={criterion.id} id={`${criterionId}-${i}`}>
          <h4>{criterion.label} · {criterionLabels[criterion.status]}</h4>
          <dl className="criterion-basis"><div><dt>판정 기준</dt><dd><ReadingText>{criterion.rule}</ReadingText></dd></div><div><dt>수집한 HTML에서 확인한 값</dt><dd>{criterion.evidence}</dd></div></dl>
        </article>)}
      </div>
    </ReadingDisclosure>
  </section>;
}
