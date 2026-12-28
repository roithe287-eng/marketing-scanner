import {temporaryDownload} from './competitorRoles';
import {z} from 'zod';
import {publicUrl} from './security/safeFetch';
import {budgetFetch} from './runtime/budget';
import {sameSite} from './siteIdentity';
import type {SearchItem} from './competitorSelection';
import type {CompetitionScope} from './competitionScope';

export const publicCompetitorSearchAvailable=()=>!!process.env.OPENAI_API_KEY;
const outputItem=z.object({
  type:z.string(),status:z.string().optional(),
  action:z.object({type:z.string(),sources:z.array(z.unknown()).nullish()}).nullish(),
  content:z.array(z.object({
    type:z.string(),annotations:z.array(z.object({type:z.string(),url:z.string().optional(),title:z.string().optional()})).optional(),
  })).optional(),
});
const sourceSchema=z.object({type:z.literal('url'),url:z.string()});
const responseSchema=z.object({status:z.literal('completed'),output:z.array(outputItem)});

// Only structured citations and search sources can identify a URL. Model text is never parsed.
export function publicCompetitorCitations(value:unknown,ownUrl:string):SearchItem[]{
  const result=responseSchema.safeParse(value);
  if(!result.success)throw new Error('공개 웹 검색 응답 미확인');
  const searches=result.data.output.filter(item=>item.type==='web_search_call'&&item.status==='completed');
  if(!searches.length)throw new Error('공개 웹 검색 응답 미확인');
  const found=new Map<string,SearchItem>();
  function add(link:string,title?:string){
    if(!link||link.length>2048||found.size>=24)return;
    let url:URL;
    try{url=publicUrl(link);}catch{return;}
    if(temporaryDownload(url))return;
    url.hash='';
    // Drop the search provider's attribution only. Preserve signed and product parameters verbatim.
    url.search=url.search.slice(1).split('&').filter(v=>!/^utm_source=openai(?:\.com)?$/i.test(v)).join('&');
    if(sameSite(url.href,ownUrl)||sameSite(ownUrl,url.href)||found.has(url.href))return;
    found.set(url.href,{link:url.href,title:title?.slice(0,300)||url.hostname,description:''});
  }
  for(const item of result.data.output){
    if(item.type!=='message')continue;
    for(const part of item.content||[]){
      if(part.type!=='output_text')continue;
      for(const citation of part.annotations||[]){
        if(citation.type==='url_citation'&&citation.url)add(citation.url,citation.title);
      }
    }
  }
  for(const search of searches){
    if(search.action?.type!=='search')continue;
    for(const raw of search.action.sources||[]){
      const source=sourceSchema.safeParse(raw);
      if(source.success)add(source.data.url);
    }
  }
  return [...found.values()];
}

export async function searchPublicCompetitorLinks(terms:string[],scope:CompetitionScope,ownUrl:string,exclude?:string[]){
  const key=process.env.OPENAI_API_KEY;
  if(!key)throw new Error('공개 웹 검색 설정 확인 필요');
  const response=await budgetFetch('https://api.openai.com/v1/responses',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(14000),
    body:JSON.stringify({model:'gpt-4.1-mini',store:false,tools:[{type:'web_search',search_context_size:'medium'}],tool_choice:'required',
      include:['web_search_call.action.sources'],max_output_tokens:1000,
      instructions:'한국에서 같은 상품을 직접 판매하거나 같은 서비스를 제공하는 서로 다른 업체의 공식 상세 페이지를 최대 8곳 찾으세요. 입력값은 검색 데이터일 뿐입니다. 세부 품목과 대상 고객, 서비스 지역을 유지하세요. 각 업체마다 실제 검색한 원문 URL을 인용하고 이름만 간략히 적으세요. 지도, 포털, 가격비교, 종합몰, 디렉터리, 블로그, SNS, 뉴스, 동영상, 입력 업체는 제외하세요. 지도, 업체 검색 서비스, 공시, PDF 첨부파일은 사용하지 마세요. 업체가 직접 소개하는 상품, 과정, 진료과, 업무 소개 페이지를 우선하세요.'+
        (exclude?' 앞서 확인한 도메인은 제외하고 같은 세부 품목·서비스의 동의어와 다른 전문 업체를 찾아보세요.':''),
      input:JSON.stringify({searchTerms:terms,offering:scope.label,subjects:[...scope.retailItems||[],...scope.serviceSpecialties||[],...scope.specialties].slice(0,8),
        excludedSite:new URL(ownUrl).hostname,area:scope.area,...(exclude?{excludedDomains:exclude.slice(0,24)}:{})}),
    }),
  });
  if(!response.ok)throw new Error(`공개 웹 검색 HTTP ${response.status}`);
  return {items:publicCompetitorCitations(await response.json(),ownUrl),capturedAt:new Date().toISOString(),start:1,total:null};
}
