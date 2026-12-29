import {createHmac,timingSafeEqual} from 'node:crypto';
import type {MarketingReport} from './reportSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
import {BriefingDataSchema, type BriefingRow,type BriefingData,type BriefingSnapshot} from './naverBriefingSchema';
import {briefingSummary,briefingTarget,cleanQuestion,planQuestions} from './naverBriefingReview';
import {observedOperator} from './observedLabels';
import {measurementBrand} from './reviewDefaults';
import {budgetFetch,remainingBudget,withBudget} from './runtime/budget';
import {siteIdentity} from './siteIdentity';
import {canonicalPage} from './geoComparison';

const endpoint='https://api.apify.com/v2/acts/leoworks~naver-ai-briefing-monitor/run-sync-get-dataset-items';
const fields='query,hasBriefing,brandMentions,citations,checkedAt,error';
const maxBytes=384*1024;

// Server only. A token, a general Search API authorization or a client flag is insufficient.
// The two grants must cover the named provider and paid reporting (including exports).
function permission(){
  const env=process.env;
  const until=env.NAVER_BRIEFING_RIGHTS_UNTIL||'';
  const key=env.NAVER_BRIEFING_REPORT_SECRET?.trim();
  if(env.NAVER_BRIEFING_PROVIDER_AUTHORIZED!=='true'||env.NAVER_BRIEFING_CLIENT_REPORTS_AUTHORIZED!=='true'||
    !key||key.length<32||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(until))return;
  const expiry=Date.parse(until);
  if(!(expiry>Date.now())||new Date(expiry).toISOString().replace('.000Z','Z')!==until)return;
  return {key,expiry};
}

function seal(url:string,data:BriefingData,key:string){
  return createHmac('sha256',key).update(JSON.stringify(['naver-briefing-v1',canonicalPage(url),BriefingDataSchema.parse(data)])).digest('hex');
}

// A submitted share request cannot turn user-edited decisions into provider evidence.
export function verifiedBriefing(report:MarketingReport):MarketingReport{
  if(!report.naverBriefing)return report;
  const {naverBriefing:snapshot,...rest}=report;
  const auth=permission();
  if(!auth||!briefingSummary(report))return rest;
  const signature=Buffer.from(snapshot.seal,'hex');
  const trusted=Buffer.from(seal(report.url,snapshot.data,auth.key),'hex');
  return signature.length===trusted.length&&timingSafeEqual(signature,trusted)?report:rest;
}

type RecordValue=Record<string,unknown>;
function record(v:unknown):v is RecordValue{return !!v&&typeof v==='object'&&!Array.isArray(v);}
const normalize=(value:string)=>value.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
function mentionIn(value:unknown,brand:string){
  // Exactly one requested brand, no competitors. A recommendation or a source title is not a mention.
  if(!Array.isArray(value)||value.length!==1||!record(value[0]))return null;
  const row=value[0];
  const labels=[row.brand,row.name,row.brandName].filter(x=>x!==undefined);
  if(labels.some(x=>typeof x!=='string'||normalize(x)!==normalize(brand)))return null;
  return typeof row.mentioned==='boolean'?row.mentioned:null;
}
function citedIn(value:unknown,site:string){
  if(!Array.isArray(value)||!value.length)return null;
  let incomplete=false;
  for(const item of value){
    if(!record(item)||typeof item.url!=='string'||item.url.length>4096){incomplete=true;continue;}
    const source=siteIdentity(item.url);
    if(!source||source.shared&&!source.tenant||/^(?:search\.naver\.com|m\.search\.naver\.com|naver\.me|me2\.do|bit\.ly|t\.co|url\.kr|l\.facebook\.com)$/.test(source.host)){
      incomplete=true;continue;
    }
    const url=new URL(item.url);
    if(url.port||[...url.searchParams.keys()].some(k=>/^(?:url|redirect|redirect_uri|returnUrl|target|dest|to)$/i.test(k))){incomplete=true;continue;}
    // Match the actual hostname, never a domain appearing in a path, query or title.
    const observed=source.shared?source.host+'/'+source.tenant:source.host;
    if(observed===site)return true;
    if(!source.shared&&(source.host.endsWith('.'+site)||site.endsWith('.'+source.host)))incomplete=true;
  }
  return incomplete?null:false;
}

