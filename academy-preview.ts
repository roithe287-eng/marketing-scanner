import {websiteHttp} from './lib/security/safeFetch';
import {readPublicAcademyPage,publicAcademyHome} from './lib/publicAcademyPage';
import {observeRobots} from './lib/observeRobots';
import {captureCompetitorPage} from './lib/competitorAnalysis';
import {extractWebsite} from './lib/extractWebsite';
import {reviewIndustry} from './lib/industryClassifier';
import {buildCompetitionScope} from './lib/competitionScope';
import {marketKeywordCandidates} from './lib/competitorResearch';
import {buildCompetitorHints} from './lib/competitorRequest';
import {load} from 'cheerio';
const root='https://www.pagoda21.com/', agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
function log(...x:unknown[]){console.log('[academy-preview]',JSON.stringify(x))}
async function run(){
 const robots=await observeRobots(root,agent,'manual');
 const start=await websiteHttp.fetch(root,{headers:{'User-Agent':agent},redirect:'manual'});
 const landing=await start.text();const $=load(landing);
 log('landing',publicAcademyHome(landing,root),$('body').clone().find('script,style,noscript').remove().end().text().trim().length,$('base,form,iframe,meta[name=robots i],meta[http-equiv=refresh i]').length);
 for(const p of ['pagoda21/register/class/Step1Page.do?lsubjcode=01&subjcode=260','pagoda21/home/index.do'])try{
 const r=await readPublicAcademyPage(root+p,robots,agent);
 const html=await r.text();const d=captureCompetitorPage(html,root+p);log('page',r.status,html.length,d.scope,d.metaTitle,d.metaDescription?.slice(0,160),d.h1,d.ctaTexts?.slice(0,3),d.verifiedOffering,d.fetchError,load(html)("select").slice(0,12).toArray().map(e=>load(html)(e).find("option").length))
 }catch(e:any){log('err',e.name,e.message?.slice(0,110))}
 for(const url of [root,'https://www.ybmedu.com/'])try{
 const d=await extractWebsite(url);const dec=reviewIndustry(d);const s=buildCompetitionScope({...d,industryDecision:dec});const hints=buildCompetitorHints(url,d,s);
 log('own',d.finalUrl,d.title,d.h1.slice(0,2),d.ctaButtons.slice(0,3),s,hints?marketKeywordCandidates(hints).map(q=>q.keyword):null,d.diagnosticSeed?.page.localPlaceEvidence?.campusMenu);
 }catch(e:any){log('own err',e.name,e.message?.slice(0,105))}
}
if(process.env.VERCEL_ENV==='preview')run().catch(e=>log(e.name,e.code))