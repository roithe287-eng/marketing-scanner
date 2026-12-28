import {readCsv} from './searchConsoleFiles';
import {canonicalPage} from './geoComparison';

export type TrafficSample={start:string;end:string;google?:string;ai?:string};
function day(raw:string){
  const d=raw.trim().replace(/^(\d{4})[./]?(\d{2})[./]?(\d{2})$/,'$1-$2-$3');
  if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)
    throw Error('날짜는 YYYY-MM-DD 형식으로 입력하세요.');
  return d;
}
function count(raw:string|undefined){
  const input=raw?.trim();
  if(!input)return;
  const value=Number(input.replace(/,/g,''));
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(input)||!Number.isSafeInteger(value))throw Error('클릭과 방문은 0 이상의 정수로 확인하세요.');
  return String(value);
}
// Exact URL and period matching. Never reinterpret general GSC clicks as
// AI clicks, or infer GA sessions from other traffic channels.
export function readTrafficTable(text:string,url:string,range?:{start:string;end:string}):TrafficSample{
  if(text.length>1_000_000)throw Error('1MB 이하 표를 선택하세요.');
  const target=canonicalPage(url);
  if(!target)throw Error('진단 URL을 확인하세요.');
  const source=text.replace(/^\uFEFF/,'').replace(/^\s*#.*$/gm,'').trimStart();
  const [header,...rows]=source.split(/\r?\n/,1)[0].includes('\t')?
    source.split(/\r?\n/).filter(s=>s.trim()).map(v=>v.split('\t')):readCsv(source);
  const names=(header||[]).map(v=>v.toLowerCase().replace(/[\s_-]/g,''));
  function column(pattern:RegExp){
    const indexes=names.flatMap((v,i)=>pattern.test(v)?[i]:[]);
    if(indexes.length>1)throw Error('중복된 열이 있습니다. 기간별 집계표를 확인하세요.');
    return indexes[0]??-1;
  }
  const page=column(/^(?:url|페이지|페이지url|page|pageurl|landingpageurl|방문페이지url|인기페이지|toppages)$/);
  const start=column(/^(?:시작일|startdate|start)$/),end=column(/^(?:종료일|enddate|end)$/);
  const google=column(/^(?:googleai클릭수?|googleaiclicks|구글ai클릭수?)$/);
  const ai=column(/^(?:ai추천방문수?|aireferralsessions|ai추천세션수?|aisessions)$/);
  if(page<0||google===-1&&ai===-1)throw Error('URL과 Google AI 클릭 또는 AI 추천 방문 열이 필요합니다. 일반 클릭·세션은 가져오지 않습니다.');
  if((start<0)!==(end<0)||start<0&&(!range?.start||!range.end))throw Error('기간 열이 없으면 먼저 원본의 시작일과 종료일을 지정하세요.');
  const found=rows.filter(row=>canonicalPage(row[page]?.trim()||'')===target);
  if(!found.length)throw Error('진단한 URL과 일치하는 행이 없습니다. 경로와 쿼리까지 확인하세요.');
  if(found.length>1)throw Error('같은 URL이 여러 행입니다. 한 기간의 합계 한 행만 선택하세요.');
  const row=found[0];
  if(row.length!==names.length)throw Error('열 개수를 확인하세요. 쉼표가 들어간 수치는 따옴표로 감싸세요.');
  const a=day(start<0?range!.start:row[start]),b=day(end<0?range!.end:row[end]);
  if(a>b)throw Error('기간이 올바르지 않습니다.');
  const sample={start:a,end:b,google:count(row[google]),ai:count(row[ai])};
  if(sample.google==null&&sample.ai==null)throw Error('이 URL의 수치가 모두 비어 있습니다.');
  return sample;
}
