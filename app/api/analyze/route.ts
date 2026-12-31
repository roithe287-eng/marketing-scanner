import {accessScreen,shopDecision,signedDaily,type VerifiedSalesJob} from '@/lib/salesDaily';
import {pageKeywords,keywordReview} from '@/lib/queryReview';
import {measureBriefing,verifiedBriefing} from '@/lib/naverBriefingProvider';
import {verifyOwnerRun} from '@/lib/verificationAccess';
import {attributeReferral} from '@/lib/saas/lab';
import {captureReading} from '@/lib/saas/labHistory';
import {publicCompetitorSearchAvailable} from '@/lib/publicCompetitorSearch';
import {naverReportSearchAllowed} from '@/lib/naverReportPolicy';
import {buildCompetitionScope} from '@/lib/competitionScope';
import {buildCompetitorHints} from '@/lib/competitorRequest';
import {parseSmartstoreUrl} from '@/lib/smartstore';
import {analyzeSmartstore} from '@/lib/analyzeSmartstore';
import {analyzeOfficialSeo} from '@/lib/analyzeOfficialSeo';
import {withBudget,optionalStage,remainingBudget} from '@/lib/runtime/budget';
import {collectRestaurantRegistry} from '@/lib/restaurantRegistry';
import {collectStoreRegistry} from '@/lib/storeRegistry';
import {collectHospitalRegistry} from '@/lib/hiraHospital';
import {collectSiteDiagnostics} from '@/lib/collectSiteDiagnostics';
import {withMedicalCitation} from '@/lib/medicalAudit';
import {requirePrincipal} from '@/lib/saas/auth';
import {reserve,type FinishUsage} from '@/lib/saas/store';
import {accountPlan,planFeatures} from '@/lib/saas/types';
import {readJson,failure,AccessError} from '@/lib/security/request';
import {publicUrl} from '@/lib/security/safeFetch';
import {DIAGNOSIS_METHOD} from '@/lib/diagnosisComparison';
import { NextRequest, NextResponse } from "next/server";
import { extractWebsite } from "@/lib/extractWebsite";
import { analyzeMarketing } from "@/lib/analyzeMarketing";
import { analyzeDiscoverability } from "@/lib/analyzeDiscoverability";
import { analyzeCitation } from "@/lib/analyzeCitation";
import {industryDocuments,isIndustryOverview} from '@/lib/industrySourceScope';
import {makeRecord} from '@/lib/verificationRecord';
import {saveAdminRecord} from '@/lib/saas/verificationHistory';
import {reviewWithBasis} from '@/lib/industryClassifier';
import {industryReviewMessage} from '@/lib/industryDecisionSchema';
import { analyzeKeywordRank } from "@/lib/analyzeKeywordRank";
import { analyzeBenchmark } from "@/lib/analyzeBenchmark";
import { analyzeKeywordFrequency } from "@/lib/analyzeKeywordFreq";
import {analyzeNaverOptimization} from "@/lib/analyzeNaverOptimization";
import {capturePageEvidence} from '@/lib/pageEvidence';
import {analyzeAnswerContent} from '@/lib/analyzeAnswerContent';
import {buildAnswerContentPlan} from '@/lib/answerContent';
import {collectOwnProductContext} from '@/lib/ownProductSources';
import {finalizeReportEvidence} from '@/lib/evidenceReview';
import {MarketingReportSchema} from '@/lib/reportSchema';
import {analyzeWebsitePurpose,isNonCommerce} from '@/lib/websitePurpose';
import {collectBusinessDocuments} from '@/lib/businessResearch';
import {collectCommunityContext} from '@/lib/collectCommunityContext';
import {WebsiteCollectionError} from '@/lib/restrictedWebsite';
import {collectRestrictedWebsite} from '@/lib/collectRestrictedWebsite';
import {buildServiceStrategy} from '@/lib/serviceStrategy';

export const runtime = "nodejs";
export const maxDuration = 120;

function normalizeUrl(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return trimmed;
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function isValidUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if(req.headers.has('x-sales-daily'))return signedDaily(req,analyze);
  return analyze(req);
}

