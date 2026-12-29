import {siteIdentity} from './siteIdentity';

type IdentityInput={url:string;finalUrl?:string;ogSiteName?:string;bodyText?:string;imageAlts?:string[]};

// Alternative spellings are scoped to first-party hosts, never shared storefronts.
const operatorNames=new Map<string,string[]>([
  ['leeungnomuseum.or.kr',['이응노미술관','Lee Ungno Museum','Leeungno Museum']],
  ['10x10.co.kr',['텐바이텐','10x10']],
]);
export function operatorNamesFor(target:string,raw:string){
  let host='';
  try{host=new URL(target).hostname.replace(/^www\./,'');}catch{}
  const known=operatorNames.get(host);
  if(known)return known;
  const academy=raw.trim().match(/^([a-z0-9가-힣]{2,20}\s*어학원)\s+(?:토익|토플|toeic|toefl)\s+(?:실제\s*문제|기출\s*문제|수업|강의|강좌)/i);
  return [academy?.[1]||raw.trim()];
}

/** Keep raw Open Graph fields unchanged. A service-page title alone cannot identify a company. */
export function observedOperator(data:IdentityInput){
  const label=operatorNamesFor(data.finalUrl||data.url,data.ogSiteName||'')[0];
  if(label)return label;
  const identity=siteIdentity(data.finalUrl||data.url);
  if(!identity||identity.shared)return '';
  const stem=identity.host.split('.')[0];
  if(!/^[a-z][a-z0-9-]{2,28}$/.test(stem))return '';
  const logo=data.imageAlts?.map(s=>s.match(/^([a-z][a-z0-9-]+)\s+(?:로고|logo)$/i)?.[1])
    .find(name=>name?.toLowerCase()===stem);
  if(!logo)return '';
  const text=data.bodyText||'';
  const names=new Set<string>();
  for(const m of text.matchAll(/(?:^|[\s(])([가-힣]{2,16})의\s+[^()\n]{1,40}\(\s*([a-z][a-z0-9-]+)['’]s\b/gi)){
    if(m[2].toLowerCase()===stem&&new RegExp('(?:^|\\s)'+m[1]+'\\s+(?:브로셔|회사소개|소개서|공식)').test(text))names.add(m[1]);
  }
  return names.size===1?[...names][0]:logo;
}

const buy=/^(?:바로\s*|즉시\s*|지금\s*)?(?:구매|주문|결제)\s*(?:하기|신청)?$|^buy\s*now$/i;
const utility=/주문\s*(?:내역|조회|배송|확인|취소)|구매\s*(?:가이드|안내|후기|내역|리뷰|평)|회원\s*가입|가입\s*시|카카오\s*친구|적립금|쿠폰\s*(?:받기|다운)/;
export function primaryActions(actions:string[],commerce:boolean){
  if(!commerce)return actions;
  const primary=actions.filter(s=>buy.test(s));
  const other=actions.filter(s=>!buy.test(s)&&!utility.test(s));
  return [...new Set([...primary,...other].filter(s=>!/[{}]/.test(s)))];
}
