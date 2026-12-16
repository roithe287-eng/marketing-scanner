import type {SampleId} from './sampleProfiles';
import {windowSeconds} from './sampleFunnel';

// First-party, tab-scoped and short-lived. No URL decoration, persistent
// visitor identifier, account ID or inquiry field enters the funnel.
const storageKey='ms:sample-funnel:v1';
type Path={site:SampleId;ticket:string;clickedAt:number;priced?:boolean;plan?:string};
type Journey={id:string;until:number;sites:Partial<Record<SampleId,1|2>>;path?:Path;views?:string[]};
function read():Journey|undefined{
  try{
    const raw=sessionStorage.getItem(storageKey);
    if(!raw)return;
    const j:Journey=JSON.parse(raw);
    if(j.until>Date.now()&&j.sites&&/^[a-f0-9]{32}$/.test(j.id))return j;
    sessionStorage.removeItem(storageKey);
  }catch{/* Storage can be disabled. */}
}
function write(j:Journey){
  try{sessionStorage.setItem(storageKey,JSON.stringify(j));return true;}
  catch{return false;}
}
function send(j:Journey,site:SampleId,kind:'visit'|'view'|'pricing',ticket?:string,code?:string){
  try{
    void fetch('/api/sample-funnel',{
      method:'POST',credentials:'omit',mode:'same-origin',keepalive:true,referrerPolicy:'origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({journey:j.id,kind,site,ticket,code}),
    }).catch(()=>{});
  }catch{/* Measurement must not interrupt the sample. */}
}

function ensureVisit(site:SampleId){
  let j=read();
  if(!j){
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
    j={id,until:Date.now()+windowSeconds*1000,sites:{}};
  }
  if(!j.sites[site]){
    j.sites[site]=1;
    if(!write(j))return;
    send(j,site,'visit');
  }
  return j;
}

// Wait for a visible tab and continuous exposure. An open <details> can
// still be off screen. Closing the row or switching tabs cancels the timer.
function observeExposure(nodes:Element[],onView:(node:Element)=>void){
  if(!('IntersectionObserver' in window))return ()=>{};
  const visible=new Set<Element>();
  const timers=new Map<Element,number>();
  function sync(){
    for(const [node,timer] of timers){
      if(document.hidden||!visible.has(node)){clearTimeout(timer);timers.delete(node);}
    }
    if(document.hidden)return;
    for(const node of visible){
      if(timers.has(node))continue;
      timers.set(node,window.setTimeout(()=>{
        timers.delete(node);
        if(document.hidden||!node.isConnected||!visible.has(node)||node.closest('details:not([open])'))return;
        const rect=node.getBoundingClientRect();
        const height=Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0);
        if(rect.height>0&&height>=rect.height/2)onView(node);
      },800));
    }
  }
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.intersectionRatio>=0.5&&e.isIntersecting&&e.boundingClientRect.height>0)visible.add(e.target);
      else visible.delete(e.target);
    }
    sync();
  },{threshold:[0,0.5]});
  nodes.forEach(node=>observer.observe(node));
  document.addEventListener('visibilitychange',sync);
  return ()=>{
    for(const timer of timers.values())clearTimeout(timer);
    observer.disconnect();
    document.removeEventListener('visibilitychange',sync);
  };
}

export function watchSample(site:SampleId){
  function visit(){
    if(document.hidden)return;
    try{ensureVisit(site);}catch{/* Optional browser storage. */}
  }
  const frame=requestAnimationFrame(visit);
  document.addEventListener('visibilitychange',visit);
  window.addEventListener('pageshow',visit);
  return ()=>{
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',visit);
    window.removeEventListener('pageshow',visit);
  };
}

export function watchSampleActions(site:SampleId,container:HTMLElement){
  return observeExposure(Array.from(container.querySelectorAll('.mss-action')),node=>{
    try{
      const code=node.getAttribute('data-action-code');
      if(!code)return;
      const j=ensureVisit(site);
      if(!j||j.views?.includes(code))return;
      j.views=[...(j.views??[]),code];
      j.sites[site]=2;
      if(write(j))send(j,site,'view',undefined,code);
    }catch{/* Optional browser storage. */}
  });
}

export function startPlanPath(site:SampleId,ticket:string,sameTab:boolean){
  try{
    const j=ensureVisit(site);
    if(!j)return;
    j.sites[site]=2;
    if(sameTab)j.path={site,ticket,clickedAt:Date.now()};
    return write(j)?j.id:undefined;
  }catch{return;}
}

export function watchPricing(){
  const path=read()?.path;
  if(!path||(!path.priced&&(location.hash!=='#pricing-plans'||Date.now()-path.clickedAt>120000)))return;
  if(path.priced&&location.hash!=='#pricing-plans'&&!document.referrer.startsWith(location.origin+'/inquiry'))return;
  function confirm(plan?:string){
    const j=read();
    if(!j?.path||j.path.ticket!==path?.ticket)return;
    if(!j.path.priced){
      j.path.priced=true;
      send(j,j.path.site,'pricing',j.path.ticket);
    }
    if(plan)j.path.plan=plan;
    write(j);
  }
  function follow(e:MouseEvent){
    if(!e.isTrusted||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const link=e.target instanceof Element?e.target.closest<HTMLAnchorElement>('a[href]'):null;
    if(!link||link.origin!==location.origin||link.pathname!=='/inquiry')return;
    const plan=new URL(link.href).searchParams.get('plan');
    if(plan)confirm(plan);
  }
  const stop=observeExposure(Array.from(document.querySelectorAll('#pricing-plans .sp-card,.sp-submit')),()=>confirm());
  document.addEventListener('click',follow);
  return ()=>{stop();document.removeEventListener('click',follow);};
}

export function inquiryAttribution(planId?:string):Record<string,string>{
  const j=read(),p=j?.path;
  if(document.referrer&&document.referrer!==location.origin+'/'&&!document.referrer.startsWith(location.origin+'/pricing'))return {};
  if(!j||!p?.priced||!planId||planId!==p.plan)return {};
  const token=[j.id,p.site,p.ticket].join('.');
  return /^[0-9a-f]{32}\.[a-z0-9]{1,15}\.[0-9a-f]{32}$/.test(token)?{'x-sample-path':token}:{};
}
