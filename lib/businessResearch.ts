import {within} from './pageRegions';
import {naverReportSearchAllowed} from './naverReportPolicy';
import {restoreStreamedHtml} from './streamedHtml';
import * as cheerio from 'cheerio';
import iconv from 'iconv-lite';
import {BusinessDocumentSchema,type BusinessDocument} from './businessContext';
import {captureContentSections} from './contentSections';
import {ownPublicUrl} from './productDiscovery';
import {websiteHttp,publicUrl} from './security/safeFetch';
import {observeRobots} from './observeRobots';
import {evaluateRobots,type RobotsObservation} from './robotsRules';
import {withBudget,budgetSignal} from './runtime/budget';
import {getScannerContactUrl} from './siteConfig';
import {searchNaverWeb} from './naverWebSearch';
import {isConsentBoilerplate} from './contentBoilerplate';
import {publicBusinessSections} from './publicBusinessSections';
import {fortunePersonalData,fortuneTopic} from './fortuneService';
import {pageRegion} from './pageRegions';
import {hairGoodsIdentity} from './hairGoods';
import {classificationText} from './websiteIdentity';

// Researched public URLs are discovery hints, never pre-written findings or score overrides.
const researchPaths:Record<string,string[]>={
  'sydneydutyfree.com.au':['/ko/pages/faq','/ko/pages/about-us','/ko/blogs/service/free-luggage-storage'],
  'sdfkorea.com':['/shopinfo/guide.html'],
  'pure-australia.com':['/collections/oznex','/pages/ldv20-official-information','/products/ldv20'],
  'tripozzy.com':['/fit/38567','/fit/42511','/fit/40674'],
  'pumyang.com':['/oversea/01/','/oversea/02/','/oversea/03/','/international/01/','/international/02/','/oversea/04/','/customer/07/','/customer/02/'],
};
const UA=`JinjjaScanner/1.0 (+${getScannerContactUrl()})`;
const host=(u:URL)=>u.hostname.toLowerCase().replace(/^www\./,'');
const clean=(v:unknown,max=600)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
export const hasBusinessResearch=(url:string)=>{try{return !!researchPaths[host(new URL(url))];}catch{return false;}};

