import {websiteHttp} from './lib/security/safeFetch';
import {evaluateRobots} from './lib/robotsRules';
import {captureCompetitorPage} from './lib/competitorAnalysis';
import {extractWebsite} from './lib/extractWebsite';
import {reviewIndustry} from './lib/industryClassifier';
import {buildCompetitionScope} from './lib/competitionScope';
async function run(host:string,course:string){
 const start=Date.now(), root='https://www.'+host+'/', agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
 function log(...x:unknown[]){console.log('[academy-preview]',host,Date.now()-start,JSON.stringify(x))}
 function failure(e:any){return [e.code,e.name,e.message?.slice(0,140)]}
 try{
 const r=await websiteHttp.fetch(root+'robots.txt',{headers:{'user-agent':agent},redirect:'manual',signal:AbortSignal.timeout(8500)});
 const txt=await r.text();
 log('rules',r.status,r.headers.get('content-type'),txt.length,evaluateRobots(txt,'JinjjaScanner','/'+course));
 if(r.status!==404&&(!r.ok||!evaluateRobots(txt,'JinjjaScanner','/'+course).allowed||!evaluateRobots(txt,'JinjjaScanner','/').allowed||/<html/i.test(txt)))return;
 for(const path of [course,'']){
 try{
 const p=await websiteHttp.fetch(root+path,{headers:{'user-agent':agent},redirect:'manual',signal:AbortSignal.timeout(9000)});
 const html=await p.text();const data=captureCompetitorPage(html,p.url,p.headers);
 log('page',p.status,p.url,p.headers.get('location')?.split('?')[0],html.length,data.metaTitle,data.scope);
 }catch(e){log('page error',failure(e))}
 }
 const d=await extractWebsite(root);const dec=reviewIndustry(d);log('own',d.finalUrl,d.title,d.description.slice(0,160),d.h1.slice(0,2),d.h2.slice(0,5),d.ctaButtons.slice(0,3),buildCompetitionScope({...d,industryDecision:dec}));
 }catch(e){log('error',failure(e))}
}
if(process.env.VERCEL_ENV==='preview') Promise.all([run('pagoda21.com','pagoda21/register/class/Step1Page.do?lsubjcode=01&subjcode=260'),run('ybmedu.com','toeic'),run('hackers.ac','lecture?loc=1&no=2')]).catch(()=>{});