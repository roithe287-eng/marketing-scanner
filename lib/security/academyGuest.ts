/** Short-lived, host-only state for an anonymous public landing → return trip.
 * Never seed this from browser, customer, request or login credentials. */
export const academyOrigin='https://www.pagoda21.com';
export const academyHome=academyOrigin+'/pagoda21/home/index.do';
export function publicAcademyPage(url:URL){
  if(url.origin!==academyOrigin||url.username||url.password||url.hash)return false;
  if(url.href===academyHome)return true;
  if(url.pathname!=='/pagoda21/register/class/Step1Page.do')return false;
  const params=[...url.searchParams];
  return params.length<=3&&new Set(params.map(([k])=>k)).size===params.length&&
    params.every(([key,v])=>/^(brancode|lsubjcode|subjcode)$/.test(key)&&/^\d{1,6}$/.test(v));
}

export class AcademyGuest {
  private jar=new Map<string,{value:string,path:string,expires:number}>();
  remember(url:URL,headers:Headers){
    if(url.origin!==academyOrigin)return;
    for(const line of headers.getSetCookie()){
      const [first,...flags]=line.split(';').map(part=>part.trim());
      const match=/^([a-z0-9_.-]{1,64})=([\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]{0,1024})$/i.exec(first);
      if(!match)continue;
      const [,name,value]=match;
      const attr=(key:string)=>flags.find(s=>s.toLowerCase().startsWith(key+'='))?.slice(key.length+1);
      const domain=attr('domain');
      if(domain&&!/^[.]?(?:www\.)?pagoda21\.com$/i.test(domain))continue;
      const path=attr('path')||url.pathname.slice(0,url.pathname.lastIndexOf('/'))||'/';
      if(!path.startsWith('/'))continue;
      const key=name+'|'+path;
      const expires=attr('max-age')!==undefined?Date.now()+Number(attr('max-age'))*1000:attr('expires')?Date.parse(attr('expires')!):Infinity;
      if(!value||!(expires>Date.now()))this.jar.delete(key);
      else if(this.jar.size<12)this.jar.set(key,{value:first,path,expires});
    }
  }
  forPage(url:URL){
    if(url.origin!==academyOrigin||(!publicAcademyPage(url)&&url.pathname!=='/sso/sso_identify.do'))return '';
    return [...this.jar.values()].filter(c=>c.expires>Date.now()&&(url.pathname===c.path||url.pathname.startsWith(c.path.replace(/\/$/,'')+'/')))
      .sort((a,b)=>b.path.length-a.path.length).map(c=>c.value).join('; ');
  }
}