/** Follow observed explanatory links only; never invent a site's service paths. */
export function captureBusinessLinks(html:string,url:string):string[]{
  const $=cheerio.load(html),groups=new Map<number,string[]>();
  restoreStreamedHtml($);
  const headings=$('title,h1').map((_,el)=>$(el).text()).get().join('\n');
  const hairStore=hairGoodsIdentity(url,headings,classificationText(headings),[],[]);
  const hairGuides=new Map<number,string>();
  const fortune=fortuneTopic.test($('title,h1').text()+' '+($('meta[name="description"]').attr('content')||''));
  const hiddenLink=within($,'[hidden],[aria-hidden="true"]');
  $('a[href]').slice(0,500).each((_,el)=>{
    const a=$(el),raw=a.attr('href')||'',target=ownPublicUrl(raw,url);
    if(!target||raw.startsWith('#')||target.href===new URL(url).href||hiddenLink(el))return;
    const refundPath=fortune&&/\brefund\b/i.test(target.pathname);
    if((!refundPath&&/policy/i.test(target.pathname))||/(?:logout|delete|remove|unsubscribe|write|modify|edit|submit|download|privacy|review|testimonial|account|\/my(?:\/|$)|\/results?(?:\/|$)|checkout|payment|login)/i.test(target.pathname)||/\.(?:pdf|zip|png|jpe?g|mp4)$/i.test(target.pathname))return;
    if([...target.searchParams.keys()].some(k=>/token|auth|session|email|phone|password|action|mode/i.test(k)))return;
    const label=clean(a.text()||a.find('img[alt]').attr('alt'),100),text=label+' '+target.pathname;
    if(hairStore&&!/협찬|도매/.test(label)){
      const topic=/(?:컬러|칼라|색상)\s*(?:차트|표|샘플)/.test(label)?0
        :/구매\s*가이드|착용\s*(?:가이드|방법|법)|관리\s*가이드/.test(label)?1
          :/교환|반품|이용\s*안내\s*FAQ/i.test(label)?2:/A\s*\/\s*S/i.test(label)?3:-1;
      if(topic>=0&&!hairGuides.has(topic))hairGuides.set(topic,target.href);
    }
    const fortuneGroup=fortune&&(
      /서비스\s*상세정보|service-info/i.test(text)?0:
      /환불\s*(?:정책|안내)|(?:^|[\/_-])refund(?:[\/_-]|$)/i.test(text)?2:
      /만세력|manseoryeok/i.test(text)?1:
      fortuneTopic.test(label)&&!/(?:blog|articles?|posts?)\//i.test(target.pathname)?3:null
    );
    const group=typeof fortuneGroup==='number'?fortuneGroup:/절차|과정|준비|입원|입퇴원|이용방법|대여방법|process|guide|procedure|hospitalization|admission/i.test(text)?1:/비용|요금|견적|비급여|진료비|메뉴|이용\s*조건|faq|price|pricing|nonbenefit|menu/i.test(text)?2:/^(?:소개|회사\s*소개|센터\s*소개|센터\s*안내|사업\s*(?:영역|소개|부문|개요|분야|안내)|제품군|생산\s*품목|제품\s*목록|주력\s*제품|기업\s*정보|브랜드\s*소개|주요\s*서비스|사업장\s*소개|주요\s*생산품|사업부문별\s*소개|our\s+solutions|product\s*line|company\s*information|what\s*we\s*do|기업\s*(?:개요|소개)|주요\s*(?:사업|제품)|제품\s*(?:정보|소개|안내)|(?:our\s+)?(?:business|products|solutions)|company\s*(?:overview|profile)|주요\s*업무|전문\s*분야|업체\s*소개|about\s*us)$/i.test(label)?0:/서비스|업무\s*분야|진료\s*(?:과목|분야)|교육\s*과정|커리큘럼|사업\s*분야|service|curriculum|capabilit/i.test(text)?0:/담당|의료진|변호사|전문가|강사|구성원|사례|portfolio|case|team|about|doctor/i.test(text)?3:/이용\s*안내|문의\s*안내|상담\s*안내|진료\s*안내|운영\s*시간|영업\s*시간|오시는\s*길|주차|contact|location|hours|map/i.test(text)?4:null;
    if(group!==null&&label.length<=70)groups.set(group,[...new Set([...groups.get(group)||[],target.href])]);
  });
  const ordered=[0,1,2].flatMap(i=>[0,1,2,3,4].flatMap(key=>(groups.get(key)||[]).slice(i,i+1)));
  return [...new Set([...[0,1,2,3].flatMap(topic=>hairGuides.get(topic)||[]),...ordered])].slice(0,12);
}

