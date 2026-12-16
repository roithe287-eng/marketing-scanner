import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {DIRECTORY_REGIONS,addressRegion} from './localDirectoryFields';
import {readHospitalRegistry} from './hiraHospital';
import {sameStore} from './storeRegistry';
import {matchRestaurant,readRestaurantPage} from './restaurantRegistry';
import type {LocalPlaceEvidence} from './localPlaceSchema';
import {profiles} from './sampleProfiles';

// Called only from the static sample page. Never send the directory, store IDs,
// API credentials, or actual establishments to the sample client.
export type RegionStats={period:string;total:number;counts:number[]};
export type PublicKind='hira'|'store'|'permit';
export type MatchMode='same'|'moved'|'twins';
export type PublicExample={
  name:string;location:string;road:string;candidate:string;count:number;
  status:'matched'|'unconfirmed';facts:[string,string][];
};
export type PublicSample={
  hira:RegionStats|null;store:RegionStats|null;
  cases:Record<PublicKind,Record<MatchMode,PublicExample>>;
};

function split(period:string,total:number,groups:Map<string,number>):RegionStats|null{
  if(!/^20\d\d\.(?:0?[369]|12)$/.test(period)||!Number.isSafeInteger(total)||total<=0)return null;
  const counts=DIRECTORY_REGIONS.map(region=>groups.get(region)??0);
  if(counts.some(n=>!Number.isSafeInteger(n)||n<=0)||counts.reduce((a,b)=>a+b,0)!==total)return null;
  return {period,total,counts};
}
export function hospitalStats(value:{period:string;rows:[string,string,string,string][]}):RegionStats|null{
  const groups=new Map<string,number>();
  for(const [,address] of value.rows){
    const region=addressRegion(address);
    groups.set(region,(groups.get(region)??0)+1);
  }
  return split(value.period,value.rows.length,groups);
}
export function storeStats(value:{period:string;total:number;districts:{region:string;count:number}[]}):RegionStats|null{
  const groups=new Map<string,number>();
  for(const {region,count} of value.districts){
    if(!Number.isSafeInteger(count)||count<0)return null;
    groups.set(region,(groups.get(region)??0)+count);
  }
  return split(value.period,value.total,groups);
}

function loadStats(kind:'hira'|'store'){
  try{
    return kind==='hira'
      ?hospitalStats(JSON.parse(gunzipSync(readFileSync(join(process.cwd(),'data/hira/hospitals.json.gz'))).toString('utf8')))
      :storeStats(JSON.parse(readFileSync(join(process.cwd(),'data/semas/manifest.json'),'utf8')));
  }catch{return null;}
}

// Only these fictitious fixtures use response-shaped records. Use the same
// parsers and identification rules as a full scan, without making a request.
export function registryExample(kind:PublicKind,mode:MatchMode):PublicExample{
  const name={hira:profiles.clinic.name,store:profiles.education.name,permit:'예시식당 바다점'}[kind];
  const location='부산광역시 해운대구';
  const road={hira:'예시로 24',store:'실습예시길 15',permit:'바다예시로 8'}[kind];
  const candidate=mode==='moved'?road.replace(/\d+$/,n=>String(Number(n)+10)):road;
  const branches=mode==='twins'?['2층','3층']:[''];
  const addresses=branches.map(unit=>[location,candidate,unit].filter(Boolean).join(' '));
  const evidence:LocalPlaceEvidence={
    sector:{hira:'medical',store:'education',permit:'restaurant'}[kind],
    name,identity:name,address:location+' '+road,branch:'',franchise:false,
    links:[],signals:[],terms:[],media:{images:0,described:0,videos:0},
  };
  const base={name,location,road,candidate,count:addresses.length};
  const withheld:PublicExample={...base,status:'unconfirmed',facts:[]};
  if(kind==='hira'){
    const rows=addresses.map(a=>'<item><yadmNm>'+name+'</yadmNm><addr>'+a+'</addr><telno>051-000-0000</telno><hospUrl>https://handeul.example</hospUrl></item>');
    const registry=readHospitalRegistry('<response><header><resultCode>00</resultCode></header><body><totalCount>'+rows.length+'</totalCount><items>'+rows.join('')+'</items></body></response>',evidence,'https://'+profiles.clinic.host);
    if(registry.status!=='matched')return withheld;
    const r=registry.record;
    return {...base,status:'matched',facts:[['기관명',r.name],['소재지',r.address],['대표전화',r.phone],['등록 홈페이지',new URL(r.url).hostname]]};
  }
  if(kind==='store'){
    const hits=addresses.filter(a=>sameStore(['',name,'','교육 서비스',a],evidence));
    return hits.length===1?{...base,status:'matched',facts:[['상호',name],['업종','교육 서비스'],['사업장 소재지',hits[0]]]}:withheld;
  }
  const rows=addresses.map(ROAD_NM_ADDR=>({BPLC_NM:name,ROAD_NM_ADDR,SALS_STTS_NM:'영업',LCPMT_YMD:'20240514',DAT_UPDT_PNT:'20260930'}));
  const permit=matchRestaurant(evidence,readRestaurantPage({totalCount:rows.length,items:rows}));
  if(permit.status!=='matched')return withheld;
  const r=permit.record;
  return {...base,status:'matched',facts:[['등록 상태',r.status],['인허가일',r.licensedOn],['자료 갱신일',r.updatedOn]]};
}

function scenarios(kind:PublicKind){
  return {same:registryExample(kind,'same'),moved:registryExample(kind,'moved'),twins:registryExample(kind,'twins')};
}
let cached:PublicSample|undefined;
export function samplePublicData():PublicSample{
  return cached??={hira:loadStats('hira'),store:loadStats('store'),
    cases:{hira:scenarios('hira'),store:scenarios('store'),permit:scenarios('permit')}};
}
