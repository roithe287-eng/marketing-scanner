import * as cheerio from 'cheerio';
import {budgetFetch,withBudget} from './runtime/budget';
import type {LocalPlaceEvidence,HospitalRegistry} from './localPlaceSchema';

import {observedArea} from './localArea';
import {quarterCandidates,facilityKey,type Facility} from './hiraQuarter';

const endpoint='https://apis.data.go.kr/B551182/hospInfoServicev2/getHospBasisList';

const searchName=(name:string)=>name.split(/\s*[|｜]\s*|\s*[-–:]\s*(?:메인|홈페이지|공식홈|진료안내|진료예약)/u)[0].trim();
const validUrl=(raw:string)=>{
  try {
    if(!raw)return '';
    const url=new URL(/^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(raw)?'https://'+raw:raw);
    return /^https?:$/.test(url.protocol)&&!url.username&&!url.password&&!url.port?url.href:'';
  } catch {return '';}
};
const host=(url:string)=>new URL(url).hostname.toLowerCase().replace(/^www\./,'');
function roadKey(address:string){
  const match=address.match(/([가-힣\d·.]+(?:로|길)(?:\s*\d+(?:번길|길))?)\s+(\d+(?:-\d+)?)(?!\d)/u);
  return match?facilityKey(match[1]+' '+match[2]):'';
}
export function readHospitalRegistry(xml:string,evidence:Pick<LocalPlaceEvidence,'name'|'address'>,site:string):HospitalRegistry{
  if(!xml||xml.length>400000||/<!DOCTYPE|<!ENTITY/i.test(xml))return {status:'unavailable'};
  const $=cheerio.load(xml,{xml:true});
  if(!/^(?:00|0)$/.test($('header > resultCode').text().trim()))return {status:'unavailable'};
  const total=Number($('body > totalCount').text());
  const items=$('body > items > item').toArray();
  if(!Number.isInteger(total)||total<0||total!==items.length)return {status:'unconfirmed'};
  const records=items.map(el=>{
    const field=(name:string,max:number)=>$(el).children(name).text().trim().slice(0,max);
    return {name:field('yadmNm',120),address:field('addr',400),phone:field('telno',60),url:field('hospUrl',2048)};
  });
  const record=matchFacility(records,evidence,site);
  return record?{status:'matched',record}:{status:'unconfirmed'};
}

function matchFacility(records:Facility[],evidence:Pick<LocalPlaceEvidence,'name'|'address'>,site:string){
  const siteRoad=roadKey(evidence.address),siteArea=observedArea(evidence.address);
  const district=evidence.address.match(/(?:^|\s)([가-힣]+(?:시|군|구))(?=\s)/gu)?.map(part=>part.trim()).filter(part=>!/(?:광역시|특별시|특별자치시)$/.test(part)).at(-1);
  const matches=records.flatMap(record=>{
    if(facilityKey(record.name)!==facilityKey(searchName(evidence.name)))return [];
    const url=validUrl(record.url),officialRoad=roadKey(record.address);
    const officialArea=observedArea(record.address);
    if(siteArea&&officialArea&&siteArea.area!==officialArea.area)return [];
    const addressParts=record.address.split(/\s+/u);
    if(officialRoad&&siteRoad&&officialRoad!==siteRoad)return [];
    if(district&&!addressParts.includes(district)&&record.address)return [];
    const sameRoad=!!siteRoad&&officialRoad===siteRoad;
    const sameHost=!!url&&host(url)===host(site);
    return sameHost||(sameRoad&&district&&addressParts.includes(district))?[{...record,url}]:[];
  });
  return matches.length===1?matches[0]:undefined;
}
export async function collectHospitalRegistry(evidence:LocalPlaceEvidence|undefined,site:string,limited=false):Promise<HospitalRegistry|undefined>{
  if(evidence?.sector!=='medical'||limited)return;
  const rawKey=process.env.HIRA_SERVICE_KEY?.trim();
  let live:HospitalRegistry={status:'not_configured'};
  if(rawKey)try {
    const url=new URL(endpoint);
    let key=rawKey;
    if(/%[0-9a-f]{2}/i.test(key))key=decodeURIComponent(key);
    url.search=new URLSearchParams({ServiceKey:key,yadmNm:searchName(evidence.name),pageNo:'1',numOfRows:'100'}).toString();
    live=await withBudget(7500,async()=>{
      const options={redirect:'error',cache:'no-store',headers:{Accept:'application/xml'}} as const;
      let response=await budgetFetch(url,options);
      let xml=await response.text();
      if(/<returnReasonCode>\s*(?:10|11|30)\s*<\/returnReasonCode>/i.test(xml)){
        url.searchParams.delete('ServiceKey');
        url.searchParams.set('serviceKey',key);
        response=await budgetFetch(url,options);
        xml=await response.text();
      }
      return response.ok?readHospitalRegistry(xml,evidence,site):{status:'unavailable'} as const;
    });
  }catch{live={status:'unavailable'};}
  if(live.status==='matched')return live;
  try {
    const quarter=await quarterCandidates(searchName(evidence.name));
    const record=matchFacility(quarter.candidates,evidence,site);
    if(record)return {status:'matched',record,quarter:quarter.period,liveStatus:live.status};
  }catch{/* An unavailable quarterly source must never interrupt a diagnosis. */}
  return live;
}
