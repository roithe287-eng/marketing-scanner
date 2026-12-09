import * as cheerio from 'cheerio';
import {budgetFetch,withBudget} from './runtime/budget';
import type {LocalPlaceEvidence,HospitalRegistry} from './localPlaceSchema';

const endpoint='https://apis.data.go.kr/B551182/hospInfoServicev2/getHospBasisList';
const compact=(value:string)=>value.normalize('NFKC').replace(/[\s·()]/gu,'').toLowerCase();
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
  return match?compact(match[1]+' '+match[2]):'';
}
export function readHospitalRegistry(xml:string,evidence:Pick<LocalPlaceEvidence,'name'|'address'>,site:string):HospitalRegistry{
  if(!xml||xml.length>400000||/<!DOCTYPE|<!ENTITY/i.test(xml))return {status:'unavailable'};
  const $=cheerio.load(xml,{xml:true});
  if(!/^(?:00|0)$/.test($('header > resultCode').text().trim()))return {status:'unavailable'};
  const total=Number($('body > totalCount').text());
  const items=$('body > items > item').toArray();
  if(!Number.isInteger(total)||total<0||total!==items.length)return {status:'unconfirmed'};
  const matches=items.flatMap(el=>{
    const field=(name:string,max:number)=>$(el).children(name).text().trim().slice(0,max);
    const name=field('yadmNm',120),address=field('addr',400),phone=field('telno',60);
    const url=validUrl(field('hospUrl',2048));
    if(compact(name)!==compact(searchName(evidence.name)))return [];
    const officialRoad=roadKey(address),siteRoad=roadKey(evidence.address);
    if(officialRoad&&siteRoad&&officialRoad!==siteRoad)return [];
    const sameRoad=!!siteRoad&&officialRoad===siteRoad;
    const sameHost=!!url&&host(url)===host(site);
    const district=evidence.address.match(/(?:^|\s)([가-힣]+(?:시|군|구))(?=\s)/gu)?.map(part=>part.trim()).filter(part=>!/(?:광역시|특별시|특별자치시)$/.test(part)).at(-1);
    const sameDistrict=!!district&&address.split(/\s+/u).includes(district);
    return sameHost||(sameRoad&&sameDistrict)?[{name,address,phone,url}]:[];
  });
  return matches.length===1?{status:'matched',record:matches[0]}:{status:'unconfirmed'};
}
export async function collectHospitalRegistry(evidence:LocalPlaceEvidence|undefined,site:string,limited=false):Promise<HospitalRegistry|undefined>{
  if(evidence?.sector!=='medical'||limited)return;
  const rawKey=process.env.HIRA_SERVICE_KEY?.trim();
  if(!rawKey)return {status:'not_configured'};
  try {
    const url=new URL(endpoint);
    let key=rawKey;
    if(/%[0-9a-f]{2}/i.test(key))key=decodeURIComponent(key);
    url.search=new URLSearchParams({serviceKey:key,yadmNm:searchName(evidence.name),pageNo:'1',numOfRows:'100'}).toString();
    return await withBudget(4500,async()=>{
      const response=await budgetFetch(url,{redirect:'error',cache:'no-store',headers:{Accept:'application/xml'}});
      if(!response.ok)return {status:'unavailable'} as const;
      return readHospitalRegistry(await response.text(),evidence,site);
    });
  }catch{return {status:'unavailable'};}
}
