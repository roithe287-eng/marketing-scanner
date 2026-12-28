import {publicAcademyPage} from './security/academyGuest';
import {publicAcademyHome,readPublicAcademyPage} from './publicAcademyPage';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {load} from 'cheerio';
import {captureTarget,permittedMedia,sameCaptureSite} from './capturePolicy';
import {withCapturePage} from './captureBrowser';
import {safeFetch,publicUrl} from './security/safeFetch';
import {AccessError} from './security/request';
import {evaluateRobots} from './robotsRules';
import {observeRobots} from './observeRobots';
import {decodeHtml,staticHomeDestination} from './extractWebsite';

const agent='JinjjaScanner/1.0 (+https://www.mktscanner.com/)';
const limited=()=>new AccessError(422,'공개 화면을 확인할 수 없습니다. 직접 캡처를 사용할 수 있습니다.');
const headers={'User-Agent':agent,'Accept-Language':'ko-KR,ko;q=0.9'};
async function readDocument(input:string){
  const start=captureTarget(input);
  let url=start;
  for(let i=0;i<=3;i++){
    const robots=await observeRobots(url.href,agent,'manual');
    if(robots.httpStatus===401||robots.httpStatus===403||robots.httpStatus===429||robots.status==='ok'&&evaluateRobots(robots.text||'','JinjjaScanner',url.pathname+url.search).allowed!==true)
      throw limited();
    const res=publicAcademyPage(url)?await readPublicAcademyPage(url.href,robots,agent):await safeFetch(url,{headers,redirect:'manual',signal:AbortSignal.timeout(6500)});
    if(res.status>=300&&res.status<400&&res.headers.get('location')){
      url=captureTarget(new URL(res.headers.get('location')!,url).href);
      if(!sameCaptureSite(start,url))throw limited();
      continue;
    }
    const type=res.headers.get('content-type')||'';
    if(!res.ok||!/text\/html/i.test(type)||/noimageindex|nosnippet|noarchive/i.test(res.headers.get('x-robots-tag')||''))throw limited();
    const {html}=decodeHtml(await res.arrayBuffer(),type);
    const $=load(html);
    if(/noimageindex|noarchive|nosnippet/i.test($('meta[name=robots]').attr('content')||'')||/access denied|just a moment|로봇이 아닙니다|비정상적인 접근|보안 확인|captcha/i.test($('title').text()))throw limited();
    const home=publicAcademyHome(html,url.href)||staticHomeDestination(html,url.href,robots);
    if(home){url=captureTarget(home);continue;}
    $('script,object,embed,iframe,frame,frameset,base,link:not([rel~="stylesheet" i]),meta[http-equiv],meta[charset],template,noscript,video,audio,canvas,input[type=hidden],svg foreignObject').remove();
    $('input').removeAttr('value');$('textarea').empty();
    $('img').each((_,img)=>{
      const el=$(img), lazy=el.attr('data-src')||el.attr('data-original');
      if(lazy&&!/^(?:blob:|data:)/i.test(lazy))el.attr('src',lazy);
      el.removeAttr('loading');
    });
    const css='@font-face{font-family:ScannerKorean;src:url("/.scanner-kr.woff2") format("woff2");font-weight:100 900}*{animation:none!important;transition:none!important}body,body *:not(i):not([class*="icon"]){font-family:Arial,ScannerKorean,sans-serif!important}';
    $('head').prepend('<meta charset="utf-8">').append('<style>'+css+'</style>');
    return {url,doc:$.html()};
  }
  throw limited();
}

