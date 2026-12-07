import * as cheerio from 'cheerio';
import type {Element} from 'domhandler';
import {isConsentBoilerplate} from './contentBoilerplate';
import {pageRegion} from './pageRegions';

const clean=(s:string)=>s.replace(/\s+/gu,' ').trim();
type BusinessSection={heading:string;text:string;anchor?:string;mobileAnchor?:string;anchorScope?:'mobile'|'desktop'};

/** Visible labels and values stay together; menus, reviews and entered form data are excluded. */
export function publicBusinessSections(html:string,withLocations=false):BusinessSection[]{
  const $=cheerio.load(html),out:BusinessSection[]=[];
  const ids=new Map<string,number>();
  if(withLocations)$('[id]').each((_,el)=>{const id=$(el).attr('id')!;ids.set(id,(ids.get(id)||0)+1);});
  function nearestAnchor(el:Element){
    for(const node of [el,...$(el).parents().toArray()]){
      const id=$(node).attr('id');
      if(/^(html|body|main)$/.test(node.tagName))break;
      if(id&&id.length<=300&&ids.get(id)===1&&$(node).find('p,li,tr,dt,dd').length<40)return id;
    }
  }
  $('script,style,noscript,template,form,input,textarea,select,nav,header,footer,aside,blockquote,[hidden],[aria-hidden="true"],[data-private],[class*="review" i],[id*="review" i],[class*="testimonial" i],[class*="comment" i]').remove();
  $('[style]').each((_,e)=>{if(/display\s*:\s*none|visibility\s*:\s*hidden/i.test($(e).attr('style')||''))$(e).remove();});
  $('br').replaceWith(' · ');
  // Some sites render the same copy in separate desktop and mobile widgets.
  const views={mobile:'.mobile_section,.pc_hide',desktop:'.mobile_hide'};
  const anchors={mobile:new Map<string,string>(),desktop:new Map<string,string>()};
  if(withLocations)for(const view of ['mobile','desktop'] as const){
    $(views[view]).find('h1,h2,h3,h4,h5,h6,p,li,tr,dt,dd,address').slice(0,1200).each((_,el)=>{
      const text=clean($(el).text());
      if(text.length<4||text.length>600||anchors[view].has(text))return;
      const id=nearestAnchor(el);
      if(id)anchors[view].set(text,id);
    });
  }
  function locations(el:Element,text:string):Partial<BusinessSection>{
    if(!withLocations)return {};
    const anchor=nearestAnchor(el);
    const view=$(el).closest(views.mobile).length?'mobile':$(el).closest(views.desktop).length?'desktop':undefined;
    if(!view||!anchor)return {anchor};
    const desktop=view==='desktop'?anchor:anchors.desktop.get(text);
    const mobile=view==='mobile'?anchor:anchors.mobile.get(text);
    if(mobile&&desktop)return {anchor:desktop,...(mobile!==desktop?{mobileAnchor:mobile}:{})};
    return {anchor,anchorScope:view};
  }
  let heading='';
  const add=(text:string,label:string,element:Element)=>{text=clean(text);if(text.length>=4&&text.length<=600&&!isConsentBoilerplate(text)&&!out.some(s=>s.text===text))out.push({heading:label.slice(0,180),text,...locations(element,text)});};
  $('body h1,body h2,body h3,body h4,body p,body li,body tr,body dt,body dd,body address').slice(0,1200).each((_,e)=>{
    if(['nav','header','footer'].includes(pageRegion($,e)))return;
    const node=$(e),text=clean(node.text());
    if(/^h[1-4]$/.test(e.tagName)){heading=text.slice(0,180);return;}
    if(e.tagName==='tr'){
      const cells=node.children('th,td');if(!cells.filter('td').length)return;
      // Do not infer ambiguous rowspan/colspan relationships. Preserve a literal row instead.
      const headers=node.closest('table').find('thead tr').last().children('th,td').toArray().map(c=>clean($(c).text()));
      const simple=headers.length===cells.length&&!cells.toArray().some(c=>$(c).attr('rowspan')||$(c).attr('colspan'));
      const row=cells.toArray().map((c,i)=>`${simple&&headers[i]?headers[i]+': ':''}${clean($(c).text())}`).filter(Boolean).join(' · ');
      const table=node.closest('table'),nearby=clean(table.prevAll('h1,h2,h3,h4,p,div').first().text());
      const context=clean(table.find('caption').text())||(nearby.length<=180?nearby:'')||heading;
      add(context?context+' · '+row:row,context,e);return;
    }
    if(node.closest('table').length)return;
    if(e.tagName==='dt'){const dd=node.next('dd');if(dd.length)add(text+': '+dd.text(),heading,e);return;}
    if(e.tagName==='dd'&&node.prev('dt').length)return;
    if(node.find('p,li,dl,table').length||node.find('a').length&&node.clone().children('a').remove().end().text().trim().length<4)return;
    add(text,heading,e);
  });
  return out;
}
