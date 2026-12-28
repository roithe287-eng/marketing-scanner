import ReadingText from './ReadingText';
import CaptureTime from './CaptureTime';
import ReportAnchorNavigation from './ReportAnchorNavigation';
import React from 'react';
import DiagnosisIcon from './DiagnosisIcon';
import ScanNotice from '@/components/ScanNotice';
import {COLLECTION_REASONS,COMMUNITY_REVIEW_AREAS,type RestrictedWebsiteReport} from '@/lib/restrictedWebsite';

export default function RestrictedWebsiteReportView({report}:{report:RestrictedWebsiteReport}){
  const reason=COLLECTION_REASONS[report.reason];
  return <div id="report-area" className="restricted-result space-y-6 pt-8" aria-label="원문 수집 제한 안내">
    <section className="restricted-result-head jm-card p-6 md:p-10">
      <h1 className="mt-3 text-2xl font-black md:text-3xl">원문 수집이 제한되어 {report.sources.length?'공개 검색자료를 확인했습니다.':'전체 진단을 보류했습니다.'}</h1>
      <a href={report.url} target="_blank" rel="noopener noreferrer" className="restricted-page-url mt-4 block text-sm font-bold underline underline-offset-4">{report.url} ↗</a>
      <ol className="restricted-result-path" aria-label="원문 수집 상태와 다음 단계">
        <li><div><DiagnosisIcon axis="firstView"/><span>페이지 원문</span><strong>{reason}{report.httpStatus!==undefined&&<small>HTTP {report.httpStatus}</small>}</strong></div></li>
        <li><a href="#scanner-public-sources"><DiagnosisIcon axis="seo"/><span>공개 검색자료</span><strong>{report.sources.length?`같은 사이트 ${report.sources.length}건`:report.searchStatus==='unavailable'?'조회 미완료':'표시할 자료 0건'}</strong></a></li>
        <li><a href="#scanner-collection-guide"><DiagnosisIcon axis="conversionFlow"/><span>다음 단계</span><strong>{report.reason==='rate_limited'?'제한 해제 후 재진단':'수집 허용 후 재진단'}</strong></a></li>
      </ol>
      <ul className="restricted-result-terms">{['종합·SEO 점수 산정 안 함','미확인 기능 감점 안 함','정상 진단 이용 횟수 차감 안 함'].map(text=><li key={text}>{text}</li>)}</ul>
    </section>
    <section id="scanner-public-sources" className="jm-card p-6 md:p-10" aria-label="공개 검색자료">
      <h2 className="mt-2 text-xl font-black">같은 사이트의 공개 검색자료</h2>
      <p className="mt-2 text-sm leading-7 text-jm-gray">원문 미검증 · 네이버 검색에 표시된 제목과 요약입니다.</p>
      <p className="restricted-observed">수집 시각 <CaptureTime value={report.observedAt}/></p>
      {report.sources.length?<ul className="mt-6 space-y-5">{report.sources.map(source=><li key={source.url} className="border-t border-slate-200 pt-5">
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">{source.title||source.url} ↗</a>
        {source.description&&<p className="mt-2 text-sm leading-7 text-jm-gray">{source.description}</p>}
        {source.title&&source.title!==source.url&&<p className="restricted-page-url mt-2 text-sm text-jm-gray">{source.url}</p>}
      </li>)}</ul>:<p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm leading-7">{report.searchStatus==='empty'?'이번 검색 응답에는 같은 사이트의 자료가 없습니다. 사이트 전체의 색인 상태는 따로 확인하세요.':'이번에는 공개 검색자료도 가져오지 못했습니다. 사이트에서 제공하는 내용과 기능은 직접 확인하세요.'}</p>}
    </section>
    {report.communityCandidate&&<section className="jm-card p-6 md:p-10" aria-label="커뮤니티 분석 범위 안내">
      <h2 className="mt-2 text-xl font-black">커뮤니티·정보 포털 분석 범위</h2>
      <p className="mt-2 text-sm leading-7 text-jm-gray">메인 검색 요약에서 커뮤니티·포털 성격을 확인했습니다. 아래는 원문을 읽을 수 있을 때 적용할 점검 기준이며, 현재 기능의 유무는 미확인입니다.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">{COMMUNITY_REVIEW_AREAS.map((item,index)=><div key={item.title} className="rounded-xl border border-slate-200 p-5"><p className="text-xs font-bold text-jm-gray">0{index+1} · 미확인</p><h3 className="mt-2 font-bold">{item.title}</h3><p className="mt-3 text-sm leading-7 text-jm-gray"><ReadingText>{item.detail}</ReadingText></p></div>)}</div>
    </section>}
    <section id="scanner-collection-guide" className="jm-card scroll-mt-8 p-6 md:p-10">
      <h2 className="text-xl font-black">전체 진단을 진행하려면</h2>
      <ol className="restricted-next-steps"><li>{report.reason==='rate_limited'?'사이트의 요청 제한이 풀린 뒤 다시 시도하세요.':report.reason==='robots'?'운영자는 robots.txt에서 JinjjaScanner의 접근 규칙을 확인하세요.':'운영자는 호스팅 보안 설정에서 JinjjaScanner가 공개 페이지에 접근할 수 있는지 확인하세요.'}</li><li>원문 페이지가 열리면 같은 주소로 다시 진단하세요.</li></ol>
    </section>
    <ScanNotice result />
    <ReportAnchorNavigation key={report.url+report.observedAt}/>
  </div>;
}
