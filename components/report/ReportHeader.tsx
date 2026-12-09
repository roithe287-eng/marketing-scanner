import CaptureTime from './CaptureTime';
import React, {type ReactNode} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import type {ReportInsights} from '@/lib/reportInsights';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {CompactText} from './ReportVisualSummary';
import ReportIndustryEvidence from './ReportIndustryEvidence';
import ReportOutcomeVisuals from './ReportOutcomeVisuals';
import {nonCommerceOpening} from '@/lib/reportOpening';

export default function ReportHeader({report,data,firstTaskCount,actions,topAnchor=true}:{report:MarketingReport;data:ReportInsights;firstTaskCount:number;actions?:ReactNode;topAnchor?:boolean}) {
  const site=report.meta?.siteName||report.meta?.domain||report.url.replace(/^https?:\/\//,'').replace(/\/$/,'');
  const url=safeHttpUrl(report.url);
  const address=url?new URL(url):null;
  const opening=nonCommerceOpening(report);
  const ring=2*Math.PI*72;
  const review=report.evidenceReview,unmeasured=review?.assessed===0,displayValue=review?review.passed:report.overallScore,displayTotal=review?review.assessed:100,ratio=displayTotal?displayValue/displayTotal:0;
  return <header className="report-hero" id={topAnchor?'report-top':'report-header'}>
    <div className="report-hero-main"><h1>{site}<span className="report-title-kind">마케팅 진단 리포트</span></h1>{url&&address&&<a className="report-domain" href={url} target="_blank" rel="noopener noreferrer" aria-label={`진단 대상 열기 · ${url}`}><b>{address.host}</b><wbr/>{address.pathname+address.search+address.hash}<span aria-hidden="true"> ↗</span></a>}{report.pageEvidence?.capturedAt&&<p className="report-origin-time">홈페이지 원문 수집 · <CaptureTime value={report.pageEvidence.capturedAt}/></p>}<div className="report-hero-conclusion"><strong>진단 한눈에 보기</strong><CompactText className="report-hero-summary" label="진단 요약 전체 읽기" text={opening?.summary||report.oneLineSummary}/></div></div>
    {opening?<aside className="report-hero-purpose" aria-label="사이트 목적에 맞춘 분석 방향"><span>업종별 진단 범위</span><strong>{opening.purpose}</strong><dl><div><dt>고객이 궁금해할 주제</dt><dd>{opening.topic}</dd></div><div><dt>고객의 다음 행동</dt><dd>{opening.goal}</dd></div></dl></aside>:unmeasured?<div className="report-hero-score"><span>HTML 기본 항목</span><strong className="report-hero-score-unmeasured">판정 보류</strong><p>이 항목을 판정할 원문이 부족합니다.{review.unknown>0?` 확인이 필요한 항목은 ${review.unknown}개입니다.`:''}</p>{!topAnchor&&<a className="work-link" href="#report-html-observations">점검한 항목과 근거 보기</a>}</div>:<div className="report-hero-score"><span>{review?'HTML 기본 항목 충족':'AI 참고 평가 · 세부 배점 미검증'}</span>
      <div className="report-score-dial" role="img" aria-label={review?`${displayTotal}개 관측 항목 중 ${displayValue}개 충족`:`AI 참고 평가 ${displayValue}점, 실측 아님`}><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="72" fill="none" stroke="#ffffff35" strokeWidth="9"/><circle cx="90" cy="90" r="72" fill="none" stroke="#e6f47b" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(ring*ratio).toFixed(2)} ${ring.toFixed(2)}`} transform="rotate(-90 90 90)"/><text x="90" y="92" textAnchor="middle" fontSize="49" fontWeight="850" fill="white">{displayValue}</text><text x="90" y="125" textAnchor="middle" fontSize="16" fontWeight="650" fill="#e4edff">/ {displayTotal}{review?'항목':''}</text></svg></div>
      <p>{review?'아래 근거에서 판정 기준과 계산 방법 보기':'수집한 페이지를 바탕으로 한 AI 의견'}</p>
    </div>}
    <div className="report-hero-bottom">
      <ReportIndustryEvidence report={report} linkToPurpose={!topAnchor}/>
      <ReportOutcomeVisuals report={report} data={data} firstTaskCount={firstTaskCount}/>
      {actions&&<div className="report-toolbar" data-hide-on-export>{actions}</div>}
    </div>
  </header>;
}
