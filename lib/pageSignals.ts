import {sameSite} from './siteIdentity';
import type {IndustryDecision} from './industryDecisionSchema';

type Page = {
  url:string;finalUrl?:string;title:string;h1:string[];description:string;
  bodyText:string;ctaButtons?:string[];productContext?:{commerce?:boolean};
  productDiscovery?:{commerce?:boolean};
};

const entry=/^\/(?:(?:ko|kr|kor|web|user|front|home|portal|main)\/){0,3}(?:(?:main|index|home)(?:\.(?:do|html?|jsp|php|aspx?))?\/?)?$/i;
const organization=/(?:^|[\s|｜·:–-])(?:(?:한국|국립|국가|국토|대한민국)[가-힣·]{0,22}(?:연구원|재단|진흥원|평가원|개발원|박물관|공단|위원회|자원관|국어원|국악원)|[가-힣]{2,16}(?:위원회|진흥원|연구원))(?=$|[\s|｜·:–-])/;
const services=/정보\s*공개|공공\s*데이터|연구\s*(?:보고서|성과|자료|과제|배경)|정책\s*(?:자료|연구)|경영\s*공시|주요\s*사업|사업\s*공고|민원\s*신청|기관\s*소개|보도\s*자료|소장품|발간물|공모\s*결과|고용\s*지원|지원\s*사업|사업\s*안내|복지\s*서비스|지원금/;

/** Use the submitted page only. A related article or the domain alone is insufficient. */
export function pageSignal(p:Page){
  const url=p.finalUrl||p.url;
  if(!sameSite(url,p.url))return;
  const address=new URL(url);
  const title=p.title.trim(), h1=p.h1||[], description=p.description||'';
  const name=[title,...h1].join(' '), body=(p.bodyText||'').slice(0,12000);
  const entryPage=entry.test(address.pathname)&&!address.search;
  const store=p.productContext?.commerce||p.productDiscovery?.commerce||
    /쇼핑몰|공식몰|장바구니|주문하기|구매하기|바로\s*구매|여행\s*예약|정기\s*후원|후원하기/.test([name,...p.ctaButtons||[]].join(' '));
  // Institutional portals also use a single site directory before main.do.
  const portal=!address.search&&/^\/[a-z0-9_-]{2,20}\/(?:main|index)\.(?:do|jsp|html?)$/i.test(address.pathname)
    &&/정보\s*공개|경영\s*공시/.test(body)&&/연구\s*보고서|사업\s*공고|공공\s*데이터/.test(body);
  const institution=/\.(?:go|or|re)\.kr$/i.test(address.hostname)||
    portal&&/\.kr$/i.test(address.hostname)&&/경영\s*공시/.test(body)&&/정보\s*공개/.test(body)&&h1.some(v=>v.includes(title)&&organization.test(v));
  if(entryPage&&!store&&/\.kr$/i.test(address.hostname)){
    const policyPortal=address.hostname.endsWith('.go.kr')&&/종합정보시스템|정책정보포털/.test(title)&&
      /정책/.test(body)&&/연구자료|사업편람|정책자료/.test(body.replace(/\s/g,''));
    const disclosure=/정보\s*공개/.test(body)&&/사업\s*실명제|공공\s*데이터|적극\s*행정|경영\s*공시/.test(body);
    if(policyPortal||disclosure&&(organization.test(title)||/거래소$/.test(title)&&/운영규칙/.test(body)))
      return {kind:'public_service' as const,field:'title' as const,text:title,url};
  }
  if((entryPage||portal)&&!store&&institution&&organization.test(name)){
    const gov=address.hostname.endsWith('.go.kr');
    const heading=h1.find(v=>organization.test(v));
    if(gov||services.test(description+' '+body)||heading&&organization.test(title)){
      return {kind:'public_service' as const,field:organization.test(title)?'title' as const:'heading' as const,text:organization.test(title)?title:heading!,url};
    }
  }
  // A title such as '학습지' on a product row is not evidence of an education provider.
  if(entryPage&&!/\.(?:go|ac|re)\.kr$/i.test(address.hostname)&&!/수강\s*신청|강좌|학원|교습소|온라인\s*강의/.test(name)){
    const rows=body.split(/상품명\s*[:：]/).slice(1).map(v=>v.match(/^[\s\S]{1,280}?판매가\s*[:：]\s*[\d,]+\s*원/)?.[0].trim()).filter((v):v is string=>!!v);
    if(new Set(rows).size>=2&&/소비자가|할인판매가|장바구니|상품\s*요약설명/.test(body)){
      return {kind:'commerce' as const,field:'body' as const,text:rows[0],url};
    }
  }
  if(!store&&/(?:코딩|컴퓨터|프로그래밍)\s*(?:학원|스쿨|교습소)/.test(name)&&
    /학부모|수강생|진학/.test(description)&&/교습소|수강\s*신청|학원/.test(description)&&
    /학생|수업|가르칩니다|커리큘럼/.test(body)){
    return {kind:'education' as const,field:'description' as const,text:description,url};
  }
}

export function signalDecision(signal:NonNullable<ReturnType<typeof pageSignal>>):IndustryDecision{
  const {kind,field,text,url:sourceUrl}=signal;
  const evidence=[{field,text:text.slice(0,240),url:sourceUrl}];
  if(kind==='public_service')return {status:'page_type',kind,label:'공공기관 안내·자료',sourceUrl,evidence};
  return {status:'matched',category:kind==='education'?'education':'ecommerce',
    label:kind==='education'?'교육·교습':'온라인 상품 판매',sourceUrl,evidence};
}
