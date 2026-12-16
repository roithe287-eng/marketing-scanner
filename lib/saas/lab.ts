import { clientIp, digest, AccessError } from '../security/request';
import { defaults, isTool, labIds, type LabSettings, type Tool, type LabStats } from '../lab';
import { db, key, decode, rateLimit } from './store';
import { activityDay, activityExpiry } from './activity';
import type { Principal } from './types';

const root = (s: string) => key('lab:v1:' + s);
const daily = (t: number) => root('day:' + activityDay(t));
export async function settings() {
  return { ...defaults, ...decode<LabSettings>(await db().get(root('settings'))) };
}
export async function updateSettings(value: LabSettings, before: LabSettings) {
  const ok = await db().eval(
    "local old=redis.call('GET',KEYS[1]) or ARGV[3]; if old~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",
    [root('settings')],
    [JSON.stringify(before), JSON.stringify(value), JSON.stringify(defaults)]
  );
  if (!ok) throw new AccessError(409, '다른 창에서 설정을 변경했습니다. 새로고침 후 확인하세요.');
}
export async function allowLab(id: Tool, headers: Headers, principal?: Principal) {
  const cap = (await settings())[id];
  if (!cap) throw new AccessError(403, '현재 이 도구는 점검 중입니다. 잠시 후 이용해 주세요.');
  const identity = principal?.kind === 'account' ? principal.account.id : clientIp(headers) || 'unknown';
  const now = Date.now(),
    day = activityDay(now);
  const seconds = Math.ceil((Date.parse(day + 'T00:00:00+09:00') + 86400000 - now) / 1000);
  await rateLimit('lab:' + day + ':' + id + ':' + digest(identity), cap, seconds);
}
export async function countLab(...fields: string[]) {
  try {
    const now = Date.now();
    await db().eval(
      "for i=2,#ARGV do redis.call('HINCRBY',KEYS[1],ARGV[i],1) end;redis.call('EXPIREAT',KEYS[1],ARGV[1]);return 1",
      [daily(now)],
      [activityExpiry(now), ...fields]
    );
  } catch {
    /* Statistics do not invalidate completed work. */
  }
}
export async function labSnapshot(): Promise<LabStats> {
  const start = Date.now();
  const times = Array.from({ length: 30 }, (_, i) => start - i * 86400000);
  const pipe = db().pipeline();
  times.forEach((t) => pipe.hgetall(daily(t)));
  const [state, rows] = await Promise.all([settings(), pipe.exec<Record<string, number>[]>()]);
  return { settings: state, days: times.map((t, i) => ({ day: activityDay(t), counts: rows[i] || {} })) };
}
// A successful inquiry and its later approval can be on different days.
export async function labLead(id: string, headers: Headers) {
  const tool = headers.get('x-scanner-tool');
  if (!isTool(tool)) return;
  try {
    await db().set(root('lead:' + digest(id)), tool, { ex: 30 * 86400 });
    await countLab(tool + ':lead');
  } catch {}
}
export async function labApproval(id: string, paid: boolean) {
  try {
    const tool = await db().getdel<string>(root('lead:' + digest(id)));
    if (isTool(tool)) await countLab(tool + ':approved', ...(paid ? [tool + ':paid'] : []));
  } catch {}
}
export async function labAttribution(id: Tool, fromShare: boolean) {
  if (labIds.includes(id)) await countLab(id + ':view', ...(fromShare ? [id + ':referred'] : []));
}
export async function recordReturn(principal: Principal) {
  if (principal.kind !== 'account' || principal.account.role !== 'customer') return;
  const t = Date.now(),
    member = digest(principal.account.id);
  const k = root('last:' + member);
  const last = await db().eval<unknown[], number>(
    "local old=redis.call('GET',KEYS[1]);redis.call('SET',KEYS[1],ARGV[1],'EX',2592000);return tonumber(old) or 0",
    [k],
    [t]
  );
  await countLab(
    'diagnosis',
    ...(last > 0 && t >= last ? ['repeat30', ...(t - last <= 7 * 86400000 ? ['repeat7'] : [])] : [])
  );
}
