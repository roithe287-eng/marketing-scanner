import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzip} from 'node:zlib';
import {promisify} from 'node:util';
import {directoryKey,storeSearchTerms,SEMAS_FILE,type DirectoryResult} from './localDirectoryFields';
const unzip=promisify(gunzip);
type District={region:string;district:string;file:string;count:number};
type Manifest={period:string;total:number;districts:District[]};
export type StoreRow=[id:string,name:string,branch:string,category:string,address:string];
const root=join(process.cwd(),'data','semas');
let manifest:Promise<Manifest>|undefined;
export function storeManifest(){
  return manifest??=readFile(join(root,'manifest.json'),'utf8').then(s=>JSON.parse(s) as Manifest).catch(e=>{manifest=undefined;throw e;});
}
const cached=new Map<string,Promise<StoreRow[]>>();
async function readDistrict(file:string){
  let rows=cached.get(file);
  if(!rows){
    rows=readFile(join(root,file)).then(b=>unzip(b)).then(b=>JSON.parse(b.toString()) as StoreRow[]).catch(e=>{cached.delete(file);throw e;});
    cached.set(file,rows);
    if(cached.size>5)cached.delete(cached.keys().next().value!);
  }
  return rows;
}
export async function storeDistrictRows(region:string,address:string){
  const m=await storeManifest();
  const districts=m.districts.filter(d=>d.region===region&&(region==='세종'||d.district.split(/\s+/).every(t=>address.split(/\s+/).includes(t))));
  const rows:StoreRow[]=[];
  for(const d of districts)for(const row of await readDistrict(d.file))rows.push(row);
  return {rows,period:m.period};
}
export async function searchStores(region:string,query:string,district:string):Promise<DirectoryResult>{
  const m=await storeManifest(), tokens=storeSearchTerms(query), target=directoryKey(query);
  const hits:{row:StoreRow;rank:number;district:string}[]=[],seen=new Set<string>();let matches=0;
  for(const d of m.districts.filter(d=>d.region===region&&(!district||d.district===district))){
    for(const row of await readDistrict(d.file)){
      const [,name,branch,category,address]=row;
      const haystack=directoryKey(name+' '+branch+' '+category+' '+address);
      if(!tokens.every(group=>group.some(t=>haystack.includes(t)||(t.endsWith('본점')&&t.length>3&&directoryKey(branch)==='본점'&&address.includes(t.slice(0,-2))))))continue;
      const identity=JSON.stringify(row.slice(1));if(seen.has(identity))continue;seen.add(identity);
      matches++;
      const brand=directoryKey(name), full=directoryKey(name+branch);
      const rank=full===target||brand===target?0:brand.startsWith(target)?1:2;
      if(hits.length===12&&rank>=hits[hits.length-1].rank)continue;
      hits.push({row,rank,district:d.district});hits.sort((a,b)=>a.rank-b.rank);if(hits.length>12)hits.pop();
    }
  }
  return {period:m.period,source:SEMAS_FILE,more:matches>hits.length,rows:hits.map(({district,row:[storeId,name,branch,category,address]})=>({name,branch,category,address,storeId,district}))};
}
