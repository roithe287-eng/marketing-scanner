import type {Page} from 'puppeteer-core';
import {naverSearchLinks} from './naverClipboard';
import {interpretSources,type SurfaceReading} from './naverObservation';
import {withCapturePage} from './captureBrowser';
import {safeFetch,publicUrl} from './security/safeFetch';
import {budgetSignal} from './runtime/budget';

export const permitted=()=>process.env.NAVER_AI_SURFACES_AUTHORIZED==='true';
const failed:SurfaceReading={state:'failed',total:0,links:[]};
const partial:SurfaceReading={...failed,state:'incomplete'};

// Only the two public search views are supported, with a dedicated grant.
// No login, private APIs, retries on challenges or navigation to source sites.
async function observe(page:Page,kind:'brief'|'tab',question:string,site:string,brand:string):Promise<SurfaceReading>{
  const link=naverSearchLinks(question)[kind];
  await page.setJavaScriptEnabled(true);
  await page.setRequestInterception(true);
  let bytes=0,count=0;
  page.on('request',async request=>{
    const deny=()=>request.abort('blockedbyclient').catch(()=>{});
    try{
      const target=publicUrl(request.url());
      if(target.protocol!=='https:'||request.method()!=='GET'||count++>=90||bytes>10_000_000||
        !['document','script','stylesheet','xhr','fetch'].includes(request.resourceType())||
        !/^(?:search\.naver\.com|(?:[a-z0-9-]+\.)*pstatic\.net)$/.test(target.hostname)||
        (request.isNavigationRequest()&&(target.href!==link||request.frame()!==page.mainFrame())))return await deny();
      const res=await safeFetch(target,{headers:{'User-Agent':'JinjjaScanner/1.0 (+https://www.mktscanner.com/)','Accept-Language':'ko-KR'},redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!res.ok)return await deny();
      const body=Buffer.from(await res.arrayBuffer());bytes+=body.length;
      if(bytes>10_000_000)return await deny();
      const type=res.headers.get('content-type')||'text/plain';
      await request.respond({status:200,contentType:type,body,headers:{
        'access-control-allow-origin':'https://search.naver.com',
        'content-security-policy':"default-src 'none'; script-src 'self' 'unsafe-inline' https://*.pstatic.net; style-src 'self' 'unsafe-inline' https://*.pstatic.net; connect-src 'self' https://*.pstatic.net; base-uri 'none'; frame-src 'none'; form-action 'none'"
      }});
    }catch{await deny()}
  });
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:11500});
  const wait=()=>new Promise<void>(done=>setTimeout(done,450));
  let empty=0;
  for(let round=0;round<15;round++){
    budgetSignal()?.throwIfAborted();
    await wait();
    const hit=await page.evaluate((view,q)=>{
      const text=document.body.innerText;
      const visible=(el:Element)=>!!el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
      if(/비정상적인 접근|자동입력 방지|접근이 제한|로그인이 필요|이용이 제한|CAPTCHA/i.test(text))return {blocked:true};
      if(/답변을? (?:생성|작성|준비) 중|불러오는 중|맞춤 정보 확인 중/.test(text)||document.querySelector('[aria-busy="true"]'))return {};
      const title=Array.from(document.querySelectorAll('h2,h3,h4,span,strong,div')).find(e=>e.childElementCount<=2&&visible(e)&&e.textContent?.trim()==='AI 브리핑');
      if(view==='brief'&&!title)return {empty:!!document.querySelector('#main_pack')&&document.readyState==='complete'&&text.length>250};
      const buttons=Array.from(document.querySelectorAll<HTMLElement>('button,[role=button],a')).filter(e=>visible(e)&&/^출처\s*\d+\s*건\s*전체\s*보기$/.test(e.innerText.trim()));
      if(buttons.length!==1)return {};
      const b=buttons[0];
      let block:HTMLElement|null=b.parentElement;
      while(block&&block!==document.body&&(block.innerText.length<120||!!title&&!block.contains(title)))block=block.parentElement;
      if(!block||block===document.body||block.querySelector('nav')||view==='tab'&&!text.includes(q))return {};
      const answer=block.innerText.replace(q,'').split(/관련 질문|출처\s*\d+\s*건/)[0].trim();
      if(answer.length<30)return {};
      const expected=Number(b.innerText.match(/\d+/)?.[0]);
      const control=b.getAttribute('aria-controls');
      b.click();
      return {answer,expected,control};
    },kind,question);
    if(hit.blocked)return failed;
    if(hit.empty)empty++;else empty=0;
    if(!hit.answer||!hit.expected)continue;
    let prev='';
    for(let i=0;i<9;i++){
      await wait();
      const urls=await page.evaluate(control=>{
        const active=Array.from(document.querySelectorAll<HTMLElement>('[role=dialog],dialog[open],aside,[role=complementary],section')).filter(e=>e.getClientRects().length&&/^\s*출처(?:\s*\d+건?)?\s*(\n|$)/.test(e.innerText));
        const pane=(control&&document.getElementById(control))||active.find(e=>!active.some(child=>child!==e&&e.contains(child)));
        if(!pane||!pane.getClientRects().length||pane.querySelector('[aria-busy=true]'))return [];
        const more=Array.from(pane.querySelectorAll('button')).find(b=>/^(?:출처\s*)?더보기$/.test(b.innerText.trim())&&b.getClientRects().length);
        if(more){more.click();return []}
        return Array.from(pane.querySelectorAll<HTMLAnchorElement>('a[href]')).filter(e=>!!e.getClientRects().length).map(a=>a.href).slice(0,250);
      },hit.control);
      if(urls.length&&prev===JSON.stringify(urls)){
        const result=interpretSources({answer:hit.answer,expected:hit.expected,urls,opened:true,ready:true},site,brand);
        if(result.state!=='incomplete')return result;
      }
      prev=JSON.stringify(urls);
    }
    return partial;
  }
  return empty>=8?{...partial,state:'hidden'}:partial;
}

export async function readNaverScreens(question:string,site:string,brand:string){
  if(!permitted())return null;
  const read=(kind:'brief'|'tab')=>withCapturePage(page=>observe(page,kind,question,site,brand)).catch(()=>failed);
  const brief=await read('brief');
  const tab=brief.state==='failed'?failed:await read('tab');
  return {brief,tab,observedAt:new Date().toISOString()};
}
