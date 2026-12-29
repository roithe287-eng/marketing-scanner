import type {MarketingReport} from './reportSchema';
import {websiteDisplay} from './websiteDisplay';
import {canonicalPage} from './geoComparison';
import {operatorNamesFor} from './observedLabels';
import {answerMentionsBrand,ownHost,safeHttpUrl} from './citationMeasurement';

export function measurementBrand(target:string,og:string|undefined,title:string,description:string){
  const url=new URL(target);
  const verified=websiteDisplay(url,og,title);
  if(verified.name)return verified.name;
  const raw=operatorNamesFor(target,og||title.split(/[|｜–·]/)[0]||url.hostname)[0];
  const parts=raw.split(/\s*[|｜»]\s*|\s+[-–—:]\s+/).filter(p=>p.length>=2&&p.length<=24);
  if(parts.length>1){
    const identity=parts.filter(part=>!/(홈페이지|소개|공식몰|쇼핑몰|서비스|솔루션|메인|사이트|상품|이벤트|이용안내|상세보기|home$)/i.test(part)&&
      (part.toLowerCase()===url.hostname.replace(/^www\./,'').split('.')[0]||
       ['의 ','은 ','는 ','에서 ','입니다'].some(suffix=>description.includes(part+suffix))));
    if(identity.length===1)return identity[0];
  }
  return (raw||url.hostname).slice(0,60);
}

export function seoulDay(at:number){
  return new Date(at+9*3600000).toISOString().slice(0,10);
}

export function reviewDefaults(report:MarketingReport){
  const page=report.pageEvidence;
  const target=canonicalPage(page?.finalUrl||report.url);
  const stored=report.llmCitationTest?.brandName?.trim()||'';
  const brand=target?measurementBrand(target,stored||report.meta?.siteName,page?.title||'',page?.description||''):stored;
  const same=page&&canonicalPage(page.requestedUrl)===canonicalPage(report.url);
  const place=target&&same?report.siteDiagnostics?.pages.find(p=>canonicalPage(p.url)===target&&!p.noindex)?.localPlaceEvidence:undefined;
  const region=(place?.address||'').match(/^(?:대한민국\s+)?((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)[가-힣]{0,6}\s+[가-힣]{1,8}(?:시|군|구))(?=\s|$)/)?.[1]||'';
  const branch=place?.branch?.trim()||'';
  const body=same?page.bodyText:'';
  const clauses=body.split(/[\n.!?。]/).filter(s=>s.length<140&&!/예외|임시|휴일|변경|격주|예정|휴무\s*없|제외|이전|부터|공휴|않습|지점별|상황|최대|최소|내외|평균|경우|주차/.test(s));
  const single=(pattern:RegExp)=>{
    const hits=clauses.flatMap(s=>Array.from(s.matchAll(pattern),m=>m[1]));
    return new Set(hits).size===1?hits[0]:'';
  };
  const day=single(/매주\s*([월화수목금토일])요일(?:은|에)?\s*(?:정기\s*)?(?:휴무|휴진)/g);
  const lead=single(/(?:제작\s*기간|납기)\s*(?:는|:|：)?\s*([1-9]\d{0,2})\s*영업일(?=[.。\s]|입니다|$)/g);
  const service=single(/(?:서비스|출장|방문)\s*가능\s*지역\s*[:：]\s*([가-힣]{2,8}(?:시|구|군))\s*$/g);
  return {brand,branch,region,franchise:!!place?.franchise,values:{휴무일:day?day+'요일':'',납기:lead,'서비스 지역':service}};
}

// Only an explicit URL in pasted answer content can suggest a citation. The
// reader confirms the screen, including whether the link was a cited source.
export function suggestScreen(text:string,target:string,brand:string){
  const links=Array.from(text.matchAll(/https?:\/\/[^\s<>"'()[\]]+/gi),m=>m[0].replace(/[.,!?。]+$/,''));
  if(links.some(url=>safeHttpUrl(url)&&ownHost(url,target)))return 'cited';
  if(brand&&answerMentionsBrand(text,brand,target))return 'mentioned';
  return 'empty';
}
