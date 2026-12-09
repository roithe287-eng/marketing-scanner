import React from 'react';
import {COLLECTION_REASONS, type RestrictedWebsiteReport} from '@/lib/restrictedWebsite';

type Props = {
  loading: boolean;
  error: string | null;
  restrictedReport: RestrictedWebsiteReport | null;
  hasPreviousResult: boolean;
  previousUrl?: string;
  submittedUrl?: string;
};

export default function ScanFeedback({loading, error, restrictedReport, hasPreviousResult, submittedUrl, previousUrl}: Props) {
  if (loading) {
    return <div className="scanner-scan-feedback scanner-scan-feedback--loading" role="status">
      <span className="scanner-scan-spinner animate-spin" aria-hidden="true" />
      <div>
        <p className="scanner-scan-title">사이트 원문을 확인하고 있습니다</p>
        <p>제목·본문·링크를 읽어 진단 결과를 정리하고 있습니다.</p>
        {submittedUrl&&<p className="scanner-feedback-url">진단 중인 주소 <b>{submittedUrl}</b></p>}
      </div>
    </div>;
  }

  if (error) {
    return <div className="scanner-scan-feedback scanner-scan-feedback--notice" role="alert">
      <p className="scanner-scan-title">{hasPreviousResult ? '새 진단을 완료하지 못했습니다' : '분석을 완료하지 못했습니다'}</p>
      <p>{error}</p>
      {submittedUrl&&<p className="scanner-feedback-url">요청한 주소 <b>{submittedUrl}</b></p>}
      {hasPreviousResult && previousUrl && <p className="scanner-feedback-url">현재 화면에 남아 있는 보고서 <b>{previousUrl}</b></p>}
    </div>;
  }

  if (!restrictedReport) return null;

  return <div className="scanner-scan-feedback scanner-scan-feedback--notice">
    <div role="status">
      <p className="scanner-scan-title">사이트 원문을 읽을 수 없습니다</p>
      <p>수집 제한 사유 · {COLLECTION_REASONS[restrictedReport.reason]}</p>
      {restrictedReport.sources.length > 0 && <p>참고할 공개 검색자료 {restrictedReport.sources.length}건을 찾았습니다.</p>}
    </div>
    <div className="scanner-scan-actions">
      <a href="#report-area">확인한 자료와 수집이 제한된 이유</a>
      <a href="#scanner-collection-guide">{restrictedReport.reason === 'rate_limited' ? '다시 진단할 때 확인할 점' : '사이트의 수집 허용 방법'}</a>
    </div>
  </div>;
}
