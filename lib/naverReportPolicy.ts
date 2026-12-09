import type {MarketingReport} from './reportSchema';

/** Ordinary Search API credentials do not license paid diagnostic processing.
 * Enable only under separate authorization covering this specific processing. */
export function naverReportSearchAllowed() {
  return process.env.NAVER_REPORT_SEARCH_AUTHORIZED === 'true' &&
    !!process.env.NAVER_CLIENT_ID && !!process.env.NAVER_CLIENT_SECRET;
}

export function discardLegacyPlace(report:MarketingReport):MarketingReport{
  if(report.siteDiagnostics?.localPlaceLookup){
    const {localPlaceLookup,...siteDiagnostics}=report.siteDiagnostics;
    report={...report,siteDiagnostics};
  }
  return report;
}
export function commercialSearchSnapshot(report:MarketingReport):MarketingReport{
  report=discardLegacyPlace(report);
  if(naverReportSearchAllowed())return report;
  const rest={...report};
  const purpose=report.sitePurpose,business=purpose?.business;
  if(purpose&&business?.documents.some(d=>d.source==='search_excerpt')){
    rest.sitePurpose={...purpose,business:{...business,documents:business.documents.filter(d=>d.source!=='search_excerpt')}};
  }
  const page=report.pageEvidence;
  if(page?.supplementalDocuments?.some(d=>d.source==='search_excerpt')){
    rest.pageEvidence={...page,supplementalDocuments:page.supplementalDocuments.filter(d=>d.source!=='search_excerpt')};
  }
  if(report.keywordRankTracking)rest.keywordRankTracking=null;
  if(report.competitorAnalysis?.research?.provider==='naver_web'){
    rest.competitorAnalysis=null;
    rest.competitorStatus={status:'unavailable',message:'외부 검색 API 기반의 비교 자료는 이 보고서에 표시하지 않습니다.'};
  }
  if(rest.productContext&&['naver_web','naver_shop'].includes(rest.productContext.discovery))delete rest.productContext;
  return rest;
}
