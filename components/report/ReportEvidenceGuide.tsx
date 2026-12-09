import React from "react";
import ReportJumpLink from './ReportJumpLink';
import type {MarketingReport} from '@/lib/reportSchema';

function warningReference(report:MarketingReport,field:string) {
  const match=field.match(/^(criticalIssues|quickWinsDetailed)\.(\d+)(?:\.|$)/);
  if(!match)return {label:field==='productContext'?'상품·구매 화면의 수집 범위':'기타 원문 대조 항목'};
  const index=Number(match[2]);
  const issue=match[1]==='criticalIssues';
  const row=issue?report.criticalIssues[index]:report.quickWinsDetailed?.[index];
  return {
    label:row?.title||`${issue?'핵심 이슈':'빠른 개선'} ${index+1}`,
    target:row?`${issue?'report-issue':'report-quick-win'}-${index}`:undefined,
  };
}

type WarningReference={label:string;target?:string;count:number};
function groupWarnings(report:MarketingReport){
  const groups=new Map<string,Map<string,WarningReference>>();
  for(const warning of report.integrity?.warnings||[]){
    const references=groups.get(warning.message)??new Map<string,WarningReference>();
    groups.set(warning.message,references);
    const reference=warningReference(report,warning.field);
    const key=reference.target||warning.field;
    const existing=references.get(key);
    if(existing)existing.count++;
    else references.set(key,{...reference,count:1});
  }
  return groups;
}

export default function ReportEvidenceGuide({report}:{report:MarketingReport}) {
  const warnings=report.integrity?.warnings||[];
  if(report.integrity&&!warnings.length)return null;
  return <aside className="report-evidence-guide" aria-label="원문 재확인 항목">
    <details open className="report-evidence-details">
      <summary className="simple-report-summary"><span>{warnings.length?`원문 재확인 · ${warnings.length}개`:'원문 대조 기록 없음'}</span></summary>
      {!report.integrity&&<p>이 저장 결과에는 원문 대조 기록이 없습니다. 현재 페이지를 다시 진단해 근거를 확인하세요.</p>}
      {!!warnings.length&&<div className="evidence-reasons">{Array.from(groupWarnings(report),([message,refs])=>
        <section className="evidence-reason" key={message}><p>{message}</p><ul>
          {Array.from(refs,([key,ref])=><li key={key}>
            {ref.target?<ReportJumpLink id={ref.target} ariaLabel={ref.label+' 원문을 확인할 항목 보기'}>{ref.label}{ref.count>1&&<small>{ref.count}건</small>}</ReportJumpLink>
              :<span>{ref.label}{ref.count>1&&<small>{ref.count}건</small>}</span>}
          </li>)}
        </ul></section>)}</div>}
    </details>
  </aside>;
}
