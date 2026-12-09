import * as cheerio from 'cheerio';
import {budgetFetch,withBudget} from './runtime/budget';
import type {LocalPlaceEvidence,HospitalRegistry} from './localPlaceSchema';

import {AccessError} from './security/request';
import {siteIdentity} from './siteIdentity';
import {addressRegion} from './localDirectoryFields';
import {observedArea} from './localArea';
import {quarterCandidates,facilityKey,facilityAlias,type Facility} from './hiraQuarter';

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
  const province=addressRegion(evidence.address);
  const matches=records.flatMap(record=>{
    const name=searchName(evidence.name),exact=facilityKey(record.name)===facilityKey(name);
    const aliasMatch=facilityAlias(record.name)===facilityAlias(name);
    const url=validUrl(record.url),officialRoad=roadKey(record.address);
    const officialArea=observedArea(record.address);
    if(province&&addressRegion(record.address)&&province!==addressRegion(record.address))return [];
    if(!province&&siteArea&&officialArea&&siteArea.area!==officialArea.area)return [];
    const addressParts=record.address.split(/\s+/u);
    if(officialRoad&&siteRoad&&officialRoad!==siteRoad)return [];
    if(district&&!addressParts.includes(district)&&record.address)return [];
    const sameRoad=!!siteRoad&&officialRoad===siteRoad;
    const sameHost=!!url&&host(url)===host(site);
    const brandOnSite=facilityAlias(name).includes(facilityAlias(record.name))&&facilityAlias(record.name).length>=3;
    if(!exact&&!aliasMatch&&!(sameHost&&brandOnSite&&siteIdentity(site)?.shared===false))return [];
    return (exact&&sameHost)||(sameRoad&&(district&&addressParts.includes(district)||province==='세종'&&addressRegion(record.address)===province))?[{...record,url}]:[];
  });
  return matches.length===1?matches[0]:undefined;
}
export async function collectHospitalRegistry(evidence:LocalPlaceEvidence|undefined,site:string,limited=false):Promise<HospitalRegistry|undefined>{
  if(evidence?.sector!=='medical'||limited)return;
  const rawKey=process.env.HIRA_SERVICE_KEY?.trim();
  let live:HospitalRegistry={status:'not_configured'};
  if(rawKey)try {
    const key=/%[0-9a-f]{2}/i.test(rawKey)?decodeURIComponent(rawKey):rawKey;
    live=await withBudget(30_000,async()=>{
      let keyParam='ServiceKey';
      const request=async(rows:number)=>{
        const url=new URL(endpoint);
        url.search=new URLSearchParams({[keyParam]:key,pageNo:'1',numOfRows:String(rows),yadmNm:searchName(evidence.name)}).toString();
        const res=await budgetFetch(url,{redirect:'error',cache:'no-store',headers:{Accept:'*/*'}});
        const xml=await res.text();
        // Keep credentials, request URLs and facility data out of application logs.
        const code=xml.match(/<(?:returnReasonCode|resultCode)>\s*(\d{1,3})\s*<\//i)?.[1];
        const total=Number(xml.match(/<totalCount>\s*(\d{1,8})\s*<\/totalCount>/i)?.[1]);
        const message=xml.match(/<(?:returnAuthMsg|resultMsg)>\s*([^<]{1,300})</i)?.[1]??'';
        const reason=/UNREGISTERED.?IP|IP.?등록|허용.*IP/i.test(message)?'ip'
          :/KEY|인증|AUTH|APPROV|승인/i.test(message)?'authorization'
          :/LIMIT|QUOTA|트래픽|초과/i.test(message)?'quota'
          :/PARAMETER|파라미터|요청변수|요청 변수/i.test(message)?'parameters'
          :/DATABASE|서버|INTERNAL|시스템|APPLICATION.?ERROR/i.test(message)?'provider':'unspecified';
        console.info('[hira] lookup', {http:res.status,code:code??'unknown',rows,...(code==='00'||code==='0'?{}:{reason})});
        return {ok:res.ok,http:res.status,xml,code,total};
      };
      let page=await request(10);
      if(['10','11','30'].includes(page.code??'')){
        keyParam='serviceKey';
        page=await request(10);
      }else if(page.code==='99'||page.http>=500){
        page=await request(10);
      }
      if(page.ok&&/^(?:00|0)$/.test(page.code??'')&&page.total>10&&page.total<=100)page=await request(100);
      return page.ok?readHospitalRegistry(page.xml,evidence,site):{status:'unavailable'} as const;
    });
  }catch(error){
    console.info('[hira] lookup',{failure:error instanceof AccessError&&error.status===504?'timeout':'transport'});
    live={status:'unavailable'};
  }
  if(live.status==='matched')return live;
  try {
    const quarter=await quarterCandidates(searchName(evidence.name),site);
    const record=matchFacility(quarter.candidates,evidence,site);
    if(record)return {status:'matched',record,quarter:quarter.period,liveStatus:live.status};
  }catch{/* An unavailable quarterly source must never interrupt a diagnosis. */}
  return live;
}
