import {brandMentioned,ownHost,safeHttpUrl} from './citationMeasurement';

export type SurfaceReading={
  state:'cited'|'mentioned'|'absent'|'hidden'|'incomplete'|'failed';
  total:number;
  links:string[];
};
export type NaverPair={brief:SurfaceReading;tab:SurfaceReading;observedAt:string};
export type EvidenceSet={
  answer:string;urls:string[];expected:number;opened:boolean;ready:boolean;
};

export function interpretSources(input:EvidenceSet,site:string,brand:string):SurfaceReading{
  const unknown:SurfaceReading={state:'incomplete',total:0,links:[]};
  if(!input.ready||!input.opened||input.expected<1||input.expected>100||!input.answer.trim()||
    /(?:검색|준비|생성|확인|작성|불러오는)\s*중(?:입니다|\.|…|$)|관련 질문만|잠시 후 다시|비정상적인 접근|자동입력 방지/.test(input.answer))return unknown;
  const sources=new Map<string,string>();
  const links=new Set<string>();
  for(const raw of input.urls){
    const safe=safeHttpUrl(raw);
    if(!safe)continue;
    const u=new URL(safe);
    if(/^(?:search|m\.search|cr|link|nid|help|keep|adcr)\.naver\.com$/.test(u.hostname)||u.hostname==='naver.me')continue;
    u.hash='';
    for(const key of Array.from(u.searchParams.keys()))if(/^(utm_|gclid|fbclid)/i.test(key))u.searchParams.delete(key);
    sources.set(u.href,safe);
    if(ownHost(safe,site))links.add(u.host+u.pathname);
  }
  if(sources.size!==input.expected)return {...unknown,total:sources.size};
  const mention=!!brand&&brandMentioned(input.answer,brand,site);
  return {state:links.size?'cited':mention?'mentioned':'absent',total:sources.size,links:[...links]};
}
