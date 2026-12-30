import {licensed} from '../queryReview';
import {db,decode,key} from './store';
import type {Account} from './types';
import type {AdminRecord} from '../verificationRecord';
import {naverReportSearchAllowed} from '../naverReportPolicy';

const clock=7*86400;
const listKey=(a:Account)=>key('verification:v1:'+a.id+':'+a.version);
export async function saveAdminRecord(a:Account,record:AdminRecord){
 if(a.role!=='admin'||a.status!=='approved')return false;
 const stored=await db().eval(
  "local raw=redis.call('GET',KEYS[1]);if not raw then return 0 end;local acc=cjson.decode(raw);if acc.version~=tonumber(ARGV[1]) or acc.role~='admin' or acc.status~='approved' then return 0 end;redis.call('LPUSH',KEYS[2],ARGV[2]);redis.call('LTRIM',KEYS[2],0,199);redis.call('EXPIRE',KEYS[2],ARGV[3]);return 1",
  [key('account:'+a.id),listKey(a)],[a.version,JSON.stringify(record),clock]);
 return Number(stored)===1;
}
export async function getAdminRecords(a:Account){
 if(a.role!=='admin'||a.status!=='approved')return [];
 const data=await db().lrange(listKey(a),0,199);
 const allowed=naverReportSearchAllowed();
 return data.flatMap((raw:unknown)=>{
   let r:AdminRecord|null=null;
   try{r=decode<AdminRecord>(raw)}catch{return []}
   if(!r||r.version!==1||!(Date.parse(r.at)>Date.now()-clock*1000)||r.stages?.length!==5||r.scores?.length!==8)return [];
   if((r.keywordProvider==='dataforseo'?!licensed():!allowed)&&r.stages[2].state!=='보류')r.stages[2]={state:'보류',result:'현재 검색 권한 확인 필요',detail:''};
   return [r];
 });
}
