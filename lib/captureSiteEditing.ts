import {academyIdentity,enrollment} from './languageAcademy';
import {captureInterfaceFacts} from './interfaceFacts';
import {fortuneStart} from './fortuneService';
import {captureContentSections} from './contentSections';
import {pageRegion,within} from './pageRegions';
import {CONSENT_WIDGET_SELECTOR} from './contentBoilerplate';
import type {CheerioAPI} from 'cheerio';
import type {Element} from 'domhandler';
import type {PageElement,PlatformId,SiteEditing} from './siteEditingSchema';

/** Read the already fetched document; never probe a site's admin or execute its scripts. */
export function captureSiteEditing($:CheerioAPI,finalUrl:string,headers:Headers):SiteEditing {
  const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
  const signals:SiteEditing['signals']=[];
  const add=(id:PlatformId,kind:SiteEditing['signals'][number]['kind'],evidence:string[])=>{if(evidence.length)signals.push({id,kind,evidence:[...new Set(evidence)].slice(0,8)});};
  const generators=$('meta[name="generator" i]').map((_,e)=>$(e).attr('content')||'').get();
  const assets=$('script[src],link[rel="stylesheet"][href],img[src]').toArray().flatMap(e=>{try{return [new URL($(e).attr('src')||$(e).attr('href')||'',finalUrl)];}catch{return [];}});
  const host=(domain:string)=>assets.some(u=>u.hostname===domain||u.hostname.endsWith('.'+domain));
  // Product images can survive a platform migration. Require an active script,
  // stylesheet or explicit generator for the additional commerce platforms.
  const runtimeAssets=$('script[src],link[rel="stylesheet"][href]').toArray().flatMap(e=>{try{return [new URL($(e).attr('src')||$(e).attr('href')||'',finalUrl)];}catch{return [];}});
  const runtimeHost=(domain:string)=>runtimeAssets.some(u=>u.hostname===domain||u.hostname.endsWith('.'+domain));
  const generator=(rx:RegExp)=>generators.filter(g=>rx.test(g)).map(g=>`generator: ${g.slice(0,180)}`);
  add('imweb','cms',[...generator(/imweb|아임웹/i),...(runtimeHost('imweb.me')||runtimeHost('imweb.me.s3.amazonaws.com')?['아임웹 도메인의 스크립트·스타일']:[]),...($('[data-widget-type]').length&&$('.section_wrap').length?['아임웹 위젯·구역 구조']:[])]);
  add('cafe24','cms',[...generator(/cafe24/i),...(runtimeHost('echosting.cafe24.com')||runtimeHost('cafe24img.com')||runtimeHost('cafe24img.poxo.com')?['카페24 스크립트·스타일']:[]),...($('[class*="xans-"]').length&&runtimeAssets.some(u=>/\/ind-script\//.test(u.pathname))?['카페24 xans 모듈·ind-script 경로']:[])]);
  add('godomall','cms',[...generator(/\bgodomall\b|\bgodo5\b|고도몰/i),...(runtimeHost('godomall.com')||runtimeHost('godo.co.kr')?['고도몰 도메인의 스크립트·스타일']:[]),...(runtimeAssets.some(u=>/\/data\/skin\/front\/[^/]+\/.*\bgd_[\w.-]+\.(?:js|css)$/i.test(u.pathname))?['고도몰 스킨의 gd_ 스크립트·스타일 경로']:[])]);
  add('makeshop','cms',[...generator(/\bmakeshop\b|메이크샵/i),...(runtimeHost('makeshop.co.kr')||runtimeHost('makeshop.com')?['메이크샵 도메인의 스크립트·스타일']:[])]);
  add('wordpress','cms',[...generator(/wordpress/i),...(assets.some(u=>/\/wp-(content|includes)\//.test(u.pathname))?['wp-content / wp-includes 리소스 경로']:[])]);
  add('shopify','cms',[...generator(/shopify/i),...(host('cdn.shopify.com')?['cdn.shopify.com 리소스']:[])]);
  add('wix','cms',[...generator(/wix/i),...(host('wixstatic.com')||host('parastorage.com')?['Wix 정적 리소스 도메인']:[])]);
  add('nextjs','framework',assets.some(u=>u.pathname.startsWith('/_next/'))?['/_next/ 프레임워크 리소스']:[]);
  add('cloudflare','delivery',/cloudflare/i.test(headers.get('server')||'')||headers.has('cf-ray')?['Cloudflare 응답 헤더']:[]);
  add('vercel','delivery',headers.has('x-vercel-id')?['Vercel 응답 헤더']:[]);
  const ids=new Map<string,number>();$('[id]').each((_,e)=>{const id=$(e).attr('id')||'';ids.set(id,(ids.get(id)||0)+1);});
  function selector(el:Element):string {
    const parts:string[]=[];let node:Element|undefined=el;
    while(node){const id=$(node).attr('id');if(id&&ids.get(id)===1&&/^[A-Za-z_][\w-]{0,150}$/.test(id)){parts.unshift('#'+id);break;}
      const tag=node.tagName;if(!/^[a-z][a-z0-9-]*$/i.test(tag))break;
      parts.unshift(`${tag}:nth-of-type(${$(node).prevAll(tag).length+1})`);node=$(node).parent().get(0) as Element|undefined;
    }return parts.join(' > ').slice(0,1000);
  }
  const elements:PageElement[]=[];let order=0,lastHeading='',total=0;
  const counts:Record<PageElement['kind'],number>={title:0,description:0,heading:0,text:0,cta:0,image:0,form:0};
  const limits:Record<PageElement['kind'],number>={title:2,description:2,heading:20,text:36,cta:24,image:12,form:4};
  const purchaseLabel=/장바구니\s*(?:담기|추가)|바로\s*구매|구매하기|add to cart|buy now/i;
  const iconControl=(el:Element)=>el.tagName==='img'&&!!$(el).attr('onclick')&&purchaseLabel.test($(el).attr('alt')||'');
  const texts=new Map<Element,string>();
  const controlText=(el:Element)=>{
    if(texts.has(el))return texts.get(el)!;
    const item=$(el),icon=el.tagName==='img'?item:item.find('img[alt]').first();
    const alt=icon.attr('alt')||'';
    const label=clean(item.text()||item.attr('value')||item.attr('aria-label')||(purchaseLabel.test(alt)?alt:''));
    texts.set(el,label);return label;
  };
  const controlSelector='body a,body button,body [role="button"],body input[type="submit"],body img[onclick][alt]';
  // Navigation and CMS account controls often precede the real content. Reserve the
  // bounded sample for useful main-page actions before restoring document order.
  const academy=academyIdentity.test($('title,h1').slice(0,5).text());
  const controlPriority=(el:Element)=>{
    const text=controlText(el);
    if(academy&&enrollment.test(text))return -1;
    const actionable=fortuneStart.test(text)||/문의|상담|견적|예약|신청|수강|접수|다운로드|구독|구매|결제|장바구니|contact|consult|book|apply|enroll|download|subscribe|buy|checkout|add to cart/i.test(text);
    const region=pageRegion($,el),main=region==='main',chrome=['header','nav','footer'].includes(region);
    return main&&actionable?0:main?1:!chrome&&actionable?2:chrome&&actionable?3:chrome?5:4;
  };
  const blocked=within($,'script,style,noscript,template,[hidden],[aria-hidden="true"],'+CONSENT_WIDGET_SELECTOR);
  const inForm=within($,'form');
  const hiddenAcademyControl=academy&&within($,'.displaynone,[style*="display:none" i],[style*="display: none" i]');
  const sampledIcons=new Map<string,number>();
  const sampledControls=new Set($(controlSelector).toArray().filter(el=>{
    if(hiddenAcademyControl&&hiddenAcademyControl(el))return false;
    return (el.tagName!=='img'||iconControl(el as Element))&&!blocked(el)&&!!controlText(el as Element);
  }).map(el=>({el,rank:controlPriority(el as Element)})).sort((a,b)=>a.rank-b.rank).map(row=>row.el).filter(el=>{
    if(el.tagName!=='img')return true;
    const label=controlText(el as Element),count=(sampledIcons.get(label)||0)+1;
    sampledIcons.set(label,count);
    return count<=3;
  }).slice(0,limits.cta));
  $(`head title,head meta[name="description" i],body h1,body h2,body h3,body p,body li,${controlSelector},body img,body form`).each((_,node)=>{
    const el=node as Element,item=$(node),tag=el.tagName;
    if(blocked(el))return;
    const control=tag==='a'||tag==='button'||item.attr('role')==='button'||(tag==='input'&&item.attr('type')?.toLowerCase()==='submit')||iconControl(el);
    if(tag==='li'&&!control&&item.children('p,ul,ol,a').length)return;
    let visibleText='';
    if(!control&&tag!=='meta'&&tag!=='img'&&tag!=='form'){
      const copy=item.clone();copy.find('script,style,noscript,template').remove();copy.find('br').replaceWith(' ');
      visibleText=copy.text();
    }
    const text=clean(tag==='meta'?item.attr('content')||'':control?controlText(el):tag==='img'?item.attr('alt')||'':tag==='form'?'문의·입력 폼':visibleText);
    if(!text&&tag!=='img')return;
    if(/^h[1-3]$/.test(tag))lastHeading=text.slice(0,300);
    const kind:PageElement['kind']=tag==='title'?'title':tag==='meta'?'description':/^h[1-3]$/.test(tag)?'heading':control?'cta':tag==='img'?'image':tag==='form'?'form':'text';
    if(inForm(el)&&['heading','text','image'].includes(kind))return;
    const region=pageRegion($,el);
    if(['nav','header','footer'].includes(region)&&['heading','text','image','form'].includes(kind))return;
    total++;order++;if(elements.length>=100||counts[kind]>=limits[kind]||(control&&!sampledControls.has(el)))return;counts[kind]++;
    let href:string|undefined;if(tag==='a'&&item.attr('href')?.trim()&&!/^javascript:/i.test(item.attr('href')!.trim())){try{const u=new URL(item.attr('href')!,finalUrl);if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password)href=u.href.slice(0,4000);}catch{}}
    const id=item.attr('id'),anchor=id&&ids.get(id)===1&&id.length<=300?id:undefined;
    const sectionNode=item.closest('section,article,[data-section],.section_wrap').get(0) as Element|undefined;
    const section=sectionNode?{selector:selector(sectionNode),label:clean($(sectionNode).attr('aria-label')||$(sectionNode).find('h1,h2,h3').first().text()||'제목 없는 구역').slice(0,300)}:undefined;
    const widgetNode=item.closest('[data-widget-type]').get(0) as Element|undefined;
    const widget=widgetNode?{selector:selector(widgetNode),type:($(widgetNode).attr('data-widget-type')||'').slice(0,100)}:undefined;
    let src:string|undefined;if(tag==='img'){try{const u=new URL(item.attr('src')||'',finalUrl);if(item.attr('src')&&/^https?:$/.test(u.protocol)&&!u.username&&!u.password)src=u.href.slice(0,4000);}catch{}}
    const attributes={...(item.attr('alt')!==undefined?{alt:(item.attr('alt')||'').slice(0,1400)}:{}),...(src?{src}:{}),...(item.attr('type')?{type:item.attr('type')!.slice(0,100)}:{}),...(item.attr('aria-label')?{ariaLabel:item.attr('aria-label')!.slice(0,300)}:{})};
    // Capture field labels, never entered values, hidden inputs or authentication secrets.
    const fields=tag==='form'?item.find('input:not([type="hidden"]):not([type="password"]):not([type="submit"]),select,textarea').toArray().slice(0,20).map(n=>{
      const f=$(n),id=f.attr('id'),explicit=id?$('label').filter((_,l)=>$(l).attr('for')===id).first().text():'';
      return {selector:selector(n as Element),tag:(n as Element).tagName,label:clean(explicit||f.closest('label').text()||f.attr('aria-label')||'').slice(0,300),type:(f.attr('type')||(n as Element).tagName).slice(0,100),required:f.attr('required')!==undefined};
    }):undefined;
    elements.push({key:`element-${order}`,kind,tag,selector:selector(el),text:text.slice(0,1400),truncated:text.length>1400,heading:lastHeading,order,anchor,href,region,section,widget,attributes,fields});
  });
  const settings:NonNullable<SiteEditing['settings']>=[];
  $('head meta,head link[rel="canonical"],script[type="application/ld+json"]').each((_,n)=>{
    if(settings.length>=30)return;const el=n as Element,item=$(n),name=el.tagName==='script'?'JSON-LD':el.tagName==='link'?'canonical':item.attr('name')||item.attr('property')||'';
    if(!/^(viewport|robots|googlebot|og:[\w:]+|canonical|JSON-LD)$/i.test(name))return;
    const value=el.tagName==='script'?item.text():item.attr('content')||item.attr('href')||'';
    settings.push({name,selector:selector(el),value:value.slice(0,3000),truncated:value.length>3000});
  });
  return {version:1,source:'static-html',interfaceFacts:captureInterfaceFacts($,finalUrl),signals,elements,elementsTruncated:total>elements.length,settings,contentSections:captureContentSections($,finalUrl)};
}
