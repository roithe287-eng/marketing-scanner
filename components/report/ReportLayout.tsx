"use client";
import {briefingSummary} from '@/lib/naverBriefingReview';
import NaverBriefingPanel from './NaverBriefingPanel';
import {TrafficCheck} from './ObservationChecks';
import {FactReview,GapReview} from './CitationReview';
import LiveReportTools from './LiveReportTools';
import ReportReadingMap from './ReportReadingMap';
import ReportNameAccent from './ReportNameAccent';
import {reportSiteLabel,readingFocus} from '@/lib/reportReadingFocus';
import ReportAnchorNavigation from './ReportAnchorNavigation';
import {groupIssues} from '@/lib/issueReading';
import {SourceContext} from './EvidenceSource';
import ReadingDisclosure from '../ReadingDisclosure';
import {ReportPageModels} from './PageModelGraphic';
import {SiteGuideProvider,SiteGuidebookOverview} from './SiteGuidebook';
import PlatformApplicationPanel from './PlatformApplicationPanel';
import CompetitorLandscape,{ProductCollection} from './CompetitorLandscape';
import {ReportWorkspace,ReportNavigation,ReportSections} from './ReportWorkspace';
import ReportJumpLink from './ReportJumpLink';
import SiteContentOverview from './SiteContentOverview';
import ReportFollowUp,{type FollowUpAccess,type FollowUpHandle} from './ReportFollowUp';
import ReportHeader from './ReportHeader';
import ReportRetentionNotice from './ReportRetentionNotice';
import {reportExpiry} from '@/lib/reportRetention';
import ReportEvidenceGuide from './ReportEvidenceGuide';
import ReportCoverageWarnings from './ReportCoverageWarnings';
import WebsitePurposePanel from './WebsitePurposePanel';
import {WigPurchaseJourney} from './WigReportPanels';
import CompetitorUrlPanel from './CompetitorUrlPanel';
import NonCommerceSectorPanel from './NonCommerceSectorPanel';
import {showProductCollection} from '@/lib/websitePurpose';
import AnswerContentPanel from './AnswerContentPanel';
import ServiceStrategyPanel from './ServiceStrategyPanel';
import NonCommerceBriefingPanel from './NonCommerceBriefingPanel';
import LogisticsBriefingPanel from './LogisticsBriefingPanel';
import {buildHospitalPlaceReview} from '@/lib/hospitalPlace';
import {buildLocalPlaceReview} from '@/lib/localPlaceReview';
import LocalPlacePanel from './LocalPlacePanel';
import LocalPriorityPanel from './LocalPriorityPanel';
import {buildLocalPriority} from '@/lib/localPriority';
import {TodayWork,PageEditPreview,PageWorkMap,ExecutionBoard} from './ExecutionWorkflow';
import {buildExecutionPlan,buildPageEdits} from '@/lib/reportExecution';
import {buildSourceLibrary,buildContentFacets} from '@/lib/reportContent';
import {buildSectionBriefs} from '@/lib/reportSectionBriefs';
import {reportReadingFacts} from '@/lib/reportReadingFacts';
import StrategyReadingTools from './StrategyReadingTools';
import {buildReportDiagrams} from '@/lib/reportDiagrams';
import {reportReviewChecks} from '@/lib/reportReviewChecks';
import {reportGoal} from '@/lib/reportGoal';
import ReportSectionFinder from './ReportSectionFinder';
import {ReportReadingKey} from './ReportSectionDiagram';
import React,{useEffect,useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {reportForPresentation} from '@/lib/reportPresentation';
import {buildReportInsights} from '@/lib/reportInsights';
import {CollectionCoverage,ConversionPath,AnswerPageMap,BrandReview,SourceDirectory,MessageMap} from './InsightPanels';
import ScoreRadar from '@/components/ScoreRadar';
import ReportFirstAction from './ReportFirstAction';
import {needsVerification} from '@/lib/reportNextAction';
import EvidenceReviewPanel from './EvidenceReviewPanel';
import KeywordWorkspace from './KeywordWorkspace';
import DiagnosisCard from '@/components/DiagnosisCard';
import PriorityMatrix from '@/components/PriorityMatrix';
import FinalCTA from '@/components/FinalCTA';
import CompetitorComparison from '@/components/CompetitorComparison';
import CompetitorStatusNotice from '@/components/CompetitorStatusNotice';
import DiagnosisChecklist from '@/components/DiagnosisChecklist';
import QuickWinsFlow from '@/components/QuickWinsFlow';
import CopyImprovement from '@/components/CopyImprovement';
import DiscoverabilityPanel from '@/components/DiscoverabilityPanel';
import LlmCitationCard,{CitationActionPlan} from '@/components/LlmCitationCard';
import GeoIntroduction from '@/components/GeoIntroduction';
import GeoFocusPanel from '@/components/GeoFocusPanel';
import AdWasteCalculator from '@/components/AdWasteCalculator';
import NaverOptimizationPanel from './NaverOptimizationPanel';
import OfficialSeoPanel from './OfficialSeoPanel';
import SiteDiagnosticsPanel from './SiteDiagnosticsPanel';
import {ProductOfferAuditCard} from './SearchAuditCards';
import BacklinkEvidencePanel from './BacklinkEvidencePanel';
import SearchConsoleEvidencePanel from './SearchConsoleEvidencePanel';
import MedicalAuditPanel from './MedicalAuditPanel';
import KeywordRankCard from '@/components/KeywordRankCard';
import IndustryBenchmarkCard from '@/components/IndustryBenchmarkCard';
import Disclaimer from '@/components/Disclaimer';
import GrowthPlanPanel from './GrowthPlanPanel';
import {reportNotes} from '@/lib/reportCompany';
import GrowthKpiPanel from './GrowthKpiPanel';
import {REPORT_CHAPTERS as chapters,ReportChapter as Chapter,ExpandableReport,ExpandReportButton} from './ReportChapter';
export default function ReportLayout({report:storedReport,interactive=false,followUpAccess,actions,allowAiBrief=false,canDeepDive=false,clinicWebAllowed=true,searchEvidenceAllowed=false,competitorLoading=false,onRetry}:{report:MarketingReport;interactive?:boolean;followUpAccess?:FollowUpAccess;actions?:React.ReactNode;allowAiBrief?:boolean;canDeepDive?:boolean;clinicWebAllowed?:boolean;searchEvidenceAllowed?:boolean;competitorLoading?:boolean;onRetry?:()=>void}) {
  const report=useMemo(()=>reportForPresentation(storedReport),[storedReport]);
  const followUp=React.useRef<FollowUpHandle>(null);
  const expiry=reportExpiry(report);
  const [expired,setExpired]=useState(false);
  useEffect(()=>{
    const check=()=>setExpired(expiry!==null&&Date.now()>=expiry);
    check();if(expiry===null)return;
    const timer=setTimeout(check,Math.max(0,expiry-Date.now()));
    window.addEventListener('pageshow',check);document.addEventListener('visibilitychange',check);
    return()=>{clearTimeout(timer);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check);};
  },[expiry]);
  const data=useMemo(()=>buildReportInsights(report),[report]);
  const placeReview=useMemo(()=>buildHospitalPlaceReview(report.siteDiagnostics),[report.siteDiagnostics]);
  const localPlaceReview=useMemo(()=>buildLocalPlaceReview(report.siteDiagnostics),[report.siteDiagnostics]);
  const localPriority=useMemo(()=>buildLocalPriority(report,localPlaceReview,placeReview),[report,localPlaceReview,placeReview]);
  const sources=useMemo(()=>buildSourceLibrary(report),[report]);
  const siteLabel=useMemo(()=>reportSiteLabel(report),[report]);
  const focus=useMemo(()=>readingFocus(report,sources),[report,sources]);
  const facets=useMemo(()=>buildContentFacets(sources,focus),[sources,focus]);
  const execution=useMemo(()=>buildExecutionPlan(report,data),[report,data]);
  const diagrams=useMemo(()=>buildReportDiagrams(report,data,sources,execution),[report,data,sources,execution]);
  const briefs=useMemo(()=>buildSectionBriefs(report,data,sources),[report,data,sources]);
  const facts=useMemo(()=>reportReadingFacts(report,data),[report,data]);
  const pageEdits=useMemo(()=>buildPageEdits(report),[report]);
  const issues=useMemo(()=>groupIssues(report.criticalIssues),[report]);
  const issueTasks=new Map(execution.tasks.filter(task=>task.group==='핵심 개선').map(task=>[task.id,task.anchor]));
  const notes=reportNotes(report,data,siteLabel,execution.first[0]?.title);
  const searchTarget=report.pageEvidence?.finalUrl||report.url;
  const productPages=report.siteDiagnostics?.pages.filter(page=>page.productOffer).slice(0,3)||[];
  if(expired)return <section className="report-card" role="status"><h2 className="text-xl font-bold">보고서 보관 기간이 만료되었습니다</h2><p className="mt-3">새 진단으로 현재 상태를 확인해 주세요.</p><a className="jm-button mt-4" href="/">새로 진단하기</a></section>;
  const wigPurpose=report.sitePurpose?.business?.id==='hairpieces_wigs'?report.sitePurpose:undefined;
  const competition=report.competitorAnalysis;
  const detailedMap=competition?.research?.provider==='naver_web'&&data.competitorCount>0;
  const verifiedUrlView=!!report.industryDecision||competition?.research?.provider==='public_web'||competition?.research?.provider==='official_wig_stores'||!!competition?.competitors.some(candidate=>candidate.sourceExcerpt);
  const productContextInScope=showProductCollection(report.sitePurpose)?report.productContext||undefined:undefined;
  const scope=<>
    <ReportCoverageWarnings warnings={report.analysisWarnings}/>
    <ReportEvidenceGuide report={report}/>
    {report.sitePurpose&&<ReadingDisclosure defaultOpen title="페이지 목적별 상세 점검" preview="대상·제공 범위·다음 행동의 근거"><WebsitePurposePanel purpose={report.sitePurpose} facets={focus==='general'?undefined:facets}/></ReadingDisclosure>}
    <ReadingDisclosure title="수집 근거와 측정 범위" preview="관측값과 실제 화면 확인 항목"><CollectionCoverage data={data}/></ReadingDisclosure>
    {productContextInScope&&<section id="report-scope-product-originals" className="report-card" aria-label="상품 정보 보완"><h3>공개 경로에서 확인한 상품 정보</h3><ProductCollection context={productContextInScope}/></section>}
  </>;
  return <SourceContext.Provider value={sources}><SiteGuideProvider report={report}><ReportWorkspace key={`${report.url}:${report.pageEvidence?.capturedAt||'legacy'}`}><ReportPageModels><ExpandableReport>
    <ReportReadingMap report={report} checks={reportReviewChecks(report,data,execution.first.length,pageEdits,competitorLoading)}/>
    <div className="report-opening-radar" id="report-top">
      <ReportFirstAction siteName={siteLabel} task={execution.first[0]} unmeasured={report.evidenceReview?.assessed===0}
        verify={!!execution.first[0]&&needsVerification(execution.first[0])}/>
      <nav className="report-opening-links" aria-label="보고서 빠른 이동" data-hide-on-export>
        <ReportJumpLink id="report-header">진단 요약</ReportJumpLink>
        {interactive&&<ReportJumpLink id="report-tools">진단 도구</ReportJumpLink>}
        <ReportJumpLink id="report-toc">전체 목차</ReportJumpLink>
      </nav>
      <ScoreRadar diagnosis={report.diagnosis} plan={execution} review={report.evidenceReview} featured siteName={siteLabel}/>
    </div>
    <ReportHeader report={report} focus={focus} data={data} firstTaskCount={execution.first.length} actions={actions} topAnchor={false}/>
    {interactive&&<LiveReportTools report={report}/>}
    {(followUpAccess||allowAiBrief)&&<ReportFollowUp canRead={allowAiBrief&&canDeepDive} ref={followUp} report={storedReport} access={followUpAccess} plan={execution} edits={pageEdits} pending={competitorLoading}/>}
    <ReportNavigation chapters={chapters}/>
    <div className="report-reading-tools"><ReportReadingKey/><ExpandReportButton/><ReportSectionFinder report={report}/></div>
    <Chapter id="overview" number="01" title="핵심 요약" note={notes.overview}>
      <ReportSections chapter="overview" diagrams={diagrams} briefs={briefs} facts={facts} items={[
        {id:'overview-priority',defaultOpen:true,label:'우선 할 일',children:<TodayWork plan={execution} onRequest={followUpAccess ? id=>followUp.current?.openTask(id) : undefined} reportUrl={allowAiBrief?report.url:undefined}/>},
        {id:'overview-main',label:'홈페이지 내용',defaultOpen:!!wigPurpose,embedded:!!wigPurpose,children:<>{wigPurpose&&<WigPurchaseJourney purpose={wigPurpose}/>}<SiteContentOverview report={report} sources={sources} content={facets}/></>},
        ...(report.serviceStrategy?[{id:'overview-services',label:report.serviceStrategy.industry==='noncommerce'?'고객의 선택 기준':'서비스·고객별 전략',children:<ServiceStrategyPanel embedded plan={report.serviceStrategy} view="segments" purpose={report.sitePurpose}/>}]:[]),
        {id:'overview-questions',leading:localPriority&&<LocalPriorityPanel brief={localPriority}/>,label:placeReview||localPlaceReview?'방문·예약과 고객 질문':'고객 질문·답변',children:<>{localPlaceReview&&<LocalPlacePanel key={localPlaceReview.page.url} review={localPlaceReview}/>}<AnswerContentPanel hasBriefing={!!briefingSummary(report)} plan={report.answerContentPlan} opportunityFirst placeReview={placeReview} clinicWebAllowed={clinicWebAllowed}/></>},
        ...(report.sitePurpose?.sector||report.siteDiagnostics?.medicalAudit?[{id:'overview-sector',label:'업종별 확인',children:<>{report.sitePurpose&&<NonCommerceSectorPanel purpose={report.sitePurpose}/>}<MedicalAuditPanel audit={report.siteDiagnostics?.medicalAudit}/></>}]:[]),
        {id:'overview-observations',label:'영역별 근거',children:<>{report.evidenceReview&&<EvidenceReviewPanel review={report.evidenceReview}/>}<ConversionPath data={data}/></>},
      ]}/>
    </Chapter>
    <Chapter id="geo" number="02" title="AI 답변과 출처" note={notes.geo}>
      <ReportSections chapter="geo" diagrams={diagrams} briefs={briefs} facts={facts} items={[
        {id:'geo-naver-briefing',label:'네이버 AI 브리핑',children:<NaverBriefingPanel report={report}/>},
        ...(report.serviceStrategy?.briefing?[{id:'geo-logistics-briefing',label:'네이버 AI 브리핑 대응',children:<LogisticsBriefingPanel plan={report.serviceStrategy.briefing}/>}]:[]),
        ...(report.serviceStrategy?.briefingPlan?[{id:'geo-noncommerce-briefing',label:'업종별 AI 브리핑 대응',children:<NonCommerceBriefingPanel plan={report.serviceStrategy.briefingPlan}/>}]:[]),
        {id:'geo-observations',label:'OpenAI API 답변',children:report.llmCitationTest?.results.some(row=>row.engine==='chatgpt')
          ?<LlmCitationCard citation={report.llmCitationTest} showActionPlan={false}/>
          :<p className="report-empty">저장된 답변이 없습니다.</p>},
        {id:'geo-questions',label:'답변을 올릴 페이지',children:<><GapReview report={report}/><AnswerPageMap data={data} linkToObservations/></>},
        {id:'geo-brand',label:'우리 정보와 대조',children:<><FactReview key={report.url+report.llmCitationTest?.measuredAt} report={report}/><BrandReview data={data} linkToObservations/></>},
        {id:'geo-sources',label:'AI 인용 출처',children:<SourceDirectory data={data} linkToObservations/>},
        {id:'geo-readiness',label:'페이지 정보 준비도',children:<>{report.discoverability?<DiscoverabilityPanel discoverability={report.discoverability} observedOnly={!!report.evidenceReview}/>:<p className="report-empty">저장된 콘텐츠 준비도 점검이 없습니다.</p>}<GeoIntroduction/></>},
      ]}/>
    </Chapter>
    <Chapter id="search" number="03" title="검색·홈페이지" note={notes.search}>
      <ReportSections chapter="search" diagrams={diagrams} briefs={briefs} facts={facts} items={[
        {id:'search-platforms',label:'플랫폼별 적용',children:<PlatformApplicationPanel report={report}/>},
        {id:'search-edits',label:'페이지 문구 수정',children:<PageEditPreview key={`edits:${report.url}:${report.pageEvidence?.capturedAt||'legacy'}`} report={report}/>},
        {id:'search-sources',label:'원문·링크',children:<><SiteGuidebookOverview report={report} sources={sources}/>{searchEvidenceAllowed&&<BacklinkEvidencePanel target={searchTarget} brand={report.meta?.siteName||''}/>}</>},
        {id:'search-keywords',label:'키워드',children:<><KeywordWorkspace key={`${report.url}:${report.pageEvidence?.capturedAt||'legacy'}`} report={report} data={data}/>{report.keywordRankTracking&&<KeywordRankCard tracking={report.keywordRankTracking}/>}<SearchConsoleEvidencePanel target={searchTarget}/>{allowAiBrief&&<TrafficCheck key={searchTarget+report.llmCitationTest?.measuredAt} report={report}/>}</>},
        ...(report.serviceStrategy?[{id:'search-intents',label:'검색어와 연결할 페이지',children:<ServiceStrategyPanel embedded plan={report.serviceStrategy} view="search" purpose={report.sitePurpose}/>}]:[]),
        {id:'search-naver',label:'네이버 운영 점검',children:<NaverOptimizationPanel optimization={report.naverOptimization} targetUrl={report.url}/>},
        {id:'search-official',label:'검색엔진별 기준',children:<><OfficialSeoPanel audit={report.officialSeoAudit} targetUrl={report.url}/>{productPages.map(page=><ProductOfferAuditCard canRead={allowAiBrief&&canDeepDive} key={page.url} audit={page.productOffer} url={page.url}/>)}</>},
        {id:'search-technical',label:'페이지·기술 점검',children:<SiteDiagnosticsPanel audit={report.siteDiagnostics}/>},
        {id:'search-scope',label:'수집·분석 범위',children:scope},
        ...(report.checklist?.length?[{id:'search-checklist',label:'기본 체크리스트',children:<DiagnosisChecklist checklist={report.checklist} issues={report.criticalIssues}/>}]:[]),
      ]}/>
    </Chapter>
    <Chapter id="competition" number="04" title="경쟁사 비교" note={notes.competition}>
      <ReportSections chapter="competition" diagrams={diagrams} briefs={briefs} facts={facts} items={[
        {id:'competition-map',label:wigPurpose?'가발·헤어피스 경쟁사':'경쟁사 URL과 선정 근거',defaultOpen:!!wigPurpose||verifiedUrlView,embedded:verifiedUrlView,children:<>
          {(competitorLoading||report.competitorStatus?.status==='pending')&&<p className="report-empty" role="status">후보 URL에서 같은 상품·서비스를 제공하는지 확인하고 있습니다.</p>}
          <CompetitorStatusNotice report={report} onRetry={onRetry} candidateDetailsAvailable={!!competition}/>
          {competition&&<CompetitorUrlPanel analysis={competition} linkToDetails={data.competitorCount>0}/>}
          {detailedMap&&<ReadingDisclosure title="제목·메타 설명 비교 지도"><CompetitorLandscape report={report} productContextInScope={productContextInScope} linkToCandidateCards/></ReadingDisclosure>}
        </>},
        {id:'competition-messages',label:'제목·설명 표현 비교',children:<MessageMap data={data}/>},
        ...(report.competitorAnalysis&&data.competitorCount>0?[{id:'competition-pages',label:'후보별 페이지 자료',children:<CompetitorComparison canDeepDive={canDeepDive} competitorAnalysis={report.competitorAnalysis} ourUrl={report.url} ourTitle={report.meta?.siteName||report.meta?.ogTitle}/>}]:[]),
        ...(!report.evidenceReview&&report.industryBenchmark?[{id:'competition-benchmark',label:'업종 표본',children:<IndustryBenchmarkCard benchmark={report.industryBenchmark}/>}]:[]),
      ]}/>
    </Chapter>
    <Chapter id="actions" number="05" title="실행 계획" note={notes.actions}>
      <ReportSections chapter="actions" diagrams={diagrams} briefs={briefs} facts={facts} items={[
        {id:'actions-issues',label:'핵심 이슈',children:report.criticalIssues.length?<><StrategyReadingTools scopeId="report-issue-list"/><div className="report-stack" id="report-issue-list">{issues.map(({issue,index,aliases},order)=><DiagnosisCard fold={issues.length>1} issue={issue} index={index} number={order+1} aliases={aliases} taskAnchor={issueTasks.get(`critical-${index}`)} key={`${issue.title}-${index}`}/>)}</div></>:<p className="report-empty">저장된 핵심 이슈가 없습니다. ‘영역별 근거’에서 실제 수집 범위를 확인할 수 있습니다.</p>},
        {id:'actions-board',label:'담당자별 작업',children:<><ExecutionBoard report={report} plan={execution} linkIssueDetails/><PageWorkMap plan={execution}/></>},
        ...(report.serviceStrategy?[{id:'actions-acquisition',label:'광고·콘텐츠 실행',children:<ServiceStrategyPanel embedded plan={report.serviceStrategy} view="acquisition" allowAiBrief={allowAiBrief}/>},{id:'actions-conversion',label:report.serviceStrategy.industry==='noncommerce'?'완료 기준과 측정':'상담 전환·검증',children:<ServiceStrategyPanel embedded plan={report.serviceStrategy} view="conversion" allowAiBrief={allowAiBrief}/>}]:[]),
        {id:'actions-guide',label:'검색·AI 작업 가이드',children:<GrowthPlanPanel key={`growth:${report.url}:${report.pageEvidence?.capturedAt||'legacy'}`} report={report}/>},
        {id:'actions-copy',label:'첫 화면 문구 조합',children:<CopyImprovement exampleCopy={report.exampleCopy} competitorAnalysis={report.competitorAnalysis} pageEdits={pageEdits}/>},
        {id:'actions-schedule',label:'실행 일정',children:<><PriorityMatrix roadmap={report.priorityRoadmap} quickWins={report.quickWinsDetailed} legacyQuickWins={report.quickWins}/>{report.quickWinsDetailed?.length?<QuickWinsFlow quickWins={report.quickWinsDetailed}/>:report.quickWins?.length?<section className="report-card"><h3>저장된 빠른 개선 작업</h3><ol className="report-legacy-wins">{report.quickWins.map((w,i)=><li key={i} id={`report-quick-win-${i}`}>{w}</li>)}</ol></section>:null}</>},
        {id:'actions-kpi',label:'목표·예산 계산',children:<><GrowthKpiPanel key={`kpi:${report.url}:${report.pageEvidence?.capturedAt||'legacy'}`} targetUrl={report.url} goal={reportGoal(report.sitePurpose)}/><AdWasteCalculator/></>},
        {id:'actions-geo',label:'AI 답변 보강',children:<><GeoFocusPanel key={report.llmCitationTest?.questionSetId||report.url} report={report} linkToDetails/><CitationActionPlan citation={report.llmCitationTest}/></>},
      ]}/>
    </Chapter>
    <ReportRetentionNotice report={report}/><div className="report-ending" id="report-end"><FinalCTA report={report}/><Disclaimer/></div>
    <ReportAnchorNavigation/>
    <ReportNameAccent site={siteLabel} local={localPriority?.name} brand={report.llmCitationTest?.brandName}/>
  </ExpandableReport></ReportPageModels></ReportWorkspace></SiteGuideProvider></SourceContext.Provider>;
}
