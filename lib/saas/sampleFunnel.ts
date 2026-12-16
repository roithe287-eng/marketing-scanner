import {db,key} from './store';
import {actionProgressLua,actionsKey} from './sampleActions';
import {isClickCode} from './sampleClicks';
import {digest} from '../security/request';
import {activityDay,activityExpiry,ACTIVITY_DAYS} from './activity';
import {clickSectors} from '../sampleClickStats';
import {funnelSteps,windowSeconds,type FunnelCounts,type FunnelSnapshot} from '../sampleFunnel';
import type {SampleId} from '../sampleProfiles';

export const validToken=(v:string)=>/^[a-f0-9]{32}$/.test(v);
export const validSite=(v:string):v is SampleId=>clickSectors.some(s=>s.id===v);
const funnelKey=(s:string)=>key('sample-funnel:v1:'+s);

type Step={kind:'visit'}|{kind:'view';code?:string}|{kind:'click';ticket:string;code?:string}|{kind:'pricing'|'lead';ticket:string};

// Deliveries can race a navigation. Count only a contiguous path. A click is
// direct evidence of viewing the action. Pricing and lead must match its ticket.
// Store a short-lived hash of progress only. All steps use the same KST cohort.
const progressLua=`
local state=KEYS[1]
local site,kind,ticket=ARGV[1],ARGV[2],ARGV[3]
local day=redis.call('HGET',state,'day')
if not day then
  if kind=='lead' then return 0 end
  day=ARGV[4]
  redis.call('HSET',state,'day',day)
  redis.call('EXPIRE',state,ARGV[6])
end
local daily=day==ARGV[4] and KEYS[2] or KEYS[3]
local expires=day==ARGV[4] and ARGV[5] or ARGV[7]
local action=ARGV[8]
local step=kind=='visit' and 1 or 2
if kind=='visit' then redis.call('HSET',state,site..':visit',1) end
if ticket~='' then
  local path=site..':'..ticket
  -- A pricing/lead request can only refer to the action on this click.
  if kind=='click' and action~='' then
    redis.call('HSETNX',state,'origin:'..path,action)
  end
  action=redis.call('HGET',state,'origin:'..path) or ''
  local flags=tonumber(redis.call('HGET',state,path) or 0)
  if kind=='lead' then
    if flags~=3 then return 0 end
    step=5
  else
    flags=bit.bor(flags,kind=='click' and 1 or 2)
    redis.call('HSET',state,path,flags)
    step=flags==3 and 4 or (kind=='click' and 3 or 0)
  end
end
${actionProgressLua}
local best=math.max(step,tonumber(redis.call('HGET',state,site..':best') or 0))
redis.call('HSET',state,site..':best',best)
if redis.call('HEXISTS',state,site..':visit')==0 then return 0 end
for _,scope in ipairs({site,'all'}) do
  local prior=tonumber(redis.call('HGET',state,scope) or 0)
  if best>prior then
    for i=prior+1,best do
      local field=scope..':'..i
      redis.call('HINCRBY',daily,field,1)
      redis.call('HINCRBY',KEYS[4],field,1)
    end
    redis.call('HSET',state,scope,best)
    redis.call('HSETNX',KEYS[4],'firstDay',day)
    redis.call('EXPIREAT',daily,expires)
  end
end
return best`;

export async function recordFunnel(journey:string,site:string,step:Step,now=Date.now()){
  const ticket='ticket' in step?step.ticket:'';
  if(!validToken(journey)||!validSite(site)||('ticket' in step&&!validToken(ticket)))return;
  const code='code' in step?step.code:undefined;
  if(code!==undefined&&(!isClickCode(code)||!code.startsWith(site+':')))return;
  const action=code?code.slice(site.length+1):'';
  const day=activityDay(now),yesterday=now-86400000;
  await db().eval(progressLua,
    [funnelKey('session:'+digest(journey)),funnelKey(day),funnelKey(activityDay(yesterday)),funnelKey('total'),
      actionsKey(day),actionsKey(activityDay(yesterday)),actionsKey('total')],
    [site,step.kind,ticket?digest(ticket):'',day,activityExpiry(now),windowSeconds,activityExpiry(yesterday),action]);
}

// Only the successful lead handler can record a completion. Never put the
// attribution header in the inquiry record or in the notification.
export async function captureFunnelLead(headers:Headers){
  const value=headers.get('x-sample-path');
  if(!value||value.length>85)return;
  const parts=value.split('.');
  if(parts.length!==3)return;
  try{await recordFunnel(parts[0],parts[1],{kind:'lead',ticket:parts[2]});}
  catch{/* An analytics failure must never cause a resubmission. */}
}

function readCounts(raw:unknown[]){
  const counts:FunnelCounts={};
  const fields=new Map<string,number>();
  for(let i=0;i<raw.length;i+=2)fields.set(String(raw[i]),Number(raw[i+1]));
  for(const scope of ['all' as const,...clickSectors.map(s=>s.id)]){
    const series=funnelSteps.map((_,i)=>fields.get(scope+':'+(i+1))??0);
    if(series[0])counts[scope]=series;
  }
  return counts;
}

export async function funnelSnapshot(now=Date.now()):Promise<FunnelSnapshot>{
  const dates=Array.from({length:ACTIVITY_DAYS},(_,i)=>activityDay(now-(ACTIVITY_DAYS-1-i)*86400000));
  const [first,totals,...daily]=await db().eval<[],[string,unknown[],...unknown[][]]>(`
    local result={redis.call('HGET',KEYS[1],'firstDay') or ''}
    for i=1,#KEYS do result[#result+1]=redis.call('HGETALL',KEYS[i]) end
    return result`,['total',...dates].map(funnelKey),[]);
  return {firstDay:first||null,totals:readCounts(totals),days:dates.map((day,i)=>({day,counts:readCounts(daily[i])}))};
}
