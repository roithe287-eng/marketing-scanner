import {publicAcademyPage} from './security/academyGuest';
import {publicAcademyHome,readPublicAcademyPage} from './publicAcademyPage';
import {academyIdentity,enrollment} from './languageAcademy';
import {primaryActions} from './observedLabels';
import {readWebsiteSchema} from './websiteSchema';
import {restoreStreamedHtml} from './streamedHtml';
import {websiteHttp} from './security/safeFetch';
import {AccessError} from './security/request';
import {budgetSignal, remainingBudget} from './runtime/budget';
import {setTimeout as pause} from 'node:timers/promises';
import { blocksAllCrawling, evaluateRobots, type RobotsObservation } from "./robotsRules";
import {collectOfficialSeoEvidence,type OfficialSeoEvidence} from './officialSeoEvidence';
import {observeRobots} from "./observeRobots";
import { getScannerContactUrl } from "./siteConfig";
import * as cheerio from "cheerio";
import iconv from "iconv-lite";
import {captureSiteEditing} from './captureSiteEditing';
import {CONSENT_WIDGET_SELECTOR} from './contentBoilerplate';
import type {SiteEditing} from './siteEditingSchema';
import type {OwnProductContext} from './ownProductSchema';
import {captureProductSeed,type OwnProductSeed} from './productDiscovery';
import {captureBusinessDocument,captureBusinessLinks} from './businessResearch';
import type {BusinessDocument} from './businessContext';
import {restrictedBusinessWebsite} from './restrictedBusiness';
import {captureSiteDiagnosticSeed,type SiteDiagnosticSeed} from './siteDiagnostics';
import type {MedicalAudit} from './medicalAuditSchema';
import {captureCommunityContext,type CommunityContext} from './communityContext';
import type {IndustryDecision} from './industryDecisionSchema';
import {WebsiteCollectionError} from './restrictedWebsite';

export type ExtractedWebsiteData = {
  communityContext?:CommunityContext;
  medicalAudit?:MedicalAudit;
  diagnosticSeed?:SiteDiagnosticSeed;
  collectionNotice?:string;
  industryDecision?:IndustryDecision;
  businessDocuments?:BusinessDocument[];
  businessLinks?:string[];
  productDiscovery?:OwnProductSeed;
  productContext?:OwnProductContext;
  officialSeoEvidence?:OfficialSeoEvidence;
  siteEditing?:SiteEditing;
  seoEvidence?: {
    capturedAt:string; titleCount:number; descriptionCount:number; canonicals:string[];
    robotsMeta:{agent:string;content:string}[]; xRobotsTag:string; htmlLang:string;
    jsonLdErrors:number; microdataCount:number; rdfaCount:number;
    imagesMissingAlt:number; imagesEmptyAlt:number; robots:RobotsObservation; httpStatus:number;
  };
  url: string;
  finalUrl: string;
  detectedEncoding: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogSiteName: string;
  faviconUrl: string;
  keywords: string;
  h1: string[];
  h2: string[];
  h3: string[];
  buttons: string[];
  ctaButtons: string[];
  links: string[];
  bodyText: string;
  imageAlts: string[];
  imageCount: number;
  imageWithoutAlt: number;
  hasForm: boolean;
  hasReviewKeyword: boolean;
  hasPriceKeyword: boolean;
  hasTrustKeyword: boolean;
  hasContactInfo: boolean;
  viewportMeta: string;
  hasFavicon: boolean;
  // v46-W1: 서치어드바이저·플레이스 진단용 필드
  naverSiteVerification: boolean; // <meta name="naver-site-verification">
  rssLink: string; // <link type="application/rss+xml" href>
  hasMapEmbed: boolean; // 지도 임베드 (네이버맵/구글맵/카카오맵 iframe)
  hasNaverPlaceLink: boolean; // 네이버 플레이스 링크 존재
  scriptCount: number;
  internalLinkCount: number;
  externalLinkCount: number;
  isJsHeavy: boolean;

  // v46-W2: 수집·색인 기술 진단용 필드 (네이버 애드부스트 진단 대응)
  /** 최종 성공 요청의 소요 시간 (요청 시작 ~ 본문 수신 완료, ms) */
  responseTimeMs: number;
  /** HTML 문서 바이트 크기 */
  pageSizeBytes: number;
  /** Content-Type이 text/html 계열인지 */
  contentTypeOk: boolean;
  /** 리다이렉트 hop 경로 (최종 성공 요청 기준, 최대 6개) */
  redirectChain: string[];
  /** 자기 자신으로의 리다이렉트 감지 */
  selfRedirect: boolean;
  /** H1 요소 총 개수 (빈 텍스트 포함) */
  h1Count: number;
  /** 모든 앵커 href (최대 500개, # · javascript: 포함) */
  anchorHrefs: string[];
  /** <head> 내 동기(렌더 차단) 스크립트 src (최대 30개) */
  headSyncScripts: string[];
  /** <head> 내 스타일시트 href (최대 30개) */
  headStylesheets: string[];
  /** 본문 텍스트 전체 길이 (slice 전 원본 기준) */
  bodyTextLength: number;

  // v26: 네이버 AI 광고 준비도 점검용 필드
  /** JSON-LD schema.org 구조화 데이터 (파싱 성공한 객체 배열) */
  jsonLdSchemas: any[];
  /** schema.org @type 목록 (예: ['Product', 'Organization']) */
  schemaTypes: string[];
  /** schema에 description 필드 존재 여부 */
  schemaHasDescription: boolean;
  /** schema에 name 필드 존재 여부 */
  schemaHasName: boolean;
  /** schema에 price 필드 존재 여부 */
  schemaHasPrice: boolean;
  /** schema에 aggregateRating 필드 존재 여부 */
  schemaHasRating: boolean;
  /** 감지된 전환 추적 스크립트 목록 (네이버 wcs, GTM, GA 등) */
  trackingScripts: string[];
  /** 네이버 전환 스크립트(wcs.js/wcslog) 설치 여부 */
  hasNaverConversionScript: boolean;
  /** GTM 설치 여부 */
  hasGTM: boolean;
  /** Google Analytics 설치 여부 */
  hasGA: boolean;
};

