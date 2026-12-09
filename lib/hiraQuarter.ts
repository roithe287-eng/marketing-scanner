import {addressRegion,directoryKey,directoryTokens,DIRECTORY_HIRA,type DirectoryResult} from './localDirectoryFields';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

export const facilityKey=(name:string)=>name.normalize('NFKC').replace(/[\s·()]/gu,'').toLowerCase();
export type Facility={name:string;address:string;phone:string;url:string};
type Index={period:string;records:Map<string,Facility[]>};
let loaded:Promise<Index>|undefined;

async function loadIndex():Promise<Index>{
  const file=await readFile(join(process.cwd(),'data/hira/hospitals.json.gz'));
  const {period,rows}=JSON.parse(gunzipSync(file).toString('utf8')) as {period:string;rows:[string,string,string,string][]};
  const records=new Map<string,Facility[]>();
  for(const [name,address,phone,url] of rows){
    const key=facilityKey(name),entry={name,address,phone,url},matches=records.get(key);
    if(matches)matches.push(entry);else records.set(key,[entry]);
  }
  return {period,records};
}
export async function quarterCandidates(name:string){
  loaded??=loadIndex().catch(error=>{loaded=undefined;throw error;});
  const index=await loaded;
  return {period:index.period,candidates:index.records.get(facilityKey(name))||[]};
}

export async function searchHospitalDirectory(region:string,query:string,district:string):Promise<DirectoryResult>{
  loaded??=loadIndex().catch(error=>{loaded=undefined;throw error;});
  const index=await loaded,tokens=directoryTokens(query),target=directoryKey(query);
  const hits:{record:Facility;rank:number}[]=[];
  for(const records of index.records.values())for(const record of records){
    if(addressRegion(record.address)!==region||district&&!record.address.split(/\s+/).join(' ').includes(district))continue;
    const normalized=directoryKey(record.name),value=directoryKey(record.name+' '+record.address);
    if(tokens.every(t=>value.includes(t)))hits.push({record,rank:normalized===target?0:normalized.startsWith(target)?1:2});
  }
  hits.sort((a,b)=>a.rank-b.rank||a.record.name.localeCompare(b.record.name,'ko'));
  return {period:index.period,source:DIRECTORY_HIRA,more:hits.length>12,rows:hits.slice(0,12).map(({record})=>{
    let url='';try{const u=new URL(record.url);if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password)url=u.href;}catch{}
    return {name:record.name,branch:'',category:'의료기관',address:record.address,phone:record.phone,url};
  })};
}
