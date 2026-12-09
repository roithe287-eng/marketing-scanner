import type {MarketingReport} from './reportSchema';
/** Service policy for saved diagnostic reports; not a statutory retention period. */
export const REPORT_RETENTION_DAYS = 7;
export const REPORT_RETENTION_SECONDS = REPORT_RETENTION_DAYS * 86400;
export const REPORT_RETENTION_NOTE = '공유 보고서는 최초 보관 후 최대 7일간 열람할 수 있습니다. 만료되면 공유 링크가 닫히고 보관된 보고서가 삭제됩니다.';
export function retentionTime(value:number) {
  return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(value))+' (한국시간)';
}
export function reportExpiry(report:Pick<MarketingReport,'sharedRetention'|'diagnosisBaseline'|'geoBaseline'>){
  const deadlines=[report.sharedRetention?.expiresAt,report.diagnosisBaseline?.expiresAt,report.geoBaseline?.expiresAt]
    .filter((value):value is number=>typeof value==='number'&&Number.isFinite(value));
  return deadlines.length?Math.min(...deadlines):null;
}