export async function siteCapture(input:string){
  const {url,doc}=await readDocument(input);
  const font=await readFile(path.join(process.cwd(),'node_modules/@fontsource-variable/noto-sans-kr/files/noto-sans-kr-korean-wght-normal.woff2'));
  return withCapturePage(async page=>{
    const csp="default-src 'none'; style-src http: https: 'unsafe-inline'; img-src http: https: data:; font-src 'self'; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
    let count=0,total=0,served=false,cssFiles=0;
    await page.setRequestInterception(true);
    page.on('request',async req=>{
      const deny=()=>req.abort('blockedbyclient').catch(()=>{});
      try{
        if(req.method()!=='GET')return await deny();
        const resource=req.resourceType();
        if(resource==='document'&&!served&&req.url()===url.href&&req.frame()===page.mainFrame()){
          served=true;
          await req.respond({status:200,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':csp,'Referrer-Policy':'no-referrer'},body:doc});
          return;
        }
        if(resource==='font'&&req.url()===url.origin+'/.scanner-kr.woff2'){
          await req.respond({status:200,contentType:'font/woff2',body:font});return;
        }
        if(!['image','stylesheet'].includes(resource)||count>=(resource==='stylesheet'?44:36)||total>=9_000_000)return await deny();
        let src=publicUrl(req.url());
        if(!permittedMedia(src,url))return await deny();
        count++;
        const opts={headers,redirect:'manual' as const,signal:AbortSignal.timeout(4400)};
        let res=await safeFetch(src,opts);
        if([301,302,307,308].includes(res.status)&&res.headers.get('location')){
          const dest=publicUrl(new URL(res.headers.get('location')!,src).href);
          if(!permittedMedia(dest,url)||!sameCaptureSite(src,dest))return await deny();
          src=dest;
          res=await safeFetch(src,opts);
        }
        const type=(res.headers.get('content-type')||'').split(';')[0].trim();
        if(!res.ok||!(resource==='image'?/^image\/(jpeg|png|webp|gif|avif)$/i.test(type):type==='text/css'))return await deny();
        const bytes=Buffer.from(await res.arrayBuffer());
        total+=bytes.length;
        if(total>11_000_000)return await deny();
        await req.respond({status:200,contentType:type,body:bytes});
        if(resource==='stylesheet')cssFiles++;
      }catch{await deny()}
    });
    await page.goto(url.href,{timeout:11500,waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.readyState==='complete',{timeout:4300}).catch(()=>{});
    await page.evaluate(async()=>{await Promise.race([Promise.all([document.fonts.ready,...Array.from(document.images).slice(0,14).map(i=>i.decode().catch(()=>{}))]),new Promise(r=>setTimeout(r,4500))])});
    const visible=await page.evaluate(()=>{
      const text=document.body.innerText.replace(/\s+/g,' ').trim();
      const inFrame=(el:Element)=>{
        const b=el.getBoundingClientRect(),style=getComputedStyle(el);
        return b.width>2&&b.height>2&&b.top<800&&b.bottom>0&&b.left<1280&&b.right>0&&style.visibility!=='hidden'&&style.opacity!=='0';
      };
      const photo=Array.from(document.images).some(im=>im.naturalWidth>150&&im.width>120&&im.height>70&&inFrame(im));
      const links=Array.from(document.links).filter(inFrame);
      const defaultList=links.filter(el=>el.closest('li')&&getComputedStyle(el).textDecorationLine.includes('underline')&&el.getBoundingClientRect().left<300).length;
      const canvas=Array.from(document.querySelectorAll('h1,h2,h3,p,button,main,article,div,span')).slice(0,1200);
      const words=canvas.some(el=>!el.closest('nav,header,footer,a')&&inFrame(el)&&Array.from(el.childNodes).some(n=>n.nodeType===3&&(n.textContent||'').trim().length>3));
      const bg=canvas.some(el=>el.getBoundingClientRect().width>250&&el.getBoundingClientRect().height>100&&inFrame(el)&&getComputedStyle(el).backgroundImage.includes('url('));
      const external=!!document.querySelector('link[rel~="stylesheet" i]');
      const partial=defaultList>=5||(!words&&!photo&&!bg);

      return {ok:(text.length>30||photo)&&!/^\s*(?:access denied|forbidden|captcha|just a moment|checking your browser|접근이 제한|로봇이 아닙니다)/i.test(text),photo,external,partial};
    });
    if(!served||!visible.ok)throw limited();
    const jpg=await page.screenshot({type:'jpeg',quality:87,captureBeyondViewport:false,encoding:'base64'});
    return {image:'data:image/jpeg;base64,'+jpg,hasPhoto:visible.photo,partial:visible.partial||(visible.external&&cssFiles===0)};
  });
}