const CTA_KEYWORDS = [
  '시작하기', '바로 입력', '무료로 보기', '만세력 보기',
  "문의",
  "상담",
  "신청",
  "구매",
  "주문",
  "예약",
  "다운로드",
  "시작",
  "가입",
  "등록",
  "체험",
  "견적",
  "buy",
  "order",
  "sign up",
  "signup",
  "get started",
  "contact",
  "consult",
  "demo",
  "free trial",
  "subscribe",
];

// v45-W5: 식별 가능한 봇 UA — 크롤러 정체성을 명시 (법적 투명성)
// 환경변수 SCANNER_CONTACT_URL 로 연락처 URL 지정 가능 (미설정 시 서비스 URL)
const SCANNER_UA = `JinjjaScanner/1.0 (+${getScannerContactUrl()})`;

// HTML 응답 협상을 위한 헤더. User-Agent는 서비스 크롤러임을 명시합니다.
const BROWSER_HEADERS = {
  "User-Agent": SCANNER_UA,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
  "Sec-Ch-Ua":
    '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
};

type FetchAttempt = {
  finalUrl: string;
  res: Response;
  redirectChain: string[];
  selfRedirect: boolean;
  durationMs: number;
};

async function rejectRestrictedResponse(response: Response | null) {
  if (!response) return;
  const status = response.status;
  const reason = response.headers.get("cf-mitigated") === "challenge" ? "browser_check"
    : status === 403 ? "forbidden"
    : status === 406 ? "not_acceptable"
    : status === 429 ? "rate_limited"
    : null;
  if (reason) {
    await response.body?.cancel();
    throw new WebsiteCollectionError(reason, status);
  }
}

