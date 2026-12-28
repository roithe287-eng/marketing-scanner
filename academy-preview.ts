import {websiteHttp} from './lib/security/safeFetch';
import {readPublicAcademyPage} from './lib/publicAcademyPage';
import {observeRobots} from './lib/observeRobots';
import {captureCompetitorPage} from './lib/competitorAnalysis';
const root='https://www.pagoda21.com/', agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
function log(...x:unknown[]){console.log('[academy-preview]',JSON.stringify(x))}
const fetch=websiteHttp.fetch;
websiteHttp.fetch=async(input,init)=>{
 const u=new URL(input),r=await fetch(input,init);const loc=r.headers.get('location');const next=loc?new URL(loc,u):null;
 log(u.pathname,r.status,next?.pathname,next?[...next.searchParams.keys()]:[],next?.pathname.endsWith('Step1Page.do')?[...next.searchParams].filter(([k,v])=>/^(?:brancode|subjcode|lsubjcode)$/.test(k)&&/^\d+$/.test(v)):[]);
 return r;
};
async function run(){
 const robots=await observeRobots(root,agent,'manual');
 for(const p of ['pagoda21/register/class/Step1Page.do?lsubjcode=01&subjcode=260','pagoda21/register/class/Step1Page.do?brancode=04&lsubjcode=01&subjcode=260'])try{
 const r=await readPublicAcademyPage(root+p,robots,agent);
 const html=await r.text();const d=captureCompetitorPage(html,root+p);log('page',r.status,html.length,d.scope,d.metaTitle,d.verifiedOffering,d.fetchError)
 }catch(e:any){log('err',e.name,e.message?.slice(0,90))}
}
if(process.env.VERCEL_ENV==='preview')run().catch(e=>log(e.name,e.code))