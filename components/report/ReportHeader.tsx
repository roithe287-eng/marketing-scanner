import {reportSiteLabel,type ReadingFocus} from '@/lib/reportReadingFocus';
import ReportJumpLink from './ReportJumpLink';
import CaptureTime from './CaptureTime';
import React, {type ReactNode} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import type {ReportInsights} from '@/lib/reportInsights';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {CompactText} from './ReportVisualSummary';
import ReportIndustryEvidence from './ReportIndustryEvidence';
import ReportOutcomeVisuals from './ReportOutcomeVisuals';
import {nonCommerceOpening} from '@/lib/reportOpening';
import {websiteDisplay} from '@/lib/websiteDisplay';
import DraftText from './DraftText';

// Keep short Korean compounds together without changing the text copied by the reader.
function HeaderSummary({text}:{text:string}){
  if(!text||text.length>220||/[\n\[\]]/.test(text)||!text.includes('·')){
    return <CompactText className="report-hero-summary" label="진단 요약 전체 읽기" text={text}/>;
  }
  const parts=text.split(/([가-힣A-Za-z]{1,8}(?:·[가-힣A-Za-z]{1,8}){1,2})/g);
  return <p className="report-compact-text report-hero-summary">
    {parts.map((part,index)=>index%2
      ?<span className="report-summary-term" key={index}>{part}</span>
      :<DraftText key={index} text={part}/>)}
  </p>;
}

export default function ReportHeader({report,data,firstTaskCount,actions,topAnchor=true,focus='general'}:{report:MarketingReport;focus?:ReadingFocus;data:ReportInsights;firstTaskCount:number;actions?:ReactNode;topAnchor?:boolean}) {
  const site=reportSiteLabel(report);
  const url=safeHttpUrl(report.url);
  const address=url?new URL(url):null;
  const display=address&&websiteDisplay(address,site,report.pageEvidence?.title,report.answerContentPlan?.primaryKeyword?.term);
  const opening=nonCommerceOpening(report);
  const pending=report.industryDecision?.status==='review'&&report.industryDecision.reason==='insufficient';
  const contextualSummary=pending&&focus==='giving'?'기부 참여에 관한 문구가 수집됐습니다. 지원을 신청하는 사람과 기부하는 사람이 각각 필요한 안내를 찾을 수 있는지 살펴보세요.':
    pending&&focus==='shop'?'여러 상품과 가격을 확인했습니다. 표시된 가격이 어떤 구성에 해당하는지, 주문 전에 배송·교환 조건을 찾을 수 있는지 살펴보세요.':undefined;
  const ring=2*Math.PI*72;
  const review=report.evidenceReview,unmeasured=review?.assessed===0,displayValue=review?review.passed:report.overallScore,displayTotal=review?review.assessed:100,ratio=displayTotal?displayValue/displayTotal:0;
  return <header className="report-hero" id={topAnchor?'report-top':'report-header'}>
    <div className="report-hero-main">
      <h1><span className="report-display-name">{site}</span> <span className="report-title-kind">마케팅 진단 리포트</span></h1>
      {url&&display&&<a className="report-domain" href={url} title={url} target="_blank" rel="noopener noreferrer"
        aria-label={`진단 대상 열기 · ${display.host}${display.suffix}`}><b>{display.host}</b><wbr/>{display.suffix}<span aria-hidden="true"> ↗</span></a>}
      {report.pageEvidence?.capturedAt&&<p className="report-origin-time"><span>홈페이지 원문 수집</span>{' '}<CaptureTime value={report.pageEvidence.capturedAt}/></p>}
      <div className="report-hero-conclusion"><strong>진단 요약</strong><HeaderSummary text={contextualSummary||opening?.summary||report.oneLineSummary}/></div>
    </div>
    {opening?<aside className="report-hero-purpose" aria-label="사이트 목적에 맞춘 분석 방향"><span>업종별 진단 범위</span><strong>{opening.purpose}</strong><dl><div><dt>주요 주제</dt><dd>{opening.topic}</dd></div>{opening.questions.length>0&&!topAnchor?<div><dt>추천 고객 질문</dt><dd><ReportJumpLink className="report-hero-jump" id="report-view-overview-questions">{opening.questions.length}개 보기</ReportJumpLink></dd></div>:<div><dt>고객의 다음 행동</dt><dd>{opening.goal}</dd></div>}</dl></aside>:unmeasured?<div className="report-hero-score"><span>HTML 기본 항목</span><strong className="report-hero-score-unmeasured">판정 보류</strong><p>이 항목을 판정할 원문이 부족합니다.{review.unknown>0?` 확인이 필요한 항목은 ${review.unknown}개입니다.`:''}</p>{!topAnchor&&<a className="work-link" href="#report-html-observations">점검한 항목과 근거 보기</a>}</div>:<div className="report-hero-score"><span>{review?'HTML 기본 항목 충족':'AI 참고 평가 · 세부 배점 미검증'}</span>
      <div className="report-score-dial" role="img" aria-label={review?`${displayTotal}개 관측 항목 중 ${displayValue}개 충족`:`AI 참고 평가 ${displayValue}점, 실측 아님`}><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="72" fill="none" stroke="#ffffff35" strokeWidth="9"/><circle cx="90" cy="90" r="72" fill="none" stroke="#80efdf" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(ring*ratio).toFixed(2)} ${ring.toFixed(2)}`} transform="rotate(-90 90 90)"/><text x="90" y="92" textAnchor="middle" fontSize="49" fontWeight="850" fill="white">{displayValue}</text><text x="90" y="125" textAnchor="middle" fontSize="16" fontWeight="650" fill="#e4edff">/ {displayTotal}{review?'항목':''}</text></svg></div>
      <p>{review&&!topAnchor?<ReportJumpLink id="report-view-overview-observations" className="hero-evidence-link">판정 근거 보기</ReportJumpLink>:review?'수집한 HTML의 기본 항목 기준':'수집한 페이지를 바탕으로 한 AI 의견'}</p>
    </div>}
    <div className="report-hero-bottom">
      <ReportIndustryEvidence report={report} focus={focus} linkToPurpose={!topAnchor}/>
      <ReportOutcomeVisuals report={report} data={data} firstTaskCount={firstTaskCount}/>
      {actions&&<div className="report-toolbar" data-hide-on-export>{actions}</div>}
    </div>
  </header>;
}
