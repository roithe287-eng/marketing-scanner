import {canonicalPage} from './geoComparison';
import type {MarketingReport} from './reportSchema';
import {verifiedAnswers} from './citationReview';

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
