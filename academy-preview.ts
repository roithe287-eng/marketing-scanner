import {websiteHttp} from './lib/security/safeFetch';
import {evaluateRobots} from './lib/robotsRules';
import {load} from 'cheerio';
const root='https://www.pagoda21.com/', agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
function log(...x:unknown[]){console.log('[academy-preview]',JSON.stringify(x))}
async function read(u:string){return websiteHttp.fetch(u,{headers:{'User-Agent':agent},redirect:'manual',signal:AbortSignal.timeout(6000)})}
async function run(){
 const rb=await read(root+'robots.txt');if(!rb.ok)return;const rules=await rb.text();
 const sso=await read('https://sso.pagoda21.com/robots.txt');if(sso.status!==404)return;
 const paths=['pagoda21/home/index.do','pagoda21/register/class/Step1Page.do?lsubjcode=01&subjcode=260','pagoda21/lecture/LectureListPage.do'];
 for(const path of paths){
 let url=new URL(root+path);
 for(let hop=0;hop<4;hop++){
 if(url.origin===new URL(root).origin){if(!evaluateRobots(rules,'JinjjaScanner',url.pathname).allowed||/[?*%$]/m.test(rules.split('\n').filter(l=>/^\s*(?:allow|disallow)\s*:/i.test(l)).join('')))break;}
 else if(url.origin!=='https://sso.pagoda21.com'||url.pathname!=='/svc/tk/Auth.do')break;
 const r=await read(url.href);const l=r.headers.get('location');const loc=l?new URL(l,url):null;
 const html=await r.text();const $=load(html);
 log(hop,r.headers.has('set-cookie'),url.hostname,url.pathname,r.status,loc?.origin,loc?.pathname,loc?[...loc.searchParams.keys()]:null,html.length,$('title').text().slice(0,60),$('form').length,$('form').first().attr('method'),$('form').first().attr('action')?.split('?')[0]?.slice(0,80),$('script').length,$('meta[name=description]').attr('content')?.slice(0,130),!!$('meta[name=robots]').length);
 if(!loc||!r.status.toString().startsWith('3'))break;url=loc;
 }
 }
}
if(process.env.VERCEL_ENV==='preview')run().catch(e=>log(e.name,e.code))