import ReadingText from './ReadingText';
import React from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {describeCoverageWarning} from '@/lib/reportCoverage';
import ReportJumpLink from './ReportJumpLink';

export default function ReportCoverageWarnings({warnings}:{warnings:MarketingReport['analysisWarnings']}) {
  if(!warnings?.length)return null;
  return <section className="report-card report-coverage-warnings" aria-labelledby="report-coverage-warnings-heading">
    <h3 id="report-coverage-warnings-heading">이번 진단에서 확인이 제한된 항목</h3>
    <p className="report-note">{warnings.length}개 항목은 자료가 부족해 판단을 보류했습니다.</p>
    <ul>{warnings.map((warning,i)=>{
      const entry=describeCoverageWarning(warning);
      return <li key={`${warning.key}-${i}`}>
        <div className="report-coverage-row-heading"><h4>{entry.title}</h4><span className="report-pill warning">{entry.status}</span></div>
        {entry.observation&&<p className="report-note">{entry.observation}</p>}
        <dl className="report-pair-grid"><div><dt>결과에 미치는 영향</dt><dd><ReadingText>{entry.impact}</ReadingText></dd></div><div><dt>다음 확인 방법</dt><dd><ReadingText>{entry.guide}</ReadingText></dd></div></dl>
        {entry.target&&<ReportJumpLink id={entry.target}>{entry.title} 점검 결과 열기</ReportJumpLink>}
      </li>;
    })}</ul>
  </section>;
}
