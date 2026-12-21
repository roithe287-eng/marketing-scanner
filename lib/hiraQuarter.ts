import {addressRegion,directoryKey,directoryTokens,DIRECTORY_HIRA,type DirectoryResult} from './localDirectoryFields';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import verifiedWebsites from '../data/hira/verified-websites.json';

export const facilityKey=(name:string)=>name.normalize('NFKC').replace(/[\s·()]/gu,'').toLowerCase();
export const facilityAlias=(name:string)=>facilityKey(name).replace(/(?<=.{2})의원$/u,'');
export type Facility={name:string;address:string;phone:string;url:string};
// Directory-only supplement. Never use these links as HIRA data or as matching evidence.
export function supplementalWebsite(record:Facility){
  if(record.url||!record.phone||!record.address)return;
  const entry=verifiedWebsites.find(site=>site.name===record.name&&site.address===record.address&&
    site.phone.replace(/\D/g,'')===record.phone.replace(/\D/g,''));
  if(!entry)return;
  const url=new URL(entry.website);
  if(url.protocol==='https:'&&!url.username&&!url.password)return {url:url.href,checked:entry.checked};
}
type Index={period:string;records:Map<string,Facility[]>;aliases:Map<string,Facility[]>;hosts:Map<string,Facility[]>};
let loaded:Promise<Index>|undefined;

async function loadIndex():Promise<Index>{
  const file=await readFile(join(process.cwd(),'data/hira/hospitals.json.gz'));
  const {period,rows}=JSON.parse(gunzipSync(file).toString('utf8')) as {period:string;rows:[string,string,string,string][]};
  const records=new Map<string,Facility[]>();
  const aliases=new Map<string,Facility[]>(),hosts=new Map<string,Facility[]>();
  for(const [name,address,phone,url] of rows){
    const key=facilityKey(name),entry={name,address,phone,url},matches=records.get(key);
    if(matches)matches.push(entry);else records.set(key,[entry]);
    if(url)try{const host=new URL(/^[a-z][\w+.-]*:/i.test(url)?url:'https://'+url).hostname.toLowerCase().replace(/^www\./,'');const saved=hosts.get(host);if(saved)saved.push(entry);else hosts.set(host,[entry]);}catch{}
    const alias=facilityAlias(name),group=aliases.get(alias);if(group)group.push(entry);else aliases.set(alias,[entry]);
  }
  return {period,records,aliases,hosts};
}
export async function quarterCandidates(name:string,site?:string){
  loaded??=loadIndex().catch(error=>{loaded=undefined;throw error;});
  const index=await loaded;
  const named=index.aliases.get(facilityAlias(name))||[];
  const host=site?new URL(site).hostname.toLowerCase().replace(/^www\./,''):'';
  return {period:index.period,candidates:[...new Set([...named,...index.hosts.get(host)||[]])]};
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
    return {name:record.name,branch:'',category:'의료기관',address:record.address,phone:record.phone,url,website:supplementalWebsite(record)};
  })};
}
