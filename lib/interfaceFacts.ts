import type {CheerioAPI} from 'cheerio';
import type {Element} from 'domhandler';
import {within} from './pageRegions';
import {CONSENT_WIDGET_SELECTOR} from './contentBoilerplate';
import type {InterfaceFacts} from './siteEditingSchema';

/** Aggregate static markup only. Never retain input values, destination strings or form text. */
export function captureInterfaceFacts($:CheerioAPI,page:string):InterfaceFacts{
 const meta=new Map<string,string[]>();
 for(const el of $('head meta').toArray()){
   const name=(el.attribs.name||el.attribs.property||'').trim().toLowerCase();
   if(['viewport','og:title','og:description','og:image'].includes(name))
     meta.set(name,[...meta.get(name)||[],el.attribs.content?.trim()||'']);
 }
 const vp=meta.get('viewport')||[],value=vp.join(',');
 const positive=(s?:string)=>!!s&&/^\d+$/.test(s.trim())&&Number(s)>0;
 const shares=(name:string)=>(meta.get(name)||[]).filter(Boolean);
 const title=shares('og:title'),desc=shares('og:description');
 const maxZoom=value.match(/maximum-scale\s*=\s*([\d.]+)/i)?.[1];
 const facts:InterfaceFacts={
  viewport:vp.length,deviceWidth:/\bwidth\s*=\s*device-width\b/i.test(value),
  zoomLocked:/user-scalable\s*=\s*(?:no|0)\b/i.test(value)||!!maxZoom&&Number(maxZoom)<2,
  language:!!$('html').first().attr('lang')?.trim(),main:0,headings:0,jumps:0,emptyHeadings:0,
  images:0,noSize:0,responsive:0,filenameAlt:0,duplicateIds:0,links:0,noTarget:0,
  fragments:0,brokenFragments:0,noLinkName:0,buttons:0,noButtonName:0,
  fields:0,placeholderOnly:0,forms:0,implicit:0,shareTitles:title.length,
  shareDescriptions:desc.length,sameShare:!!desc.length&&desc[0]===title[0],shareImages:shares('og:image').length,
  absoluteShare:shares('og:image').some(s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password;}catch{return false;}}),
 };
 const ids=new Map<string,Element>(),dupes=new Set<string>(),targets=new Set<string>(),labels=new Set<string>();
 for(const el of $('[id],a[name],label[for]').toArray()){
   const {id,name}=el.attribs;
   if(id){if(ids.has(id))dupes.add(id);else ids.set(id,el);targets.add(id);}
   if(el.tagName==='a'&&name)targets.add(name);
   if(el.tagName==='label'&&el.attribs.for&&$(el).text().trim())labels.add(el.attribs.for);
 }
 facts.duplicateIds=dupes.size;
 const blocked=within($,'[hidden],[aria-hidden="true"],template,noscript,script,style,'+CONSENT_WIDGET_SELECTOR);
 const inForm=within($,'form'),inPicture=within($,'picture'),wrapped=within($,'label');
 const name=(el:Element)=>{
   const a=el.attribs;
   if(a['aria-label']?.trim()||a.title?.trim())return true;
   if(a['aria-labelledby']?.split(/\s+/).some(k=>ids.has(k)&&$(ids.get(k)!).text().trim()))return true;
   if(!['a','button','h1','h2','h3','h4','h5','h6'].includes(el.tagName))return false;
   return !!$(el).text().trim()||$(el).find('img[alt]').toArray().some(img=>!!img.attribs.alt?.trim());
 };
 let rank=0,base=page;
 try{base=new URL($('head base[href]').first().attr('href')||page,page).href;}catch{}
 for(const el of $('body main,body [role="main"],body h1,body h2,body h3,body h4,body h5,body h6,body img,body a[href],body button,body form,body input,body textarea,body select').toArray()){
   if(blocked(el))continue;
   const a=el.attribs,tag=el.tagName,type=(a.type||'').toLowerCase();
   if(tag==='main'||a.role==='main')facts.main++;
   if(/^h[1-6]$/.test(tag)){
     ++facts.headings;
     const next=Number(tag[1]);if(rank&&next>rank+1)facts.jumps++;rank=next;
     if(!name(el))facts.emptyHeadings++;
   }else if(tag==='img'){
     if(a.role==='presentation'||a.role==='none'||a.alt==='')continue;
     facts.images++;
     if(!positive(a.width)||!positive(a.height))facts.noSize++;
     if(a.srcset?.trim()||inPicture(el))facts.responsive++;
     if(/\.(?:avif|gif|webp|jpe?g|png|svg)(?:\?.*)?$/i.test(a.alt?.trim()||''))facts.filenameAlt++;
   }else if(tag==='a'){
     facts.links++;
     const link=a.href?.trim()||'';
     if(!name(el))facts.noLinkName++;
     if(!a.onclick&&a.role!=='button'&&(!link||link==='#'||/^javascript:\s*(?:void\s*\(\s*0\s*\))?\s*;?$/i.test(link)))facts.noTarget++;
     if(link.startsWith('#')&&link.length>1&&!/^#(?:top$|\/|!|:~:text=)/i.test(link)&&!a.onclick&&a.role!=='button'){
       try{
         const to=new URL(link,base),same=new URL(page);same.hash='';
         const hash=decodeURIComponent(to.hash.slice(1));to.hash='';
         if(to.href===same.href){facts.fragments++;if(!targets.has(hash))facts.brokenFragments++;}
       }catch{}
     }
   }else if(tag==='button'){
     facts.buttons++;if(!name(el))facts.noButtonName++;
     if(inForm(el)&&!type)facts.implicit++;
   }else if(tag==='form')facts.forms++;
   else if(['input','select','textarea'].includes(tag)&&!['hidden','submit','reset','image','button','password'].includes(type)){
     facts.fields++;
     if(a.placeholder?.trim()&&!name(el)&&!wrapped(el)&&!(a.id&&labels.has(a.id)))facts.placeholderOnly++;
   }
 }
 return facts;
}
