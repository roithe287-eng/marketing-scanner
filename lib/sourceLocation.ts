import {safeHttpUrl} from './citationMeasurement';
import type {PageElement} from './siteEditingSchema';

const normalize=(value:string)=>value.replace(/\s+/g,' ').trim();

/** Preserve the document path/query and never replace a hash-router route with a text fragment. */
export function excerptLocation(page:string,text:string,anchor?:string){
  const href=safeHttpUrl(page);
  if(!href)return null;
  const url=new URL(href);
  if(/^#!?\//.test(url.hash))return null;
  if(anchor){url.hash=encodeURIComponent(anchor);return url.href;}
  const quote=normalize(text);
  if(quote.length<4)return null;
  const part=(s:string)=>encodeURIComponent(s).replace(/-/g,'%2D');
  const words=quote.split(' ');
  // Text fragments match whole words. Never split a Korean word or a surrogate pair.
  const selection=quote.length>180&&words.length>12
    ?part(words.slice(0,6).join(' '))+','+part(words.slice(-6).join(' '))
    :part(quote);
  url.hash=url.hash.split(':~:')[0]+':~:text='+selection;
  return url.href;
}

/** Captured text may join separate HTML lines or table cells with a middle dot. */
export function evidenceExcerpt(text:string,partial=false){
  const parts=text.trim().split(/\s+·\s+/u);
  if(parts.length>1)return parts.sort((a,b)=>b.length-a.length)[0].trim();
  const words=text.trim().split(/\s+/u);
  return partial&&text.length>=80&&words.length>=4?words.slice(1,-1).join(' '):text.trim();
}

export function elementLocation(page:string,element:PageElement){
  if(element.kind==='title'||element.kind==='description')return null;
  if(element.anchor)return excerptLocation(page,'',element.anchor);
  if(element.truncated||['image','form'].includes(element.kind))return null;
  if(element.kind==='cta'&&(element.tag==='input'||element.tag==='img'||element.attributes?.ariaLabel===element.text))return null;
  const text=excerptLocation(page,element.text);
  const parent=element.selector?.match(/^#([A-Za-z_][\w-]*)\s*>/)?.[1];
  if(text&&parent&&!/^(?:root|app|__next|wrap|wrapper|container|body|main|content|contents|page|site)$/i.test(parent)){
    const url=new URL(text);
    url.hash=encodeURIComponent(parent)+url.hash.slice(url.hash.indexOf(':~:'));
    return url.href;
  }
  return text;
}

export type SourcePosition={page:string;href:string|null;selector?:string};
