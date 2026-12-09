// Legacy response fixtures used to test reports created before the source change.
import {areaLabel,observedArea} from '../../lib/localArea';
import * as cheerio from 'cheerio';
import {sameSite} from '../../lib/siteIdentity';
import {PLACE_DETECTION_ORDER,placeSector} from '../../lib/localPlaceCatalog';
import type {LocalPlaceEvidence,LocalPlaceItem} from '../../lib/localPlaceSchema';
const clean=(v:unknown,max:number)=>typeof v==='string'?cheerio.load(v).text().replace(/\s+/gu,' ').trim().slice(0,max):'';
const key=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/\(주\)|주식회사|[\s\p{P}\p{S}]/gu,'');
function publicLink(value:unknown){try{if(typeof value!=='string'||value.length>2048)return '';const u=new URL(value);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!u.port?u.href:'';}catch{return '';}}
export function localPlaceQueries(evidence:LocalPlaceEvidence){
  const region=evidence.address.match(/^[가-힣]+\s+[가-힣]+(?:시|군|구)(?:\s+[가-힣]+구)?(?=\s|$)/u)?.[0]||areaLabel(observedArea(evidence.address,evidence.name))||areaLabel(evidence.repair?.areas[0])||evidence.seasonal?.destinations[0]?.label||'';
  return [...new Set([region?`${evidence.name} ${region}`:evidence.name,evidence.name])].map(q=>q.slice(0,180)).slice(0,2);
}
export function localPlaceItem(raw:unknown,evidence:LocalPlaceEvidence,url:string):LocalPlaceItem|null {
  if(!raw||typeof raw!=='object')return null;
  const item=raw as Record<string,unknown>,name=clean(item.title,200);if(!name)return null;
  const link=publicLink(item.link),address=clean(item.address,300),roadAddress=clean(item.roadAddress,300);
  const addressKey=(s:string)=>key(s).replace(/특별자치시|특별자치도|특별시|광역시/g,'');
  const addressMatch=!!evidence.address&&[address,roadAddress].some(a=>addressKey(a).length>=10&&addressKey(evidence.address).includes(addressKey(a)));
  const domainMatch=!!link&&sameSite(link,url);
  const nameMatch=key(name)===key(evidence.name)||(domainMatch&&addressMatch&&key(name).length>=4&&key(evidence.name).endsWith(key(name)));
  const branchMatch=!evidence.branch||key(name).includes(key(evidence.branch));
  const headquarters=evidence.franchise&&!evidence.branch;
  const category=clean(item.category,200);
  const categorySector=PLACE_DETECTION_ORDER.find(id=>id!=='local'&&placeSector(id).identity.test(category));
  const related=[['custom_apparel','retail'],['restaurant','cafe'],['home_service','living'],['rental','retail','fitness']];
  const categoryConflict=!!categorySector&&evidence.sector!=='local'&&categorySector!==evidence.sector&&!related.some(group=>group.includes(categorySector)&&group.includes(evidence.sector));
  const consistent=nameMatch&&branchMatch&&!headquarters&&!categoryConflict&&(domainMatch||addressMatch);
  const reasons=[...(categoryConflict?['홈페이지 업종과 API 업종이 달라 확인 필요']:[]),...(nameMatch?['홈페이지 업체명과 일치']:['업체명·지점 직접 확인']),...(domainMatch?['홈페이지 도메인 일치']:[]),...(addressMatch?['홈페이지 주소 일치']:[]),...(headquarters?['브랜드 본사·지점 구분 필요']:[])].slice(0,4);
  return {name,category,description:clean(item.description,700),address,roadAddress,link,
    mapUrl:'https://map.naver.com/p/search/'+encodeURIComponent([name,roadAddress||address].filter(Boolean).join(' ').slice(0,170)),match:consistent?'consistent':'candidate',reasons};
}
