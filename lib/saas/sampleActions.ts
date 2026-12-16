import {db,key} from './store';
import {activityDay,ACTIVITY_DAYS} from './activity';
import {clickCatalog} from '../sampleClickStats';
import type {ActionCounts,ActionSnapshot} from '../sampleActions';

export const actionsKey=(s:string)=>key('sample-actions:v1:'+s);

// Invoked by the funnel script within the same transaction. Each action can
// advance only once per stage in each scope. Keep the session ID out of totals.
export const actionProgressLua=`
local actionDay=day==ARGV[4] and KEYS[5] or KEYS[6]
local function advanceAction(action,level)
  for _,scope in ipairs({site,'all'}) do
    local code=scope..':'..action
    local field='action:'..code
    local prior=tonumber(redis.call('HGET',state,field) or 1)
    if level>prior then
      for stage=prior+1,level do
        local metric=code..':'..stage
        redis.call('HINCRBY',actionDay,metric,1)
        redis.call('HINCRBY',KEYS[7],metric,1)
      end
      redis.call('HSET',state,field,level)
      redis.call('HSETNX',KEYS[7],'firstDay',day)
      redis.call('EXPIREAT',actionDay,expires)
    end
  end
end

-- Before a delayed visit arrives, hold only the best stage of each known
-- action in the expiring session. A missing visit cannot create a conversion.
local pendingField='waiting:'..site
local visited=redis.call('HEXISTS',state,site..':visit')==1
if action~='' and step>=2 then
  local level=step
  if level==5 and redis.call('HSETNX',state,'firstActionLead',1)==0 then level=4 end
  if visited then
    advanceAction(action,level)
  else
    local waiting=cjson.decode(redis.call('HGET',state,pendingField) or '{}')
    waiting[action]=math.max(waiting[action] or 0,level)
    redis.call('HSET',state,pendingField,cjson.encode(waiting))
  end
end
if kind=='visit' then
  local waiting=redis.call('HGET',state,pendingField)
  if waiting then
    for id,level in pairs(cjson.decode(waiting)) do advanceAction(id,level) end
    redis.call('HDEL',state,pendingField)
  end
end`;

const allowed=new Set(clickCatalog.flatMap(e=>[e.code,'all:'+e.id+':'+e.state]));
function readActions(raw:unknown[]){
  const counts:ActionCounts={};
  for(let i=0;i<raw.length;i+=2){
    const field=String(raw[i]),code=field.slice(0,-2);
    const step=Number(field.slice(-1))-2,value=Number(raw[i+1]);
    if(!allowed.has(code)||!Number.isInteger(step)||step<0||step>3||!Number.isSafeInteger(value)||value<=0)continue;
    (counts[code]??=[0,0,0,0])[step]=value;
  }
  return counts;
}

export async function sampleActionSnapshot(now=Date.now()):Promise<ActionSnapshot>{
  const dates=Array.from({length:ACTIVITY_DAYS},(_,i)=>activityDay(now-(ACTIVITY_DAYS-1-i)*86400000));
  const [first,totals,...daily]=await db().eval<[],[string,unknown[],...unknown[][]]>(`
    local result={redis.call('HGET',KEYS[1],'firstDay') or ''}
    for i=1,#KEYS do result[#result+1]=redis.call('HGETALL',KEYS[i]) end
    return result`,['total',...dates].map(actionsKey),[]);
  return {updatedAt:now,firstDay:first||null,totals:readActions(totals),
    days:dates.map((day,i)=>({day,counts:readActions(daily[i])}))};
}
