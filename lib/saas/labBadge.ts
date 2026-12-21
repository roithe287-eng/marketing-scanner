import { key, db, token, tokenValid, decode } from './store';
import { activityDay } from './activity';
import { digest, AccessError } from '../security/request';
import type { Account } from './types';
import { readHistory } from './labHistory';
import { countLab } from './lab';
import type { Reading } from '../lab';

type Badge = { id: string; host: string; at: number; expires: number };
const day = 86400000;
const shelf = (account: string, at: number) =>
  key('lab:v1:badges:' + digest(account) + ':' + activityDay(at));
const index = (id: string) => key('lab:v1:lookup:' + digest(id));
export async function issued(account: Account) {
  const p = db().pipeline(),
    now = Date.now();
  for (let i = 0; i < 7; i++) p.hvals(shelf(account.id, now - i * day));
  return (await p.exec<unknown[][]>())
    .flat()
    .map((row) => decode<Badge>(row))
    .filter((b): b is Badge => !!b && b.expires > now)
    .sort((a, b) => b.at - a.at);
}
export async function badgeById(id: string) {
  if (!tokenValid(id)) return null;
  const loc = await db().get<string>(index(id));
  if (!loc || !loc.startsWith(key('lab:v1:badges:'))) return null;
  const b = decode<Badge>(await db().hget(loc, id));
  if (!b || b.expires <= Date.now() || b.id !== id || !/^([A-Za-z0-9.-]+)$/.test(b.host)) return null;
  return b;
}
function hostOf(row: Reading) {
  return row.label.split('/')[0].split(' · ')[0];
}
export async function issueBadge(account: Account, group: string, at: number) {
  const now = Date.now();
  const row = (await readHistory({ kind: 'account', account })).find((r) => r.at === at && r.group === group);
  const expires = Date.parse(activityDay(at) + 'T00:00:00+09:00') + day * 7;
  if (!row || expires <= now) throw new AccessError(410, '최근 7일 내 본인 진단을 선택하세요.');
  const host = hostOf(row);
  if (!/^[a-z0-9.-]+$/i.test(host) || !host.includes('.'))
    throw new AccessError(400, '도메인을 확인할 수 없습니다.');
  const loc = shelf(account.id, at),
    id = token(),
    record = { id, host, at, expires };
  const done = await db().eval<unknown[], number>(
    `
 local a=redis.call('GET',KEYS[1]);if not a or cjson.decode(a).version~=tonumber(ARGV[1]) then return -1 end
 local items=redis.call('HVALS',KEYS[2]);for _,r in ipairs(items) do local b=cjson.decode(r); if b.host==ARGV[5] and b.at==tonumber(ARGV[6]) then return 0 end end
 if #items>=20 then return -2 end
 redis.call('HSET',KEYS[2],ARGV[2],ARGV[3]);redis.call('PEXPIREAT',KEYS[2],ARGV[4])
 redis.call('SET',KEYS[3],KEYS[2],'PXAT',ARGV[4]);return 1`,
    [key('account:' + account.id), loc, index(id)],
    [account.version, id, JSON.stringify(record), expires, host, at]
  );
  if (done < 0)
    throw new AccessError(
      409,
      done === -2 ? '같은 날 진단한 배지는 20개까지 공개할 수 있습니다.' : '다시 로그인하세요.'
    );
  if (done && account.internalReview !== true) await countLab('growth:issue');
  return issued(account);
}
export async function revokeBadge(account: Account, id: string) {
  const item = (await issued(account)).find((x) => x.id === id);
  if (!item) throw new AccessError(404, '공개한 배지를 찾을 수 없습니다.');
  const m = db().multi();
  m.hdel(shelf(account.id, item.at), id);
  m.del(index(id));
  await m.exec();
  if (account.internalReview !== true) await countLab('growth:revoke');
  return issued(account);
}