async function analyze(req: NextRequest,job?: VerifiedSalesJob) {
  const startedAt=Date.now();
  let finish:FinishUsage|undefined;
  let collectionUrl:string|undefined;
  try {
    const principal=job?{kind:'internal' as const}:await requirePrincipal(req,true);
    verifyOwnerRun(req.headers,principal);
    const isOwnerVerification=!!job||principal.kind==='account'&&principal.account.role==='admin'&&req.headers.has('x-scanner-verification');
    const internalReview=isOwnerVerification||principal.kind==='account' && principal.account.internalReview===true;
    const single=principal.kind==='account'&&accountPlan(principal.account)!=='monthly';
    const body = job ? {url:job.input.url} as {url:string;geoQuestions?:undefined;baselineId?:undefined} : await readJson(req);
    const rawUrl = body?.url;
    const geoQuestions = body?.geoQuestions;
    if (geoQuestions !== undefined && (!Array.isArray(geoQuestions) || geoQuestions.length > 5 || geoQuestions.some((q: unknown) => typeof q !== 'string' || q.trim().length < 5 || q.length > 250))) {
      return NextResponse.json({message:'GEO 질문은 5~250자로 최대 5개까지 입력해주세요.'},{status:400});
    }

    if (!rawUrl || typeof rawUrl !== "string") {
      return NextResponse.json(
        { message: "URL을 입력해주세요." },
        { status: 400 }
      );
    }

    const url = normalizeUrl(rawUrl);
    if (!isValidUrl(url)) {
      return NextResponse.json(
        { message: "올바른 URL 형식이 아닙니다." },
        { status: 400 }
      );
    }

    if(body.baselineId!==undefined)return NextResponse.json({message:'새 진단을 시작하려면 화면을 새로고침해 주세요.'},{status:410});
    publicUrl(url);
    let store;
    try {store=parseSmartstoreUrl(url);}catch(error){return NextResponse.json({message:error instanceof Error?error.message:'스토어 주소를 확인해 주세요.'},{status:400});}
    if(store){
      if(single)throw new AccessError(422,'스마트스토어·브랜드스토어는 공개 정보만 확인할 수 있습니다. 1회 진단권은 종합 진단이 가능한 URL에 사용해 주세요.');
      finish=await reserve(principal,'analyze',{headers:req.headers,url:store.url});
      const result=await analyzeSmartstore(store.url);
      // No content means no charged analysis. Record the limited outcome separately.
      await finish(result.observations.length===0,true);
      return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { message: "분석 서비스 준비 중입니다. 잠시 후 다시 시도해 주세요." },
        { status: 500 }
      );
    }

    if(body.baselineId!==undefined)return NextResponse.json({message:'새 진단을 시작하려면 화면을 새로고침해 주세요.'},{status:410});
    publicUrl(url);
    finish=await reserve(principal,'analyze',{headers:req.headers,url});
    collectionUrl=url;
    // Leave time for both quota finalization and a failed-finalization refund.
    const payload=await withBudget(Math.max(1,104_000-(Date.now()-startedAt)),async()=>{
    const t0 = Date.now();

    // 1. 사이트 추출
    const websiteData = await withBudget(14_000,()=>extractWebsite(url),undefined,"페이지 수집 시간이 초과되었습니다. 최종 페이지 URL을 확인한 뒤 다시 시도해 주세요.");
    if(job&&accessScreen(websiteData)){
      throw new AccessError(422,'접근 제한 화면에서는 진단하지 않습니다.');
    }
    const initialPurpose=analyzeWebsitePurpose(websiteData);
    const [products,businessDocuments,siteDiagnostics,communityContext]=await Promise.all([
      !websiteData.communityContext&&initialPurpose.business?.industry!=='fortune'&&(!isNonCommerce(initialPurpose)||websiteData.productDiscovery?.sources.length)?collectOwnProductContext(websiteData.finalUrl,{seed:websiteData.productDiscovery,robots:websiteData.seoEvidence?.robots,budgetMs:7000}):Promise.resolve(undefined),
      websiteData.collectionNotice||websiteData.communityContext?Promise.resolve(websiteData.businessDocuments||[]):collectBusinessDocuments(websiteData.finalUrl,{
        seed:websiteData.businessDocuments?.[0],
        robots:websiteData.seoEvidence?.robots,
        productLinks:websiteData.productDiscovery?.productLinks,
        links:websiteData.businessLinks,
        nonCommerce:isNonCommerce(initialPurpose)||(
          initialPurpose.kind==='unknown'&&isIndustryOverview(websiteData.finalUrl)&&!!websiteData.businessLinks?.length
        ),
        commerceGuides:initialPurpose.business?.id==='hairpieces_wigs',
        budgetMs:6000,
      }),
      collectSiteDiagnostics(websiteData.finalUrl,{seed:websiteData.diagnosticSeed,robots:websiteData.seoEvidence?.robots,limited:!!websiteData.collectionNotice,budgetMs:6000,includeHospitalRegistry:false}),
      collectCommunityContext(websiteData.finalUrl,websiteData.communityContext,websiteData.seoEvidence?.robots),
    ]);
    if(products)websiteData.productContext=products;
    if(communityContext)websiteData.communityContext=communityContext;
    const sourceDocuments=[...businessDocuments,...siteDiagnostics.pages.filter(p=>!p.noindex).flatMap(p=>p.businessDocument?[p.businessDocument]:[])];
    websiteData.businessDocuments=industryDocuments(websiteData.finalUrl,sourceDocuments)
      .filter((doc,index,list)=>list.findIndex(item=>item.url===doc.url)===index).slice(0,9);
    const {initial,decision}=reviewWithBasis(websiteData);
    const industryDecision=job?shopDecision(websiteData,decision):decision;
    websiteData.industryDecision=industryDecision;
    const industryMatched=industryDecision.status==='matched';
    const pageIdentified=industryDecision.status!=='review';
    const competitionScope=industryMatched?buildCompetitionScope(websiteData):undefined;
    const hasMedicalService=industryMatched&&industryDecision.category==='medical'&&competitionScope?.profile==='medical';
    if(hasMedicalService&&siteDiagnostics.medicalAudit)websiteData.medicalAudit=siteDiagnostics.medicalAudit;
    const localBusiness=websiteData.diagnosticSeed?.page.localPlaceEvidence;
    const checkStore=localBusiness&&localBusiness.sector!=='medical'&&!hasMedicalService&&(
      industryMatched&&isNonCommerce(initialPurpose)||!!localBusiness.address&&(!!localBusiness.branch||['education','event','lodging'].includes(localBusiness.sector))
    );
    const deferred={value:null};
    const pageEvidence=capturePageEvidence(websiteData);
    console.log(`[타이밍] 사이트 추출: ${Date.now() - t0}ms`);

    // 2. v45-W3: 4가지 병렬 분석
    //    - 메인 분석 (필수)
    //    - Discoverability (v44)
    //    - AI Citation (v45-W1)
    //    - Keyword Rank (v45-W2)
    const t1 = Date.now();
    const optionalBudget=Math.max(1,remainingBudget()-2500);
    // Only generated questions grounded in this site are eligible. No free-form GEO input.
    const answerTask=pageIdentified
      ?optionalStage('answerContent','네이버 대응 콘텐츠 개선안',Math.min(26_000,optionalBudget),()=>analyzeAnswerContent(websiteData))
      :Promise.resolve(deferred);
    const briefingTask=answerTask.then(({value})=>value&&industryMatched
      ?measureBriefing(websiteData,value):undefined).catch(()=>undefined);
    const [report, discoverability, llmCitation, keywordRank, answerContent, naverBriefing, hospitalRegistry, storeRegistry, restaurantRegistry] = await Promise.all([
      analyzeMarketing(websiteData),
      pageIdentified?optionalStage('discoverability','AI 검색 준비도',Math.min(job?43_000:34_000,optionalBudget),()=>analyzeDiscoverability(websiteData,isOwnerVerification)):deferred,
      pageIdentified?optionalStage('citation','GEO 답변·출처 관측',Math.min(34_000,optionalBudget),()=>analyzeCitation(websiteData,geoQuestions?.map((q:string)=>q.trim()),{internalReview})):deferred,
      pageIdentified?optionalStage('keywords','네이버 키워드 관측',Math.min(30_000,optionalBudget),()=>analyzeKeywordRank(websiteData)):deferred,
      answerTask, briefingTask,
      hasMedicalService?collectHospitalRegistry(websiteData.diagnosticSeed?.page.localPlaceEvidence,websiteData.finalUrl,!!websiteData.collectionNotice):undefined,
      checkStore?collectStoreRegistry(localBusiness,!!websiteData.collectionNotice):undefined,
      !hasMedicalService?collectRestaurantRegistry(localBusiness,!!websiteData.collectionNotice):undefined,
    ]);
    console.log(`[타이밍] AI 병렬 분석: ${Date.now() - t1}ms`);

    report.url = url;
    report.pageEvidence=pageEvidence;
    report.siteDiagnostics={...siteDiagnostics,
      medicalAudit:websiteData.medicalAudit,
      hospitalRegistry,storeRegistry,restaurantRegistry,
      pages:siteDiagnostics.pages.map(page=>({...page,
        localPlaceEvidence:(industryMatched||(storeRegistry?.status==='matched'||restaurantRegistry?.status==='matched')&&page.url===siteDiagnostics.targetUrl)&&(hasMedicalService||page.localPlaceEvidence?.sector!=='medical')?page.localPlaceEvidence:undefined,
        medicalRelevant:hasMedicalService&&page.medicalRelevant,
        medicalEvidence:hasMedicalService?page.medicalEvidence:undefined,
      })),
      findings:siteDiagnostics.findings.filter(finding=>hasMedicalService||!finding.id.startsWith('medical-')),
    };
    report.industryDecision=industryMatched&&competitionScope?.serviceSpecialties?.length
      ?{...industryDecision,serviceSpecialties:competitionScope.serviceSpecialties}
      :industryDecision;
    if(!industryMatched)report.competitorStatus={status:'unavailable',message:industryDecision.status==='page_type'
      ?'이 URL은 안내·콘텐츠 페이지로 진단했습니다. 대표 상품·서비스 URL에서 업체를 비교할 수 있습니다.'
      :industryDecision.reason==='multiple_offers'?'상세 상품·서비스 주소를 진단하면 해당 사업 영역의 경쟁사를 비교할 수 있습니다.'
      :'업종 확인 후 같은 상품이나 서비스를 제공하는 경쟁사를 비교할 수 있습니다.'};
    if(websiteData.productContext)report.productContext=websiteData.productContext;
    report.diagnosisMethod=`${DIAGNOSIS_METHOD}:${process.env.OPENAI_MODEL||'gpt-4.1-mini'}`;
    report.competitorAnalysis = null;
    report.discoverability = discoverability.value;
    report.llmCitationTest = llmCitation.value;
    if(websiteData.medicalAudit)report.siteDiagnostics.medicalAudit=withMedicalCitation(websiteData.medicalAudit,llmCitation.value,websiteData.finalUrl);
    report.keywordRankTracking = keywordRank.value;
    report.answerContentPlan = pageIdentified?(answerContent.value||buildAnswerContentPlan(websiteData)):null;
    // Overwrite any such field supplied by generated marketing copy.
    delete report.naverBriefing;
    if(naverBriefing)report.naverBriefing=naverBriefing;
    report.serviceStrategy = pageIdentified?buildServiceStrategy(websiteData):undefined;

    report.adWasteSimulation=null; // Page scores cannot establish ad waste or savings.

    // Versioned, source-backed observations; account-only checks stay unverified.
    report.naverOptimization = analyzeNaverOptimization(websiteData.collectionNotice?null:websiteData,websiteData.url);
    report.officialSeoAudit = analyzeOfficialSeo(websiteData.collectionNotice?null:websiteData,websiteData.url);
    report.naverAiReadiness = null;
    report.naverBriefingReadiness = null;
    report.naverEcosystemReadiness = null;
    report.technicalSeo = null; // Replaced by scoped observations in naverOptimization.
    report.keywordFrequency = websiteData.collectionNotice?null:analyzeKeywordFrequency(websiteData);
    const benchmark=await optionalStage('benchmark','업종 비교 데이터',Math.max(1,Math.min(2500,remainingBudget()-500)),()=>industryMatched?analyzeBenchmark(websiteData,report.diagnosis,industryDecision.category,report.diagnosisMethod!,{internalReview}):Promise.resolve(null));
    report.industryBenchmark=benchmark.value;
    report.analysisWarnings=[discoverability,llmCitation,keywordRank,benchmark,answerContent].flatMap(stage=>'warning' in stage&&stage.warning?[stage.warning]:[]);
    if(industryDecision.status==='review')report.analysisWarnings.push({key:'industry',label:`업종별 분석 보류 · ${industryReviewMessage[industryDecision.reason].split('.')[0]}`.slice(0,80),status:'unavailable'});
    if(websiteData.collectionNotice)report.analysisWarnings.push({key:'source',label:websiteData.collectionNotice,status:'unavailable'});
    const reviewed=MarketingReportSchema.safeParse(finalizeReportEvidence(report,websiteData));
    if(!reviewed.success)throw new AccessError(502,'진단 결과의 필수 항목을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    const reviewedReport=verifiedBriefing(reviewed.data);

    console.log(`[타이밍] 총 소요: ${Date.now() - t0}ms`);

    const canSearch=competitionScope&&(principal.kind==='internal'||planFeatures(principal.account).competitor)
      &&(naverReportSearchAllowed()||publicCompetitorSearchAvailable()||competitionScope.profile==='hairpieces_wigs'&&competitionScope.kind==='commerce');
    const hints=canSearch?buildCompetitorHints(reviewedReport.url,websiteData,competitionScope):null;
    if(canSearch&&!hints)reviewedReport.competitorStatus={status:'unavailable',message:'이 URL의 비교 기준을 전달할 수 없습니다. 같은 업체의 짧은 대표 주소로 경쟁사를 확인해 주세요.'};
    return {...reviewedReport,_onsiteTerms:pageKeywords(websiteData,reviewedReport),_originalDecision:initial,_hasCompetitor:!!hints,_websiteHints:hints};
    },req.signal);
    const {_onsiteTerms,_originalDecision,_hasCompetitor,_websiteHints,...report}=payload;
    const sharedRetention=await finish(false,false,report);
    await Promise.all([captureReading(principal,report).catch(()=>{}),internalReview?undefined:attributeReferral(req.headers,'scan')]);
    let adminReceipt={};
    const recipient=job?.recipient||(principal.kind==='account'&&principal.account.role==='admin'?principal.account:null);
    if(recipient){
      try{
        const record=makeRecord(report,process.env.VERCEL_GIT_COMMIT_SHA||'local',naverReportSearchAllowed(),_originalDecision);
        await keywordReview(record,_onsiteTerms);
        const stored=await saveAdminRecord(recipient,record).catch(()=>false);
        adminReceipt={_adminRecord:record,_historySaved:stored};
      }catch{adminReceipt={_historySaved:false}}
    }
    if(job)return NextResponse.json(adminReceipt,{headers:{'Cache-Control':'private, no-store'}});
    return NextResponse.json({...report,...adminReceipt,_hasCompetitor,_websiteHints,...(sharedRetention?{sharedRetention}:{})},{headers:{'Cache-Control':'private, no-store'}});
  } catch (error: unknown) {
    if(error instanceof WebsiteCollectionError&&collectionUrl&&finish){
      try{
        const limited=await collectRestrictedWebsite(collectionUrl,error);
        await finish(true,true);
        return NextResponse.json(limited,{headers:{'Cache-Control':'private, no-store'}});
      }catch(fallbackError){
        await finish(true).catch(()=>{});
        return failure(fallbackError);
      }
    }
    if(finish)await finish(true).catch(()=>{});
    return failure(error);
  }
}
