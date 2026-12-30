import type {MarketingReport} from './reportSchema';
import type {AdminRecord} from './verificationRecord';
import type {ExtractedWebsiteData} from './extractWebsite';
import {siteIdentity} from './siteIdentity';
type Fields=Pick<ExtractedWebsiteData,'title'|'description'|'h1'|'bodyText'>;
const clean=(s:string)=>s.toLowerCase().normalize('NFKC').replace(/\s+/g,'');
export function pageKeywords(page:Fields,r:Pick<MarketingReport,'answerContentPlan'>){
 const plan=r.answerContentPlan,seen=new Set<string>();
 if(!plan)return [];
 const keys=[plan.primaryKeyword,...plan.secondaryKeywords];
 return keys.flatMap(x=>{
   if(!x||seen.has(clean(x.term))||x.term.length>35||/[<>@\r\n]|https?:|0\d{8,}/i.test(x.term)||!x.evidence.some(e=>clean(e.text).includes(clean(x.term))))return [];
   seen.add(clean(x.term));
   const labels=['제목','설명','H1','본문'].filter((_,i)=>clean([page.title,page.description,page.h1.join(' '),page.bodyText][i]||'').includes(clean(x.term)));
   return [{term:x.term,labels}];
 });
}
export function licensed(env=process.env){
 const until=env.NAVER_ORGANIC_REPORT_RIGHTS_UNTIL||'';
 return env.NAVER_ORGANIC_COMMERCIAL_STORAGE==='approved'&&env.NAVER_ORGANIC_SOURCE_RIGHTS==='approved'&&
   /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(until)&&Date.parse(until)>Date.now();
}
export function organicObservation(data:any,id:string,host:string,word:string,now=Date.now()){
 const t=data?.tasks?.[0],p=t?.result?.[0];
 if(data?.status_code!==20000||t?.status_code!==20000||t.id!==id||t?.data?.se!=='naver'||t?.data?.se_type!=='organic'||!p||
   !['naver.com','search.naver.com','m.search.naver.com'].includes(p.se_domain)||p.spell?.keyword||clean(String(p.keyword||''))!==clean(word)||
   !Array.isArray(p.items)||!['mobile','desktop'].includes(t.data.device))return null;
 const ts=Date.parse(p.datetime);
 if(!Number.isFinite(ts)||ts>now+60000||now-ts>7*86400000)return null;
 const valid=p.items.filter((v:any)=>v?.type==='organic'&&Number.isInteger(v.rank_group)&&v.rank_group>=1&&v.rank_group<=20&&siteIdentity(v.url)?.host);
 if(!valid.length)return null;
 const ranks=valid.filter((v:any)=>siteIdentity(v.url)?.host===host).map((v:any)=>v.rank_group);
 const unique=new Set(valid.map((v:any)=>v.rank_group));
 const depth=unique.size;
 if(!ranks.length&&Math.max(...Array.from(unique) as number[])!==depth)return null;
 return {word,rank:ranks.length?Math.min(...ranks):null,depth,device:t.data.device==='mobile'?'모바일':'PC',date:new Date(ts).toISOString().slice(0,10)};
}
// Only read existing, licensed tasks on the fixed vendor host. No new orders, ad URLs, raw SERPs or titles.
export async function keywordReview(entry:AdminRecord,keys:ReturnType<typeof pageKeywords>,read:typeof fetch=fetch,env=process.env){
 const identity=siteIdentity(entry.url);
 if(!identity||identity.shared||!keys.length)return;
 const stage=entry.stages[2];
 if(stage.state!=='보류')return;
 stage.result='실측 보류 · 자사 페이지 키워드 '+keys.length+'개';
 stage.detail=keys.map(k=>k.term+' ['+(k.labels.join('·')||'상품·보완 자료')+']').join(' / ')+' · 검색 순위·검색량·광고 집행은 미확인';
 if(!licensed(env)||!env.DATAFORSEO_LOGIN||!env.DATAFORSEO_PASSWORD||!env.DATAFORSEO_NAVER_TASKS)return;
 try{
  const index=JSON.parse(env.DATAFORSEO_NAVER_TASKS);
  const row=index[identity.host];
  const key=keys.find(k=>typeof row?.[k.term]==='string'&&/^[0-9a-f-]{36}$/i.test(row[k.term]));
  if(!key)return;
  const id=row[key.term];
  const res=await read('https://api.dataforseo.com/v3/serp/naver/organic/task_get/regular/'+id,{
   method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4000),
   headers:{Authorization:'Basic '+Buffer.from(env.DATAFORSEO_LOGIN+':'+env.DATAFORSEO_PASSWORD).toString('base64')}});
  if(!res.ok)return;
  const fact=organicObservation(await res.json(),id,identity.host,key.term);
  if(!fact||!licensed(env))return;
  entry.keywordProvider='dataforseo';
  stage.state=keys.length===1?'성공':'부분 완료';
  stage.result='네이버 자연검색 · '+fact.word+' · '+(fact.rank?fact.rank+'위':fact.depth+'건 내 미발견');
  stage.detail='DataForSEO · '+fact.date+' UTC · '+fact.device+' · 자연검색 1개 질의 관측. 광고 순위와 월간 검색량은 미확인.';
 }catch{/* Never replace a missing observation with a rank of zero. */}
}