const unknown=(question:string):BriefingRow=>({question,state:'unknown',checkedAt:null,mention:null,citation:null});

export function interpretBriefing(input:unknown,queries:string[],brand:string,site:string,started:number,now:number):BriefingRow[]{
  const records=Array.isArray(input)?input.filter(record):[];
  return queries.map(question=>{
    const candidates=records.filter(row=>row.query===question);
    const row=candidates[0];
    if(candidates.length!==1||!row||row.error||typeof row.hasBriefing!=='boolean'||typeof row.checkedAt!=='string'||
      !/(?:Z|[+-]\d\d:\d\d)$/.test(row.checkedAt))return unknown(question);
    const time=Date.parse(row.checkedAt);
    if(!Number.isFinite(time)||time<started-60000||time>now+60000)return unknown(question);
    const checkedAt=new Date(time).toISOString();
    if(!row.hasBriefing)return {...unknown(question),state:'absent',checkedAt};
    return {question,state:'shown',checkedAt,mention:mentionIn(row.brandMentions,brand),citation:citedIn(row.citations,site)};
  });
}

async function readFields(response:Response):Promise<unknown>{
  if(!response.ok||!response.body||!response.headers.get('content-type')?.toLowerCase().includes('application/json')||
    Number(response.headers.get('content-length'))>maxBytes)return null;
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let size=0,body='';
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;if(size>maxBytes)return null;
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode());
  }finally{await reader.cancel().catch(()=>{});}
}

type PublicPage=Pick<ExtractedWebsiteData,'url'|'finalUrl'|'ogSiteName'|'imageAlts'|'title'|'description'|'bodyText'|'collectionNotice'|'industryDecision'>;
export async function measureBriefing(page:PublicPage,plan:MarketingReport['answerContentPlan']):Promise<BriefingSnapshot|undefined>{
  const auth=permission(),token=process.env.NAVER_BRIEFING_APIFY_TOKEN?.trim();
  if(!auth||!token||page.collectionNotice||page.industryDecision?.status!=='matched'||!plan?.primaryKeyword||
    plan.source!=='own-page'||plan.mode==='limited'||canonicalPage(page.finalUrl)!==canonicalPage(plan.targetUrl))return;
  const site=briefingTarget({url:page.finalUrl});
  const brand=cleanQuestion(measurementBrand(page.finalUrl,observedOperator(page),page.title,page.description));
  if(!site||site.length>300||!brand||brand.length>48||!/[a-z가-힣]/i.test(brand)||/[<>@:/\\|=]/.test(brand)||
    /^(?:홈페이지|메인|공식몰|공식 홈페이지|쇼핑몰|home|main|untitled)$/i.test(brand))return;
  const queries=planQuestions(plan).map(q=>q.question).filter(q=>q.length>=5&&!/[@=\\/]|(?:비밀번호|인증번호|접속코드|계좌번호)/.test(q));
  if(!queries.length)return;
  const started=Date.now(),budget=Math.floor(Math.min(30000,remainingBudget()-4000,auth.expiry-started-2000));
  if(budget<7500)return;
  const endpointUrl=new URL(endpoint);
  endpointUrl.search=new URLSearchParams({
    format:'json',fields,timeout:String(Math.floor(budget/1000)-2),
    maxTotalChargeUsd:(queries.length*0.015).toFixed(3),
  }).toString();
  let rows=queries.map(unknown);
  try{
    rows=await withBudget(budget,async()=>{
      const response=await budgetFetch(endpointUrl,{
        method:'POST',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','Accept':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({queries,brandNames:[brand],competitorNames:[],includeAds:false,surface:'pc',residentialFallback:false,proxyConfiguration:{useApifyProxy:false},maxConcurrency:3}),
      });
      return interpretBriefing(await readFields(response),queries,brand,site,started,Date.now());
    });
  }catch{/* Keep the diagnostic available. Never log the response or a provider exception. */}
  if(!permission())return;
  const data=BriefingDataSchema.parse({provider:'leoworks-pc-v1',brand,site,rows});
  return {data,seal:seal(page.url,data,auth.key)};
}
