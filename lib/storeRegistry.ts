import {withBudget,budgetFetch} from './runtime/budget';
import type {LocalPlaceEvidence,StoreRegistry} from './localPlaceSchema';
import {addressRegion,directoryKey} from './localDirectoryFields';
import {storeDistrictRows,type StoreRow} from './semasDirectory';

function building(address:string){
  const hit=address.match(/([가-힣a-zA-Z\d·.]+(?:로|길)(?:\s*\d+(?:번길|길))?)\s+(\d+(?:-\d+)?)(?![\d-])/u);
  return hit?directoryKey(hit[1])+' '+hit[2]:'';
}
export function sameStore(row:StoreRow,e:LocalPlaceEvidence){
  const [,name,branch,,address]=row,road=building(e.address);
  if(!road||road!==building(address)||addressRegion(e.address)!==addressRegion(address))return false;
  const district=address.split(/\s+/)[1];
  if(addressRegion(address)!=='세종'&&!e.address.split(/\s+/).includes(district))return false;
  const label=e.name.split(/\s*[|｜]\s*|\s+-\s+/u)[0],own=directoryKey(label);
  const shop=directoryKey(name),outlet=directoryKey(branch),ownBranch=directoryKey(e.branch);
  if(ownBranch&&outlet&&ownBranch!==outlet&&!own.endsWith(outlet))return false;
  return own===shop||own===shop+outlet||!!ownBranch&&own===shop+ownBranch;
}
export async function collectStoreRegistry(e:LocalPlaceEvidence|undefined,limited=false):Promise<StoreRegistry|undefined>{
  if(!e||limited||e.sector==='medical')return;
  const region=addressRegion(e.address);
  if(!region||!building(e.address))return {status:'unconfirmed'};
  try{
    const {rows,period}=await storeDistrictRows(region,e.address);
    const matches=rows.filter(r=>sameStore(r,e));
    if(matches.length!==1)return {status:'unconfirmed'};
    const [id,name,branch,category,address]=matches[0];
    const quarter:StoreRegistry={status:'matched',period,record:{name,branch,category,address}};
    const updated=await currentStore(id);
    if(!updated)return quarter;
    if(!sameStore(updated,e))return {status:'unconfirmed'};
    return {status:'matched',record:{name:updated[1],branch:updated[2],category:updated[3],address:updated[4]}};
  }catch{return {status:'unavailable'};}
}

export async function currentStore(id:string):Promise<StoreRow|undefined>{
  const raw=process.env.SEMAS_SERVICE_KEY?.trim()||process.env.HIRA_SERVICE_KEY?.trim();
  if(!raw||!/^MA[0-9]{12,24}$/.test(id))return;
  try{return await withBudget(6500,async()=>{
    const url=new URL('https://apis.data.go.kr/B553077/api/open/sdsc2/storeOne');
    const key=/%[\da-f]{2}/i.test(raw)?decodeURIComponent(raw):raw;
    for(const param of ['servicekey','serviceKey']){
      url.search=new URLSearchParams({[param]:key,key:id,type:'json'}).toString();
      const res=await budgetFetch(url,{redirect:'error',cache:'no-store'});
      const body=await res.text();
      if(body.length>64000)return;
      if(param==='servicekey'&&/<returnReasonCode>\s*(10|11|30)\s*</.test(body))continue;
      if(!res.ok)return;
      const data=JSON.parse(body),header=data.header??data.response?.header,content=data.body??data.response?.body;
      const list=content?.items?.item??content?.items;
      if(!['00','0'].includes(String(header?.resultCode))||!Array.isArray(list)||list.length!==1)return;
      const item=list[0];if(item?.bizesId!==id)return;
      const row:StoreRow=[id,item.bizesNm,item.brchNm||'',item.indsSclsNm,item.rdnmAdr||item.lnoAdr];
      if(row.every(v=>typeof v==='string'&&v.length<=400)&&row[1]&&row[3]&&row[4])return row;
    }
  });}catch{return;}
}