// v46-W2: 리다이렉트 수동 추적 (네이버 수집 진단 대응 — hop 수·자기 자신 리다이렉트 감지)
// fetch redirect:'follow'는 체인 정보를 숨기므로 'manual'로 직접 따라간다 (최대 6회)
async function tryFetch(startUrl: string): Promise<FetchAttempt> {
  const t0 = Date.now();
  const chain: string[] = [];
  let selfRedirect = false;
  let current = startUrl;

  for (let hop = 0; hop <= 6; hop++) {
    const res = await websiteHttp.fetch(current, {
      headers: BROWSER_HEADERS,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });

    const isRedirect = res.status >= 300 && res.status < 400;
    const loc = res.headers.get("location");
    if (!isRedirect || !loc) {
      return {
        res,
        finalUrl: current,
        redirectChain: chain,
        selfRedirect,
        durationMs: Date.now() - t0,
      };
    }

    let next: string;
    try {
      next = new URL(loc, current).toString();
    } catch {
      return {
        res,
        finalUrl: current,
        redirectChain: chain,
        selfRedirect,
        durationMs: Date.now() - t0,
      };
    }
    if (next === current) selfRedirect = true;
    chain.push(next);
    current = next;
    try {
      await res.body?.cancel();
    } catch {
      // ignore
    }
  }

  // 6회 초과: 마지막 리다이렉트 응답을 그대로 반환 (호출부에서 !res.ok 처리)
  const res = await websiteHttp.fetch(current, {
    headers: BROWSER_HEADERS,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  return { res, finalUrl:current, redirectChain: chain, selfRedirect, durationMs: Date.now() - t0 };
}

/**
 * Content-Type 헤더 + HTML 안의 meta charset을 보고 인코딩 자동 감지 후
 * iconv-lite로 올바르게 디코딩
 */
export function decodeHtml(
  buffer: ArrayBuffer,
  contentTypeHeader: string | null
): { html: string; encoding: string } {
  const bytes = new Uint8Array(buffer);

  // 1) Content-Type 헤더에서 charset 추출
  let charset = "";
  if (contentTypeHeader) {
    const m = contentTypeHeader.match(/charset=([^;]+)/i);
    if (m) charset = m[1].trim().toLowerCase().replace(/['"]/g, "");
  }

  // 2) 헤더에 없으면 HTML 앞부분 (latin1로 임시 디코딩) 안에서 meta charset 찾기
  if (!charset) {
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 4096));
    let m =
      head.match(/<meta[^>]+charset\s*=\s*["']?([\w-]+)["']?/i) ||
      head.match(
        /<meta[^>]+content\s*=\s*["'][^"']*charset=([\w-]+)[^"']*["']/i
      );
    if (m) charset = m[1].trim().toLowerCase();
  }

  // 정규화
  if (!charset) charset = "utf-8";
  if (charset === "ks_c_5601-1987" || charset === "ksc5601") charset = "cp949";
  if (charset === "euckr") charset = "euc-kr";

  // 3) iconv-lite로 디코딩 (지원 안 하는 경우 utf-8로 폴백)
  let html: string;
  try {
    if (iconv.encodingExists(charset)) {
      html = iconv.decode(Buffer.from(bytes), charset);
    } else {
      html = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      charset = "utf-8 (fallback)";
    }
  } catch {
    html = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    charset = "utf-8 (fallback)";
  }

  return { html, encoding: charset };
}

// Some origins return a bare connection-limit message (including an account
// identifier) as a successful HTML document. Never turn that response into
// evidence. Require the entire body to match, so articles can quote the error.
function isConnectionLimitPage(html: string) {
  if (!/max_user_connections/i.test(html)) return false;
  const $ = cheerio.load(html);
  const body = $('body');
  body.find('script, style, noscript').remove();
  const text = body.text().replace(/\s+/g, ' ').trim();
  return /^Connect Error\s*:\s*User .{1,256}? has exceeded the ['"]?max_user_connections['"]? resource \(current value:\s*\d+\)\.?$/i.test(text);
}

async function readPage(response: Response) {
  const buffer = await response.arrayBuffer();
  const contentTypeHeader = response.headers.get('content-type');
  return { ...decodeHtml(buffer, contentTypeHeader), pageSizeBytes: buffer.byteLength, contentTypeHeader };
}

// A single literal homepage navigation on an otherwise empty root page.
// Never run script, follow a second hop, or use an alternate host or query.
export function staticHomeDestination(html:string,url:string,robots:RobotsObservation){
  if(html.length>4096||!html.includes('location'))return;
  const base=new URL(url);
  if(base.pathname!=='/'||base.search||base.hash||base.username||base.password||base.protocol!=='https:'||new URL(robots.url).origin!==base.origin)return;
  const $=cheerio.load(html);
  if($('script').length!==1||$('script[src],script[type=module],base,meta[http-equiv=refresh],meta[name=robots]').length||
     $('body').clone().find('script').remove().end().html()?.trim())return;
  if(!/^(?:(?:text|application)\/javascript)?$/i.test(($('script').attr('type')||'').trim()))return;
  const path=$('script').text().trim().match(/^(?:window\.)?location(?:\.href)?\s*=\s*(['"])(\/(?:(?:main|home|ko|kr|kor)\/)?(?:main|home|index)(?:\.(?:asp|aspx|php|jsp|html?))?\/?)\1\s*;?$/i)?.[2];
  if(!path)return;
  if(robots.status==='ok'){
    if([base.pathname,path].some(p=>evaluateRobots(robots.text||'','JinjjaScanner',p).allowed!==true))return;
  }else if(robots.status==='non_text'){
    if(robots.httpStatus!==200||robots.missingPageHome!==path)return;
  }else if(robots.status!=='missing'||![404,410].includes(robots.httpStatus??0))return;
  return new URL(path,base).href;
}

export async function extractWebsite(
  url: string
): Promise<ExtractedWebsiteData> {
  // v45-W5: robots.txt 전체 차단 사이트는 추출 거부 (법적 준수)
  const initialRobots = await observeRobots(url, SCANNER_UA);
  const requested=new URL(url);
  const blocked = initialRobots.status === "ok" && blocksAllCrawling(initialRobots.text || "")&&evaluateRobots(initialRobots.text||'','JinjjaScanner',requested.pathname+requested.search).allowed!==true;
  if (blocked) {
    const limited=await restrictedBusinessWebsite(url);
    if(limited)return limited;
    throw new WebsiteCollectionError('robots');
  }

  let res: Response | null = null;
  let lastError: any = null;
  // v46-W2: 최종 성공 요청의 리다이렉트 정보
  let redirectChain: string[] = [];
  let selfRedirect = false;
  let fetchMs = 0;
  let fetchedUrl = url;

  // v46-W2: TS 제어 흐름 분석 대응 — attempt는 반환만 하고, res 할당은 외부 스코프에서 직접 수행
  async function attempt(u: string): Promise<FetchAttempt | null> {
    try {
      return await tryFetch(u);
    } catch (err: any) {
      lastError = err;
      return null;
    }
  }

  // 1차: 입력 URL 그대로 시도
  const started=Date.now();
  let a:FetchAttempt|null=publicAcademyPage(requested)
    ?{res:await readPublicAcademyPage(requested.href,initialRobots,SCANNER_UA),finalUrl:requested.href,redirectChain:[],selfRedirect:false,durationMs:Date.now()-started}
    :await attempt(url);
  if (a) {
    res = a.res;
    fetchedUrl = a.finalUrl;
    if (a.res.ok) {
      if(publicAcademyPage(requested)&&a.res.url&&a.res.url!==requested.href){
        fetchedUrl=a.res.url;
        a.redirectChain.push(a.res.url);
      }
      redirectChain = a.redirectChain;
      selfRedirect = a.selfRedirect;
      fetchMs = a.durationMs;
    }
  }

  // An explicit denial is not a transport error: do not retry through another host/protocol.
  await rejectRestrictedResponse(res);

  // 2차: www. 추가해서 재시도
  if (!res || !res.ok) {
    try {
      const u = new URL(url);
      if (!u.hostname.startsWith("www.")) {
        const wwwUrl = `${u.protocol}//www.${u.hostname}${u.pathname}${u.search}`;
        a = await attempt(wwwUrl);
        if (a) {
          res = a.res;
    fetchedUrl = a.finalUrl;
          if (a.res.ok) {
            redirectChain = a.redirectChain;
            selfRedirect = a.selfRedirect;
            fetchMs = a.durationMs;
          }
        }
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  await rejectRestrictedResponse(res);

  // 3차: http로 다운그레이드 시도
  if ((!res || !res.ok) && !publicAcademyPage(requested)) {
    try {
      if (url.startsWith("https://")) {
        const httpUrl = url.replace("https://", "http://");
        a = await attempt(httpUrl);
        if (a) {
          res = a.res;
    fetchedUrl = a.finalUrl;
          if (a.res.ok) {
            redirectChain = a.redirectChain;
            selfRedirect = a.selfRedirect;
            fetchMs = a.durationMs;
          }
        }
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  if (!res) {
    throw new Error(
      `웹사이트에 접속할 수 없습니다. 사이트가 봇 접근을 차단하고 있거나 일시적으로 응답이 없습니다. (에러: ${
        lastError?.message || "unknown"
      })`
    );
  }

  await rejectRestrictedResponse(res);
  if (!res.ok) {
    throw new Error(
      `웹사이트 응답 오류: HTTP ${res.status}. 사이트가 외부 접근을 차단하고 있을 수 있습니다.`
    );
  }

  // 인코딩 자동 감지하여 디코딩 (EUC-KR/CP949/UTF-8 지원)
  // 요청 시작부터 HTML 수신까지의 단일 관측. TTFB·브라우저 로딩 시간과 다릅니다.
  let tBuf = Date.now();
  let page = await readPage(res);
  if (isConnectionLimitPage(page.html)) {
    const busy = new AccessError(503, '입력한 사이트의 서버가 일시적으로 응답하지 못했습니다. 잠시 후 다시 시도해 주세요.', 30);
    if (res.headers.has('retry-after') || remainingBudget() < 1500) throw busy;
    // Retry only the confirmed final URL. No new redirect chain or host fallback.
    await pause(500, undefined, { signal: budgetSignal() });
    tBuf = Date.now();
    try {
      res = await websiteHttp.fetch(fetchedUrl, {
        headers: BROWSER_HEADERS, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(4000),
      });
    } catch {
      throw busy;
    }
    await rejectRestrictedResponse(res);
    if (!res.ok) {
      await res.body?.cancel();
      throw busy;
    }
    page = await readPage(res);
    if (isConnectionLimitPage(page.html)) throw busy;
    fetchMs = 0;
  }
  const academyHome=publicAcademyHome(page.html,res.url||fetchedUrl);
  const destination=academyHome||staticHomeDestination(page.html,res.url||fetchedUrl,initialRobots);
  if(destination&&redirectChain.length<6&&remainingBudget()>4500&&!res.headers.has('x-robots-tag')){
    const next=academyHome?await readPublicAcademyPage(academyHome,initialRobots,SCANNER_UA):await websiteHttp.fetch(destination,{headers:BROWSER_HEADERS,cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(4000)});
    await rejectRestrictedResponse(next);
    if(next.ok&&/text\/html|application\/xhtml/i.test(next.headers.get('content-type')||'')){
      const nextPage=await readPage(next);
      if(isConnectionLimitPage(nextPage.html))throw new AccessError(503,'페이지가 일시적으로 요청을 처리하지 못했습니다.',30);
      page=nextPage;res=next;fetchedUrl=destination;redirectChain.push(destination);
    }else await next.body?.cancel();
  }
  const responseTimeMs = fetchMs + (Date.now() - tBuf);
  const {html, encoding: detectedEncoding, pageSizeBytes, contentTypeHeader} = page;
  const contentTypeOk =
    !!contentTypeHeader &&
    /text\/html|application\/xhtml/i.test(contentTypeHeader);
  if (!html.trim()) {
    throw new Error(
      "사이트가 빈 페이지를 반환했습니다. JavaScript로만 렌더링되는 SPA 사이트일 가능성이 높습니다."
    );
  }

  const $ = cheerio.load(html);
  // This host can send a script-only browser check with HTTP 200.
  const hasCheckScript = $('script[src]').toArray().some(script =>
    /(?:^|\/)cupid\.js(?:[?#]|$)/i.test($(script).attr('src') ?? ''),
  );
  const redirectsAfterBrowserCheck = hasCheckScript && $('script:not([src])').toArray().some(script => {
    const code = $(script).text();
    return /\bdocument\.cookie\s*=\s*['"]CUPID=/i.test(code) && /[?&]ckattempt=\d+/i.test(code);
  });
  if (redirectsAfterBrowserCheck) {
    const body = $('body').clone();
    body.find('script, style, noscript').remove();
    if (!body.text().trim() && !body.find('img, video, iframe').length) {
      throw new WebsiteCollectionError('browser_check', res.status);
    }
  }

  const finalUrl = res.url || fetchedUrl;
  const productDiscovery=captureProductSeed(html,finalUrl);
  const diagnosticSeed=captureSiteDiagnosticSeed(html,finalUrl);
  if(/(?:^|[\s,:])(?:noindex|none)(?:$|[\s,])/i.test(res.headers.get('x-robots-tag')||''))diagnosticSeed.page.noindex=true;
  const businessDocuments=[captureBusinessDocument(html,finalUrl)];
  const businessLinks=captureBusinessLinks(html,finalUrl);
  const robots = new URL(finalUrl).origin === new URL(url).origin ? initialRobots : await observeRobots(finalUrl, SCANNER_UA);
  restoreStreamedHtml($);
  const communityContext=captureCommunityContext($,finalUrl);
  const officialSeoEvidence=collectOfficialSeoEvidence($,finalUrl,res.headers);
  const titleCount = $("head > title").length;
  const descriptionCount = $('meta[name="description" i]').length;
  const canonicals = $('link[rel~="canonical" i]').map((_, el) => $(el).attr("href") || "").get();
  const robotsMeta = $("head meta[name]").map((_,el) => ({agent:($(el).attr("name") || "").toLowerCase(),content:$(el).attr("content") || ""})).get().filter(m=>["robots","googlebot","yeti","ads-naver"].includes(m.agent));
  const microdataCount = $("[itemscope]").length;
  const rdfaCount = $("[typeof]").length;

  // v46-W2: 렌더 차단 리소스 추출 — script 제거 전 원본에서 수집
  const headSyncScripts = $("head script[src]")
    .filter(
      (_, el) =>
        $(el).attr("async") === undefined &&
        $(el).attr("defer") === undefined &&
        ($(el).attr("type") || "").toLowerCase() !== "module"
    )
    .map((_, el) => $(el).attr("src") || "")
    .get()
    .filter(Boolean)
    .slice(0, 30);
  const headStylesheets = $('head link[rel="stylesheet"]')
    .map((_, el) => $(el).attr("href") || "")
    .get()
    .filter(Boolean)
    .slice(0, 30);

  const title = $("head > title").first().text().trim();
  const description =
    $('meta[name="description" i]').attr("content")?.trim() || "";
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() || "";
  const ogDescription =
    $('meta[property="og:description"]').attr("content")?.trim() || "";
  let ogImage =
    $('meta[property="og:image"]').attr("content")?.trim() ||
    $('meta[name="twitter:image"]').attr("content")?.trim() ||
    "";
  const ogSiteName =
    $('meta[property="og:site_name"]').attr("content")?.trim() || "";
  let faviconUrl =
    $('link[rel="icon"]').attr("href")?.trim() ||
    $('link[rel="shortcut icon"]').attr("href")?.trim() ||
    $('link[rel="apple-touch-icon"]').attr("href")?.trim() ||
    "";

  // 상대경로 → 절대경로 변환 (url 매개변수 사용)
  try {
    const base = new URL(finalUrl);
    if (ogImage && !ogImage.startsWith("http")) {
      ogImage = new URL(ogImage, base).toString();
    }
    if (faviconUrl && !faviconUrl.startsWith("http")) {
      faviconUrl = new URL(faviconUrl, base).toString();
    } else if (!faviconUrl) {
      faviconUrl = new URL("/favicon.ico", base).toString();
    }
  } catch {
    // 이그노어
  }
  const keywords =
    $('meta[name="keywords"]').attr("content")?.trim() || "";

  // ===== v26: 네이버 AI 광고 준비도 점검용 데이터 추출 =====

  const {jsonLdSchemas,schemaTypes,jsonLdErrors}=readWebsiteSchema($);
  let schemaHasDescription = false;
  let schemaHasName = false;
  let schemaHasPrice = false;
  let schemaHasRating = false;

  function inspectSchemaObject(obj: any) {
    if (!obj || typeof obj !== "object") return;
    if (typeof obj.name === "string" && obj.name.trim().length > 0) schemaHasName = true;
    if (typeof obj.description === "string" && obj.description.trim().length > 0)
      schemaHasDescription = true;
    // price 확인: 직접 price 또는 offers.price
    if (obj.price !== undefined && obj.price !== null && String(obj.price).length > 0)
      schemaHasPrice = true;
    if (obj.offers) {
      const offers = Array.isArray(obj.offers) ? obj.offers : [obj.offers];
      for (const o of offers) {
        if (o && (o.price !== undefined && o.price !== null && String(o.price).length > 0))
          schemaHasPrice = true;
      }
    }
    if (obj.aggregateRating) schemaHasRating = true;
  }
  for (const s of jsonLdSchemas) inspectSchemaObject(s);

  // 3. 전환 추적 스크립트 감지 (HTML 전체 문자열에서)
  const lowerHtml = html.toLowerCase();
  const hasNaverConversionScript = $("script").toArray().some(el=>{
    const script=$(el);const src=script.attr("src")||"";
    let officialSource=false;
    try {const u=new URL(src,finalUrl);officialSource=u.hostname==="wcs.naver.net" && /\/wcslog\.js$/i.test(u.pathname);} catch {}
    return officialSource || /\bwcs_do\s*\(|\bwcs\.trans\s*\(/.test(script.html()||"");
  });
  const hasGTM =
    lowerHtml.includes("googletagmanager.com/gtm.js") ||
    /gtm-[a-z0-9]+/i.test(html);
  const hasGA =
    lowerHtml.includes("google-analytics.com") ||
    lowerHtml.includes("gtag(") ||
    /ga-[a-z0-9-]+/i.test(html) ||
    /g-[a-z0-9]{8,}/i.test(html);

  const trackingScripts: string[] = [];
  if (hasNaverConversionScript) trackingScripts.push("네이버 전환스크립트(wcs)");
  if (hasGTM) trackingScripts.push("Google Tag Manager");
  if (hasGA) trackingScripts.push("Google Analytics");
  if (lowerHtml.includes("connect.facebook.net") || lowerHtml.includes("fbq("))
    trackingScripts.push("Meta Pixel");
  if (lowerHtml.includes("kakaopixel") || lowerHtml.includes("kakao.com/k_track"))
    trackingScripts.push("카카오 픽셀");

  // ===== v26 끝 =====

  const viewportMeta =
    $('meta[name="viewport" i]').attr("content")?.trim() || "";
  const hasFavicon =
    $('link[rel="icon"], link[rel="shortcut icon"]').length > 0;

  // v46-W1: 네이버 서치어드바이저 소유 확인 메타태그
  const naverSiteVerification =
    $('meta[name="naver-site-verification" i]').length > 0;

  // v46-W1: RSS 피드 링크
  const rssLink =
    $('link[type="application/rss+xml"]').attr("href")?.trim() || "";

  // v46-W1: 지도 임베드 감지 (iframe src 기준)
  let hasMapEmbed = false;
  $("iframe").each((_, el) => {
    const src = ($(el).attr("src") || "").toLowerCase();
    if (
      src.includes("map.naver.com") ||
      src.includes("maps.google") ||
      src.includes("google.com/maps") ||
      src.includes("map.kakao.com")
    ) {
      hasMapEmbed = true;
    }
  });

  // v46-W1: 네이버 플레이스 링크 감지
  let hasNaverPlaceLink = false;
  $("a[href]").each((_, el) => {
    try {
      const u=new URL($(el).attr("href")||"",finalUrl);
      if((u.hostname==="place.naver.com" || u.hostname.endsWith(".place.naver.com")) && /\/\d+(?:\/|$)/.test(u.pathname)) hasNaverPlaceLink=true;
    } catch { /* invalid link */ }
  });

  const siteEditing=captureSiteEditing($,finalUrl,res.headers);
  // 구조화 데이터와 지도 임베드를 읽은 뒤, 본문 텍스트 분석에서만 제외합니다.
  $("script, style, noscript, iframe").remove();

  // v46-W2: H1 개수 (네이버 기준: 2개 이상 경고)
  const h1Count = $("h1").length;

  const h1 = $("h1")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 10);

  const h2 = $("h2")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 20);

  const h3 = $("h3")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean)
    .slice(0, 20);

  const hiddenControl='[hidden],[aria-hidden="true"],.displaynone,[style*="display: none" i],[style*="display:none" i]';
  const buttonLabels = $("button, a, [role='button'], input[type='submit']")
    .slice(0, 800)
    .map((_, el) => {
      const $el = $(el);
      if($el.closest(hiddenControl).length)return "";
      const visible=$el.find(hiddenControl).length?$el.clone().find(hiddenControl).remove().end():$el;
      const text =
        visible.text().replace(/\s+/g, " ").trim() ||
        $el.attr("value")?.trim() ||
        $el.attr("aria-label")?.trim() ||
        "";
      return text;
    })
    .get()
    .filter((text) => text.length > 0 && text.length < 40);
  // Preserve late enrollment actions in both the checklist and the AI input.
  if(academyIdentity.test([title,...h1].join(' '))){
    buttonLabels.sort((a,b)=>Number(enrollment.test(b))-Number(enrollment.test(a)));
  }
  const buttons = buttonLabels.slice(0, 80);
  const product = Boolean(productDiscovery?.commerce);
  const ctaButtons = primaryActions((product?buttonLabels:buttons).filter((b) => {
    const lower = b.toLowerCase();
    return CTA_KEYWORDS.some((k) => lower.includes(k.toLowerCase()));
  }),product).slice(0,80);

  // 링크 분류
  const allLinks = $("a")
    .map((_, el) => $(el).attr("href") || "")
    .get()
    .filter(Boolean);

  let internalLinkCount = 0;
  let externalLinkCount = 0;
  let hostname = "";
  try {
    hostname = new URL(url).hostname;
  } catch {
    // ignore
  }
  for (const link of allLinks) {
    try {
      if (link.startsWith("/") || link.startsWith("#")) {
        internalLinkCount++;
      } else if (link.startsWith("http")) {
        const linkHost = new URL(link).hostname;
        if (linkHost === hostname) internalLinkCount++;
        else externalLinkCount++;
      }
    } catch {
      // ignore invalid URLs
    }
  }

  const links = allLinks.slice(0, 50);
  // v46-W2: 프로토콜 혼용·접근 제한 링크 판정용 원본 href (# · javascript: 포함)
  const anchorHrefs = allLinks.slice(0, 500);

  // 이미지 alt 텍스트도 수집 (이미지로만 만든 사이트 대응)
  const imageAlts = $("img")
    .map((_, el) => $(el).attr("alt")?.trim() || "")
    .get()
    .filter((alt) => alt.length > 0 && alt.length < 100)
    .slice(0, 30);

  // v46-W2: thin content 판정용 원본 길이 (slice 전)
  const textBody = $("body").clone();
  // Forms have a separate label-only inventory. Consent boilerplate and entered
  // textarea/select values must not become the site's service or answer copy.
  textBody.find("form,input,textarea,select").remove();
  textBody.find(CONSENT_WIDGET_SELECTOR).remove();
  textBody.find("br").replaceWith("\n");
  textBody.find("p,div,section,article,header,footer,nav,aside,h1,h2,h3,h4,h5,h6,li,tr,td,th,dt,dd,blockquote").each((_,el)=>{ $(el).prepend("\n").append("\n"); });
  const fullBodyText = textBody.text().replace(/[^\S\n]+/g, " ").replace(/ *\n */g,"\n").replace(/\n{2,}/g,"\n").trim();
  const bodyTextLength = fullBodyText.length;
  const bodyText = fullBodyText.slice(0, 12000);

  const imageCount = $("img").length;
  const imageWithoutAlt = $("img").filter((_, el) => {
    const alt = $(el).attr("alt");
    return alt === undefined;
  }).length;

  const imagesEmptyAlt = $("img[alt]").filter((_,el)=>!($(el).attr("alt")||"").trim()).length;

  const hasForm = $("form, input, textarea, select").length > 0;

  // 봇 차단 / 빈 SPA 감지 - 한글 + 영문 모두 검사
  const scriptCountFromHtml = (html.match(/<script/gi) || []).length;
  const isJsHeavy =
    bodyText.length < 300 && scriptCountFromHtml > 5;

  // A short page can be valid. Reject only when the response has no usable content signals.
  if (!bodyText.trim() && !title.trim() && !description.trim() && imageAlts.length === 0) {
    throw new Error(
      "사이트에서 충분한 콘텐츠를 추출하지 못했습니다. JavaScript로만 렌더링되는 SPA 사이트(React/Vue/Angular)이거나 봇 접근이 차단되었을 수 있습니다."
    );
  }

  const hasReviewKeyword =
    /후기|리뷰|평점|고객사|사례|testimonial|review|stars?/i.test(bodyText);
  const hasPriceKeyword =
    /가격|비용|요금|견적|상담|문의|price|pricing|quote|cost/i.test(bodyText);
  const hasTrustKeyword =
    /인증|수상|파트너|도입|고객사|미디어|보증|검증|공식|특허|award|certified|trusted|partner/i.test(
      bodyText
    );
  const hasContactInfo =
    /(\d{2,4}[-\s]?\d{3,4}[-\s]?\d{4})|([\w.+-]+@[\w-]+\.[\w.-]+)/.test(
      bodyText
    );

  return {
    url,
    finalUrl,
    productDiscovery,
    diagnosticSeed,
    businessDocuments,
    businessLinks,
    siteEditing,
    officialSeoEvidence,
    seoEvidence: {capturedAt:new Date().toISOString(),titleCount,descriptionCount,canonicals,robotsMeta,xRobotsTag:res.headers.get("x-robots-tag")||"",htmlLang:$("html").attr("lang")||"",jsonLdErrors,microdataCount,rdfaCount,imagesMissingAlt:imageWithoutAlt,imagesEmptyAlt,robots,httpStatus:res.status},
    detectedEncoding,
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    ogSiteName,
    faviconUrl,
    keywords,
    // v26: 네이버 AI 광고 준비도 점검용
    jsonLdSchemas,
    schemaTypes,
    schemaHasDescription,
    schemaHasName,
    schemaHasPrice,
    schemaHasRating,
    trackingScripts,
    hasNaverConversionScript,
    hasGTM,
    hasGA,
    h1,
    h2,
    h3,
    buttons,
    ctaButtons,
    links,
    bodyText,
    ...(communityContext?{communityContext}:{}),
    imageAlts,
    imageCount,
    imageWithoutAlt,
    hasForm,
    hasReviewKeyword,
    hasPriceKeyword,
    hasTrustKeyword,
    hasContactInfo,
    viewportMeta,
    hasFavicon,
    naverSiteVerification,
    rssLink,
    hasMapEmbed,
    hasNaverPlaceLink,
    scriptCount: scriptCountFromHtml,
    internalLinkCount,
    externalLinkCount,
    isJsHeavy,
    // v46-W2: 수집·색인 기술 진단용
    responseTimeMs,
    pageSizeBytes,
    contentTypeOk,
    redirectChain,
    selfRedirect,
    h1Count,
    anchorHrefs,
    headSyncScripts,
    headStylesheets,
    bodyTextLength,
  };
}
