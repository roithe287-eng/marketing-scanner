import {canonicalPage} from './geoComparison';
import type {MarketingReport} from './reportSchema';
import {verifiedAnswers} from './citationReview';

export const screenLabels={
  empty:'미입력',cited:'자사 출처 인용',mentioned:'언급만 있음',absent:'언급·인용 없음',
  hidden:'AI 영역 미출현',failed:'조회 실패',
};
export type ScreenResult=keyof typeof screenLabels;

export function repeatedScreens(results:ScreenResult[]){
  const valid=results.filter(v=>v==='cited'||v==='mentioned'||v==='absent');
  const cited=valid.filter(v=>v==='cited').length;
  const rate=valid.length?Math.round(100*cited/valid.length):null;
  return {cited,valid:valid.length,rate,hidden:results.filter(v=>v==='hidden').length,
    failed:results.filter(v=>v==='failed').length,changed:valid.length===3?new Set(valid).size>1:null};
}

export function citationCounts(report:MarketingReport,target:string,start:string,end:string){
  const page=canonicalPage(target);
  if(!page||!start||!end||start>end)return null;
  const rows=verifiedAnswers(report).filter(r=>{
    const time=Date.parse(r.measuredAt||'');
    if(!Number.isFinite(time)||r.sources?.some(s=>s.ownership==='unresolved'))return false;
    const day=new Date(time+9*3600000).toISOString().slice(0,10);
    return day>=start&&day<=end;
  });
  const cited=rows.filter(r=>r.sources?.some(s=>s.ownership==='own'&&canonicalPage(s.url)===page)).length;
  return rows.length?{cited,total:rows.length}:null;
}

export function observedCount(raw:string){
  if(!raw.trim())return '미연결';
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw.trim()))return '정수 확인 필요';
  const count=Number(raw.replace(/,/g,''));
  return Number.isSafeInteger(count)?count.toLocaleString('ko-KR')+'건':'정수 확인 필요';
}
