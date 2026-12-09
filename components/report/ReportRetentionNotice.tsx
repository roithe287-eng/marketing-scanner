import type {MarketingReport} from '@/lib/reportSchema';
import {reportExpiry,retentionTime} from '@/lib/reportRetention';
export default function ReportRetentionNotice({report}:{report:MarketingReport}) {
 const expiry=reportExpiry(report);
 return <aside className="report-retention-note" aria-label="보고서 보관 기간">
  <strong>{expiry?`열람 종료 · ${retentionTime(expiry)}`:'결과 보관은 최대 7일'}</strong>
  <p>만료되면 공유 링크가 닫히고 보관된 보고서가 삭제됩니다. 계속 보려면 만료 전에 PDF를 저장하세요.</p>
 </aside>;
}
