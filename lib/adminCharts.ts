import {ACTIVITY_LABELS,type ActivityAction,type ActivityPeriod,type ActivityStats,type AdminOverview,type AdminCustomerActivity} from './saas/activityTypes';
import type {Inquiry} from './saas/types';
import {inquiryPlanLabel} from './pricing';
import {inquiryServiceLabels} from './inquiry';
export const actors={owner:'관리자 본인',customers:'고객 계정',network:'허용 네트워크 · 비로그인'} as const;
export type Actor=keyof typeof actors;
export type Scope=Actor|'all';
export const metrics={analyze_success:'진단 완료',pdf_ready:'PDF 생성',share_created:'링크 생성',analyze_failed:'진단 실패'} as const;
export type Metric=keyof typeof metrics;
export const statusNames={all:'전체 고객',approved:'승인 유효',ready:'활성화 완료',waiting:'활성화 대기',inactive:'중지·기간 종료'} as const;
export type Status=keyof typeof statusNames;
export const inquiriesByStatus={all:'전체',pending:'검토 대기',approved:'승인 완료',closed:'종료',failed:'알림 실패'} as const;
export type Inbox=keyof typeof inquiriesByStatus;
export const numberText=(n=0)=>Number(n).toLocaleString('ko-KR');
export function visibleInquiries(items:Inquiry[],filter:Inbox,query:string){
  const q=query.trim().toLowerCase();
  return items.filter(item=>(filter==='all'||(filter==='failed'?item.notification?.status==='failed':item.status===filter))&&
    (!q||[item.name,item.company,item.email,item.contact,item.url,inquiryPlanLabel(item.planId),...inquiryServiceLabels(item.services||[])].join(' ').toLowerCase().includes(q)));
}
export function customerStatus(customer:AdminCustomerActivity,at:number) {
  return customer.status==='suspended'||customer.expiresAt<=at?'inactive':!customer.activated?'waiting':'ready';
}
export function inStatus(c:AdminCustomerActivity,status:Status,at:number) {
  const current=customerStatus(c,at);
  return status==='all'||(status==='approved'?current!=='inactive':status===current);
}
export function aggregate(parts:ActivityStats[]){
  const result:ActivityStats={};
  for(const part of parts)for(const key of Object.keys(ACTIVITY_LABELS) as ActivityAction[])
    result[key]=(result[key]||0)+Number(part[key]||0);
  return result;
}
export function overviewData(data:AdminOverview,period:ActivityPeriod,scope:Scope,metric:Metric){
  const keys=Object.keys(actors) as Actor[];
  const included=keys.filter(k=>scope==='all'||scope===k);
  const series=data.groups;
  const stats=(key:Actor)=>period==='all'?series[key].totals:aggregate(series[key].daily.slice(-Number(period)).map(d=>d.counts));
  const groups={owner:stats('owner'),customers:stats('customers'),network:stats('network')};
  // The API provides 30 daily buckets even when the totals cover the whole history.
  const byDay=new Map<string,number>();
  for(const key of included)for(const row of series[key].daily){
    byDay.set(row.day,(byDay.get(row.day)||0)+Number(row.counts[metric]||0));
  }
  const days=Array.from(byDay,([day,value])=>({day,value})).sort((a,b)=>a.day.localeCompare(b.day))
    .slice(period==='all'?-30:-Number(period));
  return {groups,days,stats:aggregate(included.map(key=>groups[key]))};
}
