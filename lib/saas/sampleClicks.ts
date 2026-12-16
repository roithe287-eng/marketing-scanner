import {db,key} from './store';
import {digest} from '../security/request';
import {activityDay,activityExpiry,ACTIVITY_DAYS} from './activity';
import {clickCatalog,type ClickCounts,type ClickSnapshot} from '../sampleClickStats';

const knownCodes=new Set(clickCatalog.map(e=>e.code));
export const isClickCode=(code:string)=>knownCodes.has(code);
const counterKey=(suffix:string)=>key('sample-plan-clicks:v1:'+suffix);

// A receipt identifies one delivery only, never a visitor. No event log.
export async function recordSampleClick(code:string,eventId:string,now=Date.now()){
  if(!isClickCode(code))throw new Error('Unknown sample action');
  const day=activityDay(now);
  return db().eval<unknown[],number>(`
    if not redis.call('SET',KEYS[1],'1','NX','EX',300) then return 0 end
    redis.call('HINCRBY',KEYS[2],ARGV[1],1)
    redis.call('EXPIREAT',KEYS[2],ARGV[2])
    redis.call('HINCRBY',KEYS[3],ARGV[1],1)
    redis.call('HSETNX',KEYS[3],'firstDay',ARGV[3])
    return 1`,
    [counterKey('receipt:'+digest(eventId)),counterKey(day),counterKey('total')],
    [code,activityExpiry(now),day]);
}

function parseCounts(pairs:unknown[]){
  const counts:ClickCounts={};
  for(let i=0;i<pairs.length;i+=2){
    const code=String(pairs[i]),n=Number(pairs[i+1]);
    if(isClickCode(code)&&Number.isSafeInteger(n)&&n>0)counts[code]=n;
  }
  return counts;
}

export async function sampleClickSnapshot(now=Date.now()):Promise<ClickSnapshot>{
  const dates=Array.from({length:ACTIVITY_DAYS},(_,i)=>activityDay(now-(ACTIVITY_DAYS-1-i)*86_400_000));
  const [first,lifetime,...rawDays]=await db().eval<[],[string,unknown[],...unknown[][]]>(`
    local result={redis.call('HGET',KEYS[1],'firstDay') or ''}
    for i=1,#KEYS do result[#result+1]=redis.call('HGETALL',KEYS[i]) end
    return result`,['total',...dates].map(counterKey),[]);
  return {updatedAt:now,firstDay:first||null,totals:parseCounts(lifetime),
    days:dates.map((day,i)=>({day,counts:parseCounts(rawDays[i])}))};
}
