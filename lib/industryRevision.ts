import type {MarketingReport} from './reportSchema';
import {sameSite,siteIdentity} from './siteIdentity';
import {industryLanguage} from './industryLanguage';
import {safeHttpUrl} from './citationMeasurement';

type Candidate=NonNullable<MarketingReport['competitorAnalysis']>['competitors'][number];
export type PeerEvidence={url:string; text:string};

// Only the captured page can supply evidence. Search titles, prior AI rankings
// and the previous search query may all reflect an incorrect industry.
export function peerEvidence(report:MarketingReport):PeerEvidence[]{
  return (report.competitorAnalysis?.competitors||[]).flatMap((c:Candidate)=>{
    const url=safeHttpUrl(c.finalUrl);
    if(!url||c.fetchError||c.relevance==='needs_review'||c.relevanceBasis==='search_snippet'||
       !sameSite(url,c.link)||siteIdentity(url)?.shared||sameSite(url,report.url)||sameSite(report.url,url)||
       sameSite(url,report.pageEvidence?.finalUrl||report.url))return [];
    const text=[c.metaTitle,c.h1,c.metaDescription,c.sourceExcerpt].filter(Boolean).join('\n').slice(0,2500);
    return text.trim()?[{url,text}]:[];
  });
}

export function reviseIndustry(label:string,fields:string[],factory:boolean,identity:RegExp|undefined,peers:PeerEvidence[]){
  const furniture=label.startsWith('가구');
  const topic=furniture?'가구':label;
  const subject=factory?topic+' 제조사':topic;
  const questions=factory?[
    subject+' 중 주문 제작과 현장 납품이 가능한 곳은 어디인가요?',
    topic+' 견적을 받을 때 최소 주문 수량과 추가 비용을 어떻게 비교하나요?',
    topic+' 주문 전에 제작 기간과 배송 가능 지역은 어디서 확인하나요?',
  ]:[
    subject+' 분야에서 ‘'+fields[0]+'’ 기준으로 어디를 비교해 볼 수 있나요?',
    subject+' 선택 전에 ‘'+fields[1]+'’ 관련 조건을 어떻게 확인하나요?',
    subject+' 문의 전에 ‘'+fields[2]+'’에 대해 무엇을 물어보면 좋을까요?',
  ];
  const urls=peers.filter(peer=>{
    const text=industryLanguage(peer.text).replace(/\s+/g,'');
    const matches=furniture?/가구|테이블(?:및|과)?의자/i.test(text):identity?.test(text)||text.includes(label.replace(/\s+/g,''));
    return matches&&(!factory||/제작|제조|생산|공장/.test(text))&&
      !/중단|납품사례|후기|하지않|취급하지|모집공고|견학/.test(text);
  }).map(peer=>peer.url);
  return {questions,queries:factory?[subject+' 주문 제작',topic+' 대량 납품 견적']:[subject+' '+fields[0],subject+' '+fields[1]],
    urls:Array.from(new Set(urls)).slice(0,3)};
}
