import {withBudget,budgetFetch} from './runtime/budget';
import {addressRegion,directoryKey,RESTAURANT_API,type DirectoryResult} from './localDirectoryFields';
import {koreanRoadAddress,streetAndBuilding} from './koreanRoadAddress';
import type {LocalPlaceEvidence,RestaurantPermit,RestaurantRegistry} from './localPlaceSchema';

const endpoint='https://apis.data.go.kr/1741000/general_restaurants/info';
const prefixes:Record<string,string[]>={'서울':['서울특별시'],'부산':['부산광역시'],'대구':['대구광역시'],'인천':['인천광역시'],'대전':['대전광역시'],'울산':['울산광역시'],'경기':['경기도'],'충북':['충청북도'],'충남':['충청남도'],'경북':['경상북도'],'경남':['경상남도'],'전북':['전북특별자치도','전라북도'],'광주':['광주광역시','전남광주통합특별시'],'전남':['전라남도','전남광주통합특별시']};
const takeText=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';
function day(v:unknown){
  const parts=/^(\d{4})-?(\d{2})-?(\d{2})(?:$|[ T\d])/.exec(String(v??''));
  if(!parts)return '';
  const date=parts.slice(1,4).join('-'),time=Date.parse(date);
  return Number.isFinite(time)&&new Date(time).toISOString().startsWith(date)?date:'';
}
function fields(value:unknown):Record<string,unknown>{
  return typeof value==='object'&&value!==null&&!Array.isArray(value)?value as Record<string,unknown>:{};
}
export function readRestaurantPage(data:unknown):{rows:RestaurantPermit[];incomplete:boolean}{
  const root=fields(data),response=fields(root.response??data),body=fields(response.body??response);
  const header=fields(response.header??response.result);

  if(Object.keys(header).length&&!['00','0','000','0000','INFO-000'].includes(String(header.resultCode??header.code)))
    throw Error('인허가 응답 오류');
  const count=body?.totalCount??body?.matchCount;
  if(count==null||count===''||!Number.isSafeInteger(Number(count))||Number(count)<0)throw Error('인허가 응답 건수 오류');
  let items=fields(body.items).item??body.items??body.data;
  if(Number(count)===0&&(items==null||items===''))items=[];
  if(fields(items).BPLC_NM)items=[items];
  if(!Array.isArray(items)||items.length>100||Number(count)<items.length||Number(count)>0&&!items.length)throw Error('인허가 응답 목록 오류');
  const rows:RestaurantPermit[]=[];
  for(const entry of items){
    const item=fields(entry);
    const name=takeText(item?.BPLC_NM,200),address=takeText(item?.ROAD_NM_ADDR,400),status=takeText(item?.SALS_STTS_NM,80);
    if(name&&address&&status)rows.push({name,address,status,licensedOn:day(item.LCPMT_YMD),updatedOn:day(item.DAT_UPDT_PNT)});
  }
  return {rows,incomplete:Number(count)>items.length||rows.length!==items.length};
}
async function lookup(address:string,name?:string){
  const raw=process.env.MOIS_RESTAURANT_SERVICE_KEY?.trim()||process.env.HIRA_SERVICE_KEY?.trim()||process.env.SEMAS_SERVICE_KEY?.trim();
  if(!raw)throw Error('인허가 인증키 미설정');
  const url=new URL(endpoint);
  url.search=new URLSearchParams({serviceKey:/%[\da-f]{2}/i.test(raw)?decodeURIComponent(raw):raw,
    pageNo:'1',numOfRows:'100',returnType:'json','cond[ROAD_NM_ADDR::LIKE]':address,
    ...(name?{'cond[BPLC_NM::LIKE]':name}:{})}).toString();
  const res=await budgetFetch(url,{cache:'no-store',redirect:'error'});
  if(!res.ok)throw Error('인허가 조회 실패');
  return readRestaurantPage(await res.json());
}
export function matchRestaurant(e:LocalPlaceEvidence,page:ReturnType<typeof readRestaurantPage>):RestaurantRegistry{
  const road=koreanRoadAddress(e.address),region=addressRegion(road);
  if(!region||!road||page.incomplete)return {status:'unconfirmed'};
  const locality=(v:string)=>v.split(' ').slice(1,-2).join(' ');
  const own=e.name.split(/\s*[|｜]\s*|\s+-\s+/u)[0];
  // Some Korean sites use a lowercase L as the separator before their English name.
  const korean=own.match(/^([가-힣0-9 ()·]+?)\s+[lI]\s+[a-zA-Z][a-zA-Z .&'-]+$/u)?.[1];
  const names=[own,...(korean?[korean]:[]),...(e.legalNames||[])].flatMap(n=>[directoryKey(n),directoryKey(n+' '+e.branch)]).filter(n=>n.length>=2);
  const hits=page.rows.filter(row=>{
    const registered=koreanRoadAddress(row.address);
    return addressRegion(registered)===region&&locality(registered)===locality(road)&&streetAndBuilding(registered)===streetAndBuilding(road)&&names.includes(directoryKey(row.name));
  });
  return hits.length===1?{status:'matched',record:hits[0]}:{status:'unconfirmed'};
}
export async function collectRestaurantRegistry(e:LocalPlaceEvidence|undefined,limited=false):Promise<RestaurantRegistry|undefined>{
  if(limited||e?.sector!=='restaurant')return;
  const road=streetAndBuilding(koreanRoadAddress(e.address));
  if(!road)return {status:'unconfirmed'};
  try{return matchRestaurant(e,await withBudget(6500,()=>lookup(road)));}catch{return {status:'unavailable'};}
}
export async function searchRestaurantDirectory(region:string,name:string):Promise<DirectoryResult>{
  const pages=await withBudget(7000,()=>Promise.all((prefixes[region]||[region]).map(prefix=>lookup(prefix,name))));
  const rows=pages.flatMap(p=>p.rows).filter(row=>addressRegion(row.address)===region);
  return {rows:rows.slice(0,12).map(row=>({name:row.name,branch:'',address:row.address,category:'일반음식점 · 인허가 '+row.status,licensedOn:row.licensedOn,updatedOn:row.updatedOn})),
    more:rows.length>12||pages.some(p=>p.incomplete),period:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()),source:RESTAURANT_API};
}
