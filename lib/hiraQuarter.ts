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