/** Only public catalogue fields from a known declarative payload; no general state walk or execution. */
export function captureBusinessDocument(html:string,url:string,capturedAt=new Date().toISOString()):BusinessDocument{
  const $=cheerio.load(html),title=clean($('head > title').first().text(),300);
  restoreStreamedHtml($);
  if(/(?:privacy|policy|terms|agreement)(?:[./_-]|$)/i.test(new URL(url).pathname)&&/개인정보\s*(?:처리|취급)\s*방침|이용\s*약관|privacy\s*policy|terms\s*(?:of|and)/i.test(title+' '+$('h1,h2').text()))return BusinessDocumentSchema.parse({url,title,capturedAt,source:'merchant_html',sections:[]});
  const catalog:{heading:string;text:string}[]=[];
  // Public form labels describe the inquiry journey; never capture entered values.
  const formSections:{heading:string;text:string}[]=[];
  $('form').each((_,form)=>{
    if(['nav','header','footer'].includes(pageRegion($,form))||$(form).closest('[hidden],[aria-hidden="true"]').length)return;
    const labels=$(form).find('label,dt').toArray().map(el=>clean($(el).text(),80))
      .filter(text=>text&&text.length<=50&&!/개인정보|동의|약관/.test(text));
    if(labels.length)formSections.push({heading:'공개 상담 양식 · 입력 항목',text:'입력 항목: '+[...new Set(labels)].slice(0,12).join(' · ')});
  });
  const raw=$('script[type="application/json"]#__NEXT_DATA__').text();
  if(raw&&raw.length<1_000_000){try{
    const data=JSON.parse(raw)?.props?.pageProps?.mainData;
    if(Array.isArray(data?.banner_product_list))for(const item of data.banner_product_list.slice(0,30)){
      if(!item||item.tour_type!=='f'||!Number.isSafeInteger(item.id)||item.id<=0)continue;
      const name=clean(item.title,220),description=clean(item.short_description,350);
      if(name)catalog.push({heading:'공개 여행 상품 목록',text:clean(name+(description?' · '+description:''))});
    }
  }catch{/* Invalid catalogue data cannot become evidence. */}}
  // Remove styles/scripts and public reviews before collecting explanatory source text.
  $('script,style,noscript,template,form,blockquote,[class*="review" i],[id*="review" i],[class*="testimonial" i],[class*="comment" i],[id*="comment" i]').remove();
  // Preserve visible line boundaries before the generic section collector collapses spaces.
  $('br').replaceWith('\u001e');
  const sections=[...publicBusinessSections(html),...captureContentSections($,url).filter(s=>!s.truncated).flatMap(s=>{
    const lines=s.text.split(/\u001e+/u).flatMap(text=>text.split(/(?<=[.!?。])(?:\s+|(?=[-•]))/u));
    return lines.filter(text=>text.trim().length>=12&&text.trim().length<=600).map(text=>({heading:s.heading,text:clean(text)}));
  })];
  // Keep multiple decision conditions, rather than the first ten generic introduction lines.
  const fortune=fortuneTopic.test(title+' '+$('main h1').text())||fortuneTopic.test($('meta[name="description"]').attr('content')||'');
  const useful=(s:{text:string;heading:string})=>{
    const text=s.heading+' '+s.text;
    return (fortune&&fortunePersonalData.test(s.text)?24:0)+(fortune&&/무료 티저|리포트|열람|만세력|상담료|예약/.test(text)?10:0)+(/혈압측정|주치의 회진|협진 경과|반납.*(?:절차|확인)|픽업.*(?:시간|장소)|접수.*(?:순서|서류)|적용\(|분기 적용|진찰료 별도/.test(s.text)?25:0)+(/병원장|대표원장|원장|변호사|담당자|대표강사/.test(s.text)&&s.text.length<100&&!/^(?:전|현)\)/.test(s.text)?20:0)+(/금액|가격|요금|비용|진료비|비급여|운영시간|진료시간|입원치료|준비물|절차|정형외과전문의|상담료/.test(text)?8:0)+(/한국배송|호주배송|개인 통관|통관 가능|배송\s*비용|배송비/i.test(text)?10:0)+(/(?:한국배송|호주배송|통관|배송\s*비용|배송비|집결|취소|환불|여권|항공권|출국|봉인|AUST\s*L|ARTG)/i.test(text)?10:0)+(/포함|불포함|예약|확정|짐보관|수하물|영업시간|Liverpool|Mon\s*-\s*Sun|ingredients|caution|label|해외이사|귀국이사|견적|포장|보험|보상|freight|cargo|customs/i.test(text)?5:0);
  };
  const seen=new Set<string>();
  return BusinessDocumentSchema.parse({url,title,capturedAt,source:'merchant_html',sections:[...formSections.slice(0,2),...catalog.slice(0,6),...sections.sort((a,b)=>useful(b)-useful(a))].filter(s=>{if(isConsentBoilerplate(s.text)||seen.has(s.text)||/^[A-Z\s]{4,20}$/.test(s.text))return false;seen.add(s.text);return true;}).slice(0,16)});
}

