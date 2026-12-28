import {websiteHttp} from './lib/security/safeFetch';
import {evaluateRobots} from './lib/robotsRules';
import {load} from 'cheerio';
const root='https://www.pagoda21.com/', agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
function log(...x:unknown[]){console.log('[academy-preview]',JSON.stringify(x))}
async function read(u:string){return websiteHttp.fetch(u,{headers:{'User-Agent':agent},redirect:'manual',signal:AbortSignal.timeout(6000)})}
async function run(){
 const rb=await read(root+'robots.txt');if(!rb.ok)return;const rules=await rb.text();
 const paths=['','sitemap.xml','pagoda21/home/index.do','pagoda21/register/class/Step1Page.do?brancode=04&lsubjcode=01&subjcode=260'];
 const sso=await read('https://sso.pagoda21.com/robots.txt');log('sso rules',sso.status,sso.headers.get('content-type'),evaluateRobots(await sso.text(),'JinjjaScanner','/svc/tk/Auth.do'));
 for (const path of paths){
 if(!evaluateRobots(rules,'JinjjaScanner','/'+path).allowed)continue;
 const r=await read(root+path);const l=r.headers.get('location');const loc=l?new URL(l,root):null;
 const html=await r.text();const $=load(html);
 log(path,r.status,loc?.origin,loc?.pathname,loc?[...loc.searchParams.keys()]:null,html.length,$('title').text(),$('link[rel="canonical"]').attr('href')?.split('?')[0],$('loc').toArray().slice(0,5).map(n=>$(n).text().split('?')[0]));
 if(!path)log('landing',html.match(/(?:\/m?pagoda21\/[a-zA-Z0-9/_.-]+)|(?:location[.\w]*\s*[=(])|(?:https?:\/\/[a-z.0-9]+\.com\/[a-zA-Z0-9/_.-]*)/g),$('meta').map((i,e)=>$(e).attr('name')||$(e).attr('http-equiv')).get(),$('a').length)
 }
}
if(process.env.VERCEL_ENV==='preview')run().catch(e=>log(e.name,e.code));