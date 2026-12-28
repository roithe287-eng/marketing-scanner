import {load} from 'cheerio';
import {publicAcademyReader,publicUrl,websiteHttp} from './security/safeFetch';
import {academyOrigin,academyHome,publicAcademyPage} from './security/academyGuest';
import {evaluateRobots,type RobotsObservation} from './robotsRules';
import {observeRobots} from './observeRobots';
import {AccessError} from './security/request';

const relay='https://sso.pagoda21.com/svc/tk/Auth.do';
const back=academyOrigin+'/sso/sso_identify.do';
const stop=()=>new AccessError(422,'학원 공개 페이지의 이동 경로를 확인하지 못했습니다.');
function permitted(policy:RobotsObservation,u:URL){
  if(new URL(policy.url).origin!==u.origin)return false;
  if(policy.status==='missing')return [404,410].includes(policy.httpStatus||0);
  if(policy.status!=='ok')return false;
  const rules=policy.text||'';
  // Opaque return parameters occur only on the exact two guest transit paths.
  // Path-only rules cannot depend on them. Keep the normal strict parser for
  // query, wildcard, encoded or end-anchored rules and every other URL.
  const transit=[relay,back].includes(u.origin+u.pathname);
  const simple=rules.split(/\r?\n/).every(line=>!/^\s*(?:allow|disallow)\s*:/i.test(line)||/^\s*(?:allow|disallow)\s*:\s*[a-z0-9/._-]*\s*$/i.test(line));
  return evaluateRobots(rules,'JinjjaScanner',u.pathname+(transit&&simple?'':u.search)).allowed===true;
}
function nextHop(res:Response,from:URL,expected:string,keys:string[]){
  const loc=res.headers.get('location');
  if(!loc||![301,302,303,307,308].includes(res.status)||res.headers.has('cf-mitigated'))throw stop();
  const u=publicUrl(new URL(loc,from).href);
  if(u.origin+u.pathname!==expected||u.hash||[...u.searchParams.keys()].some(k=>!keys.includes(k)||u.searchParams.getAll(k).length!==1))throw stop();
  return u;
}
export function publicAcademyHome(html:string,url:string){
  if(url!==academyOrigin+'/'||html.length>16384)return;
  const $=load(html);
  if($('base,form,iframe,meta[name=robots i],meta[http-equiv=refresh i]').length)return;
  if($('link[rel=canonical i]').length===1&&$('link[rel=canonical i]').attr('href')===academyHome&&
    !$('body').clone().find('script,style,noscript').remove().end().text().trim())return academyHome;
}

/** Follow only a server-issued, anonymous round trip back to the original public page.
 * No sign-in, form submission, credential forwarding, or persistence of intermediate URLs. */
export async function readPublicAcademyPage(url:string,policy:RobotsObservation,agent:string){
  const start=publicUrl(url);
  if(!publicAcademyPage(start)||!permitted(policy,start))throw new AccessError(422,'사이트 수집 규칙에서 접근 제한');
  const visit=publicAcademyReader();
  const page=await visitPublicPath(start,visit,policy,agent);
  if(page.status<300||page.status>=400)return page;
  // A public course can redirect once to the same course with a default campus.
  if(start.href===academyHome||start.searchParams.has('brancode'))throw stop();
  const selected=nextHop(page,start,start.origin+start.pathname,['brancode',...start.searchParams.keys()]);
  if(!publicAcademyPage(selected)||!selected.searchParams.has('brancode')||
    [...start.searchParams].some(([k,v])=>selected.searchParams.get(k)!==v)||!permitted(policy,selected))throw stop();
  const course=await visitPublicPath(selected,visit,policy,agent);
  if(course.status>=300&&course.status<400)throw stop();
  return course;
}

async function visitPublicPath(start:URL,visit:ReturnType<typeof publicAcademyReader>,policy:RobotsObservation,agent:string){
  const first=await visit(start,agent);
  if(first.status<300||first.status>=400)return first;
  const auth=nextHop(first,start,relay,['ac','RelayState','ifa','id']);
  const relayRules=await observeRobots(auth.href,agent,'manual');
  if(!permitted(relayRules,auth))throw new AccessError(422,'사이트 수집 규칙에서 접근 제한');
  const response=await websiteHttp.fetch(auth.href,{headers:{'User-Agent':agent},redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(4000)});
  const returned=nextHop(response,auth,back,['RelayState','failureCause','status']);
  if(!returned.searchParams.has('failureCause')||!permitted(policy,returned))throw stop();
  const toPage=await visit(returned,agent);
  const final=nextHop(toPage,returned,start.origin+start.pathname,[...start.searchParams.keys()]);
  if(final.href!==start.href)throw stop();
  return visit(start,agent);
}