/** Search snippets are topic hints only. No request is made to a robots-blocked merchant page. */
export async function collectRestrictedBusinessEvidence(url:string):Promise<BusinessDocument[]>{
  if(!hasBusinessResearch(url)||!naverReportSearchAllowed())return [];
  try{
    const result=await searchNaverWeb(`site:${host(publicUrl(url))}`,30);
    const seen=new Set<string>();
    return result.items.flatMap(item=>{
      const target=ownPublicUrl(item.link,url);if(!target||seen.has(target.href))return [];seen.add(target.href);
      return [BusinessDocumentSchema.parse({url:target.href,title:clean(item.title,300),capturedAt:result.capturedAt,source:'search_excerpt',sections:[{heading:'네이버 검색 요약 · 원문 미검증',text:clean(item.description)}]})];
    }).slice(0,4);
  }catch{return [];}
}

/** Same-site, robots-aware, bounded supplemental collection; failures never erase primary observations. */
export async function collectBusinessDocuments(url:string,options:{seed?:BusinessDocument;robots?:RobotsObservation;productLinks?:string[];links?:string[];nonCommerce?:boolean;commerceGuides?:boolean;budgetMs?:number}={}):Promise<BusinessDocument[]>{
  const documents:BusinessDocument[]=options.seed?[options.seed]:[];
  if(!hasBusinessResearch(url)&&!options.nonCommerce&&!options.commerceGuides)return documents;
  try{await withBudget(options.budgetMs??6000,async()=>{
    const base=publicUrl(url),rules=new Map<string,Promise<RobotsObservation>>();
    if(options.robots)rules.set(base.origin,Promise.resolve(options.robots));
    const read=async(path:string):Promise<BusinessDocument|null>=>{
      try{
        let target=ownPublicUrl(path,url);if(!target)return null;
        for(let hop=0;hop<3;hop++){
          budgetSignal()?.throwIfAborted();
          if(!rules.has(target.origin))rules.set(target.origin,observeRobots(target.href,UA));
          const observed=await rules.get(target.origin)!;
          if(observed.status!=='missing'&&(observed.status!=='ok'||evaluateRobots(observed.text||'','JinjjaScanner',target.pathname+target.search).allowed!==true))return null;
          const res=await websiteHttp.fetch(target.href,{headers:{'User-Agent':UA,Accept:'text/html,application/xhtml+xml','Accept-Language':'ko,en;q=0.8'},signal:AbortSignal.timeout(2800),redirect:'manual'});
          const location=res.headers.get('location');
          if(res.status>=300&&res.status<400&&location){await res.body?.cancel();target=ownPublicUrl(location,target.href);if(!target)return null;continue;}
          if(!res.ok||!/text\/html|application\/xhtml/i.test(res.headers.get('content-type')||''))return null;
          const bytes=Buffer.from(await res.arrayBuffer());
          const charset=(res.headers.get('content-type')?.match(/charset\s*=\s*["']?([^;"'\s]+)/i)?.[1]||'utf-8').replace(/^(ks_c_5601-1987|ksc5601)$/i,'cp949');
          const doc=captureBusinessDocument(iconv.decode(bytes,iconv.encodingExists(charset)?charset:'utf-8'),target.href);
          return doc.sections.length?doc:null;
        }
      }catch{/* Partial research remains usable; an unavailable source is not evidence of absence. */}
      return null;
    };
    let paths=researchPaths[host(base)]||options.links||[];
    if(host(base)==='sdfkorea.com')paths=[...paths,...options.productLinks?.slice(0,2)||[]];
    if(options.commerceGuides)paths=[...paths.slice(0,3),...(options.productLinks||[]).slice(0,2)];
    paths=[...new Set(paths)].filter(p=>ownPublicUrl(p,url)?.href!==base.href&&!!ownPublicUrl(p,url)).slice(0,host(base)==='pumyang.com'?8:options.nonCommerce?7:options.commerceGuides?5:3);
    // Bound per-site concurrency while keeping the existing overall deadline.
    const pending=[...paths];
    await Promise.all(Array.from({length:Math.min(3,paths.length)},async()=>{
      while(pending.length){budgetSignal()?.throwIfAborted();const path=pending.shift()!;const doc=await read(path);if(doc&&!budgetSignal()?.aborted)documents.push(doc);}
    }));
  });}catch{/* The input document still describes the original collection scope. */}
  return documents.slice(0,host(publicUrl(url))==='pumyang.com'?9:options.nonCommerce?8:options.commerceGuides?6:4);
}
