import { websiteHttp } from "./security/safeFetch";
import type { RobotsObservation } from "./robotsRules";
import { load } from "cheerio";

// A custom missing-page response remains non_text. A visible home link can
// corroborate an empty root's exact destination, never authorize a crawl.
export function missingPageHome(html:string){
  if(!html||html.length>16384||!/<html[\s>]/i.test(html)||
     /(?:user-agent|disallow|allow|crawl-delay|sitemap)\s*:|captcha|access denied|접근.{0,10}(?:금지|제한|차단)|로그인|인증이 필요/i.test(html))return;
  const $=load(html);
  if($('base,meta[name="robots"],form,iframe,meta[http-equiv="refresh"]').length)return;
  $('script,style,noscript,template,[hidden],[aria-hidden="true"]').remove();
  const text=$('body').text().replace(/\s+/g,' ');
  if(!/(?:페이지를 찾을 수 없|요청하신 페이지가 없|page not found|404 not found)/i.test(text))return;
  const paths=$('body a[href]').toArray().filter(a=>/^(?:첫\s*화면|홈|메인|메인\s*페이지|홈페이지|home|back to home)(?:으로)?(?:\s*(?:이동|돌아가기))?$/i.test($(a).text().trim()))
    .map(a=>$(a).attr('href')||'');
  return paths.length===1&&/^\/[a-z0-9/._-]{1,80}$/i.test(paths[0])&&!paths[0].includes('//')&&!paths[0].includes('..')?paths[0]:undefined;
}

export async function observeRobots(
  url: string,
  userAgent: string,
  redirect: RequestRedirect = 'follow',
): Promise<RobotsObservation> {
  const target = new URL("/robots.txt", url).href;
  const base = { url: target, observedAt: new Date().toISOString() };
  try {
    const response = await websiteHttp.fetch(target, {
      headers: { "User-Agent": userAgent },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
      redirect,
    });
    const httpStatus = response.status;
    if (httpStatus >= 400 && httpStatus < 500 && httpStatus !== 429)
      return { ...base, httpStatus, status: "missing" };
    if (!response.ok) return { ...base, httpStatus, status: "http_error" };
    const contentType = response.headers.get("content-type") || "";
    if (/html/i.test(contentType)) {
      const home=httpStatus===200&&response.url===target&&!response.headers.has('x-robots-tag')&&
        !response.headers.has('cf-mitigated')&&Number(response.headers.get('content-length'))<=16384
        ?missingPageHome(await response.text()):undefined;
      return { ...base, httpStatus, status: "non_text", ...(home?{missingPageHome:home}:{}) };
    }
    const text = await response.text();
    if (text.length > 262144)
      return { ...base, httpStatus, status: "too_large" };
    if (/^\s*<(?:!doctype|html)/i.test(text))
      return { ...base, httpStatus, status: "non_text" };
    return { ...base, httpStatus, status: "ok", text };
  } catch {
    return { ...base, status: "unavailable" };
  }
}
