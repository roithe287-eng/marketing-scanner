import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { getRedisClient } from "../redisClient";
import { AccessError, digest, clientIp } from "../security/request";
import { NETWORK_ACTIVITY_ID } from './activityTypes';
import { activityDay, captureActivity, targetHost, activityStorageKeys } from './activity';
import { generateReportId, reportKey } from '../reportRetentionStore';
import { REPORT_RETENTION_SECONDS } from '../reportRetention';
import type { MarketingReport } from '../reportSchema';
import { getScannerPlan } from '../pricing';
import {
  Account,
  Grant,
  Inquiry,
  InquiryNotification,
  Principal,
  UsageAction,
  MULTIPLIER,
  isActive,
  accountPlan,
  planFeatures,
} from "./types";
export const SESSION_SECONDS = 7 * 24 * 3600;
export const INVITE_SECONDS = 48 * 3600;
export const INQUIRY_SECONDS = 90 * 24 * 3600;
export function prefix() {
  return `ms:saas:v1:${process.env.VERCEL_ENV === "preview" ? "preview" : "production"}:`;
}
export const key = (suffix: string) => prefix() + suffix;
export const inviteExpiry = (account: Pick<Account,'expiresAt'>) => Math.min(account.expiresAt,Date.now()+INVITE_SECONDS*1000);
function activationFor(account: Account) {
  const invite = token();
  return {
    invite,
    activationExpiresAt: inviteExpiry(account),
    inviteKey: key('invite:' + digest(invite)),
    inviteRecord: JSON.stringify({userId: account.id, version: account.version}),
  };
}
export function db() {
  const r = getRedisClient();
  if (!r)
    throw new AccessError(
      503,
      "접근 권한을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    );
  return r;
}
export const token = () => randomBytes(32).toString("base64url");
export const tokenValid = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{43}$/.test(value);
export const emailKey = (email: string) =>
  key("email:" + digest(email.trim().toLowerCase()));
export function decode<T>(raw: unknown): T | null {
  return !raw ? null : ((typeof raw === "string" ? JSON.parse(raw) : raw) as T);
}
export async function getAccount(id: string) {
  if (!/^[\w-]{36}$/.test(id)) return null;
  return decode<Account>(await db().get(key("account:" + id)));
}
export async function isOwnerAccount(account: Account) {
  return account.role === "admin" && account.status === "approved" &&
    (await db().get<string>(key("admin-initialized"))) === account.id;
}
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (err, result) => (err ? reject(err) : resolve(result)),
    ),
  );
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${(await derive(password, salt)).toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  const parts = stored?.split("$");
  const valid =
    parts?.length === 3 &&
    parts[0] === "scrypt" &&
    /^[a-f0-9]{32}$/.test(parts[1]) &&
    /^[a-f0-9]{128}$/.test(parts[2]);
  // Same work for a nonexistent or inactive account to limit enumeration by timing.
  const result = await derive(
    password,
    valid ? parts![1] : "00000000000000000000000000000000",
  );
  return !!valid && timingSafeEqual(result, Buffer.from(parts![2], "hex"));
}
export async function rateLimit(
  bucket: string,
  limit: number,
  seconds: number,
) {
  const result = await db().eval<unknown[], number | [number, number]>(
    `
      local n = redis.call('INCR', KEYS[1])
      if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
      if n <= tonumber(ARGV[2]) then return n end
      return {n, math.max(1, math.ceil(redis.call('PTTL', KEYS[1]) / 1000))}
    `,
    [key("rate:" + bucket)],
    [seconds, limit],
  );
  const [count, retryAfterSeconds] = Array.isArray(result) ? result : [result, undefined];
  if (count > limit)
    throw new AccessError(429, "요청이 많습니다. 잠시 후 다시 시도해 주세요.", retryAfterSeconds);
}
export async function limitRequest(
  headers: Headers,
  bucket: string,
  limit: number,
  seconds: number,
) {
  await rateLimit(
    `${bucket}:${digest(clientIp(headers) || "unknown")}`,
    limit,
    seconds,
  );
}
export async function createSession(account: Account) {
  const value = token();
  await db().set(
    key("session:" + digest(value)),
    { userId: account.id, version: account.version },
    { ex: SESSION_SECONDS },
  );
  return value;
}
export async function sessionAccount(value: string | undefined) {
  if (!tokenValid(value)) return null;
  const session = decode<{ userId: string; version: number }>(
    await db().get(key("session:" + digest(value))),
  );
  if (!session) return null;
  const account = await getAccount(session.userId);
  return account &&
    account.version === session.version &&
    isActive(account) &&
    account.passwordHash
    ? account
    : null;
}
export async function deleteSession(value: string | undefined) {
  if (tokenValid(value)) await db().del(key("session:" + digest(value)));
}
export function monthBucket(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 7);
}
function singleUsageKeys(id: string) {
  const recent = Array.from({length:4},(_,i)=>{
    const date = new Date();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth()-i);
    return key(`usage:${id}:${monthBucket(date.getTime())}`);
  });
  return [key('single-analysis:'+id),key('activity-total:'+id),...recent];
}
const LEGACY_SINGLE_USED = `
local function legacyUsed(first,last)
  if tonumber(redis.call('HGET',KEYS[first],'analyze_success') or '0')>0 then return true end
  for i=first+1,last do
    if tonumber(redis.call('HGET',KEYS[i],'analyze') or '0')>0 then return true end
  end
  return false
end`;
export async function singleUseRecord(account: Account) {
  const keys = singleUsageKeys(account.id);
  if (account.plan) return db().get<string>(keys[0]);
  return db().eval<unknown[],string|null>(`${LEGACY_SINGLE_USED}
local used=redis.call('GET',KEYS[1]);if used then return used end
if legacyUsed(2,#KEYS) then return 'legacy' end
return nil`,keys,[]);
}
export async function usage(id: string, account?: Account) {
  const current = account ?? await getAccount(id);
  if (current && accountPlan(current) !== 'monthly') {
    return {analyze:(await singleUseRecord(current)) ? 1 : 0, competitor:0, deepdive:0};
  }
  return (
    (await db().hgetall<Record<UsageAction, number>>(
      key(`usage:${id}:${monthBucket()}`),
    )) || { analyze: 0, competitor: 0, deepdive: 0 }
  );
}
const ACTIVE_GRANT = `
local function activeGrant(accountKey, version, now)
  local raw=redis.call('GET',accountKey)
  if not raw then return nil end
  local u=cjson.decode(raw)
  if u.status~='approved' or u.version~=tonumber(version) or u.expiresAt<=tonumber(now) then return nil end
  return u
end`;
export const RESERVE_SCRIPT = `${ACTIVE_GRANT}
local u=activeGrant(KEYS[1],ARGV[1],ARGV[2]);if not u then return -1 end
local action=ARGV[3]
if action~='analyze' and not u.features[action] then return -2 end
local cap=u.monthlyLimit*tonumber(ARGV[4]);local count=tonumber(redis.call('HGET',KEYS[2],action) or '0')
if count>=cap then return -3 end
if not redis.call('SET',KEYS[3],ARGV[5],'NX','EX',120) then return -4 end
redis.call('HINCRBY',KEYS[2],action,1);redis.call('EXPIRE',KEYS[2],6048000);return count+1`;
export const FINISH_SCRIPT = `${ACTIVE_GRANT}
if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end
local mode=ARGV[2]
local allowed=mode=='refund' or activeGrant(KEYS[3],ARGV[4],ARGV[5])
redis.call('DEL',KEYS[1])
if mode~='complete' or not allowed then
  local count=tonumber(redis.call('HGET',KEYS[2],ARGV[3]) or '0')
  if count>0 then redis.call('HINCRBY',KEYS[2],ARGV[3],-1) end
end
return allowed and 1 or 0`;
type ReportRetention = NonNullable<MarketingReport['sharedRetention']>;
export type FinishUsage = (refund?: boolean, limited?: boolean, report?: MarketingReport) => Promise<ReportRetention | void>;
const SINGLE_RESERVE = `${LEGACY_SINGLE_USED}${ACTIVE_GRANT}
local u=activeGrant(KEYS[1],ARGV[1],ARGV[2]);if not u then return -1 end
if redis.call('EXISTS',KEYS[3])==1 or (not u.plan and legacyUsed(4,#KEYS)) then return -3 end
if not redis.call('SET',KEYS[2],ARGV[3],'NX','EX',120) then return -4 end
return 1`;
const SINGLE_FINISH = `${ACTIVE_GRANT}
if redis.call('GET',KEYS[2])~=ARGV[1] then return 0 end
local mode=ARGV[2]
if mode=='refund' then redis.call('DEL',KEYS[2]);return 1 end
if not activeGrant(KEYS[1],ARGV[3],ARGV[4]) then redis.call('DEL',KEYS[2]);return 0 end
if mode=='limited' then redis.call('DEL',KEYS[2]);return 1 end
if redis.call('EXISTS',KEYS[3])==1 then return 0 end
if ARGV[5]~='' then
  if not redis.call('SET',KEYS[4],ARGV[6],'NX','PXAT',ARGV[8]) then return -1 end
  redis.call('ZADD',KEYS[5],ARGV[4],ARGV[5]);redis.call('ZREMRANGEBYSCORE',KEYS[5],'-inf',ARGV[7]);redis.call('EXPIRE',KEYS[5],ARGV[9])
end
redis.call('SET',KEYS[3],ARGV[5]~='' and 'report:'..ARGV[5] or 'used');redis.call('DEL',KEYS[2]);return 1`;
function quotaError(result: number, single = false) {
  const messages: Record<number,string> = {
    [-1]:'계정의 승인 상태 또는 이용 기간을 확인해 주세요.',
    [-2]:'승인되지 않은 기능입니다.',
    [-3]:single?'1회 진단권을 이미 사용했습니다. PDF 포함 결과는 내 계정에서 확인해 주세요.':'이번 달의 이용 한도를 모두 사용했습니다. 관리자에게 문의해 주세요.',
    [-4]:'같은 분석이 진행 중입니다. 완료 후 다시 시도해 주세요.',
  };
  return new AccessError(result === -1 || result === -2 ? 403 : 429,messages[result]);
}
function finishMode(refund: boolean, limited: boolean) {
  if (!refund) return 'complete';
  return limited ? 'limited' : 'refund';
}
function unavailableResult() {
  return new AccessError(409,'진단 이용 상태가 변경되었습니다. 내 계정을 확인해 주세요.');
}
async function reserveSingle(account: Account, action: UsageAction, lock: string, reservation: string): Promise<FinishUsage> {
  if(action!=='analyze')throw quotaError(-2,true);
  const accountKey=key('account:'+account.id);
  const usageKeys=singleUsageKeys(account.id);
  const result=await db().eval<unknown[],number>(SINGLE_RESERVE,[accountKey,lock,...usageKeys],[account.version,Date.now(),reservation]);
  if(result<0)throw quotaError(result,true);
  return async (refund=false,limited=false,report)=>{
    const createdAt=Date.now();
    const expiresAt=createdAt+REPORT_RETENTION_SECONDS*1000;
    const wantsReport=!refund&&accountPlan(account)==='single-pdf';
    if(wantsReport&&!report)throw new AccessError(503,'진단 결과를 보관하지 못했습니다. 다시 시도해 주세요.');
    const stored=wantsReport?JSON.stringify({version:2,visibility:'private',ownerId:account.id,createdAt,expiresAt,report}):'';
    for(let attempt=0;attempt<5;attempt++){
      const reportId=wantsReport?generateReportId():'';
      const outcome=await db().eval<unknown[],number>(SINGLE_FINISH,
        [accountKey,lock,usageKeys[0],reportKey(reportId),key('reports:'+account.id)],
        [reservation,finishMode(refund,limited),account.version,createdAt,reportId,stored,createdAt-REPORT_RETENTION_SECONDS*1000,expiresAt,REPORT_RETENTION_SECONDS]);
      if(outcome===-1)continue;
      if(!outcome&&(!refund||limited))throw unavailableResult();
      return wantsReport?{reportId,createdAt,expiresAt}:undefined;
    }
    throw new AccessError(503,'진단 결과를 보관하지 못했습니다. 다시 시도해 주세요.');
  };
}
export async function reserve(principal: Principal, action: UsageAction, context?: { headers: Headers; url: string }): Promise<FinishUsage> {
  const requestId=randomUUID(),startedAt=Date.now();
  const activityId=principal.kind==='internal'?NETWORK_ACTIVITY_ID:principal.account.id;
  const track=async(phase:'started'|'success'|'failed',limited=false)=>{
    if(context)await captureActivity(activityId,limited&&action==='analyze'?'analyze_limited':`${action}_${phase}`,context.headers,{target:targetHost(context.url),...(phase==='started'?{}:{durationMs:Date.now()-startedAt})},requestId);
  };
  if (principal.kind === "internal" || principal.account.role === "admin") {
    await track('started');
    let completed=false;
    return async (refund=false,limited=false)=>{if(completed)return;completed=true;await track(refund?'failed':'success',limited);};
  }
  const user = principal.account;
  const reservation = token();
  const lock = key(`active:${user.id}:${action}`);
  if(accountPlan(user)!=='monthly'){
    const finalize=await reserveSingle(user,action,lock,reservation);
    let finished=false;
    await track('started');
    return async (refund=false,limited=false,report)=>{
      if(finished)return;
      const retention=await finalize(refund,limited,report);
      finished=true;
      await track(refund?'failed':'success',limited);
      return retention;
    };
  }
  const accountKey = key("account:" + user.id);
  const bucket = key(`usage:${user.id}:${monthBucket()}`);
  const result = await db().eval<unknown[], number>(
    RESERVE_SCRIPT,
    [accountKey, bucket, lock],
    [user.version, Date.now(), action, MULTIPLIER[action], reservation],
  );
  if (result < 0) throw quotaError(result);
  let finished = false;
  await track('started');
  return async (refund = false, limited = false) => {
    if (finished) return;
    const outcome = await db().eval<unknown[], number>(
      FINISH_SCRIPT,
      [lock, bucket, accountKey],
      [reservation, finishMode(refund, limited), action, user.version, Date.now()],
    );
    finished = true;
    const blocked = !outcome && (!refund || limited);
    await track(refund || blocked ? 'failed' : 'success', limited && !blocked);
    if (blocked) throw unavailableResult();
  };
}
export async function audit(actor: string, action: string, target: string) {
  await migrateLegacyAudit();
  const at=Date.now(),day=Math.floor(at/86400000);
  const auditKey=key('audit-day:'+day);
  await db().eval(`redis.call('LPUSH',KEYS[1],ARGV[1]);redis.call('LTRIM',KEYS[1],0,1999);redis.call('EXPIREAT',KEYS[1],ARGV[2]);return 1`,
    [auditKey],[JSON.stringify({actor,action,target,at}),(day+180)*86400]);
}
export async function auditAdminAction(actor: string, action: string, target: string) {
  // Report the committed outcome even if the auxiliary audit store is unavailable.
  await audit(actor,action,target).catch(()=>console.error('[audit] admin log unavailable'));
}
/** Move the former sliding-TTL audit list to bounded, absolute day buckets. */
export async function migrateLegacyAudit() {
  return db().eval<unknown[],number>(`
local rows=redis.call('LRANGE',KEYS[1],0,1999);local moved=0
for _,row in ipairs(rows) do
  local ok,e=pcall(cjson.decode,row)
  if ok and type(e)=='table' and type(e.at)=='number' then
    local expires=(math.floor(e.at/86400000)+180)*86400
    if expires>tonumber(ARGV[1])/1000 and e.at<=tonumber(ARGV[1]) then
      local k=ARGV[2]..math.floor(e.at/86400000)
      redis.call('LPUSH',k,row);redis.call('LTRIM',k,0,1999);redis.call('EXPIREAT',k,expires);moved=moved+1
    end
  end
end
redis.call('DEL',KEYS[1]);return moved`,[key('audit')],[Date.now(),key('audit-day:')]);
}
export async function saveInquiry(
  data: Omit<Inquiry, "id" | "status" | "createdAt" | "notification">,
) {
  const inquiry: Inquiry = {
    ...data,
    id: randomUUID(),
    createdAt: Date.now(),
    status: "pending",
  };
  const r = db();
  await r.set(key("inquiry:" + inquiry.id), inquiry, { ex: INQUIRY_SECONDS });
  await r.zadd(key("inquiries"), {
    score: inquiry.createdAt,
    member: inquiry.id,
  });
  return inquiry.id;
}
export async function listInquiries() {
  await db().zremrangebyscore(
    key("inquiries"),
    0,
    Date.now() - INQUIRY_SECONDS * 1000,
  );
  const ids = await db().zrange<string[]>(key("inquiries"), 0, 99, {
    rev: true,
  });
  const inquiries = (await Promise.all(ids.map((id) => db().get(key("inquiry:" + id)))))
    .map((raw) => decode<Inquiry>(raw))
    .filter((x): x is Inquiry => !!x);
  return Promise.all(inquiries.map(async inquiry => ({
    ...inquiry,
    notification: decode<InquiryNotification>(await db().get(key('inquiry-email:' + inquiry.id))) || undefined,
  })));
}
export async function listAccounts(offset = 0, limit = 50) {
  const ids = await db().zrange<string[]>(key("accounts"), offset, offset + limit - 1, {
    rev: true,
  });
  return (await Promise.all(ids.map(getAccount))).filter(
    (x): x is Account => !!x,
  );
}
/** No public signup endpoint: only the authenticated owner calls this operation. */
function grantTerms(grant: Grant, previous?: Account): Grant {
  const plan=grant.plan ?? (previous ? accountPlan(previous) : grant.monthlyLimit===1?'single-pdf':'monthly');
  const paid=grant.paid??previous?.paid??false;
  // Internal verification uses ordinary metered monthly seats. It never counts as a payment.
  const internalReview=grant.internalReview??previous?.internalReview??false;
  if(grant.internalReview && (paid || plan!=='monthly'))
    throw new AccessError(400,'본사 검증용은 결제 처리 없이 월간 이용권으로 발급해 주세요.');
  return {expiresAt:grant.expiresAt,plan,paid,internalReview:internalReview&&!paid&&plan==='monthly',monthlyLimit:plan==='monthly'?grant.monthlyLimit:1,
    features:plan==='monthly'?grant.features:{competitor:false,deepdive:false,reports:plan==='single-pdf'}};
}
export async function createCustomer(
  data: Pick<Account, "email" | "name" | "company"> & Grant,
  actor: string,
) {
  const account: Account = { email:data.email,name:data.name,company:data.company,
    ...grantTerms(data),
    id: randomUUID(), role: "customer", status: "approved",
    passwordHash: null, version: 1, createdAt: Date.now(), approvedAt: Date.now(), approvedBy: actor };
  const { invite, activationExpiresAt, inviteKey, inviteRecord } = activationFor(account);
  const ok = await db().eval<unknown[], number>(`
if redis.call('GET',KEYS[5])~=ARGV[5] then return -1 end
if redis.call('EXISTS',KEYS[1])==1 then return 0 end
redis.call('SET',KEYS[1],ARGV[1]);redis.call('SET',KEYS[2],ARGV[2]);
redis.call('SET',KEYS[3],ARGV[3],'PXAT',ARGV[4]);redis.call('ZADD',KEYS[4],ARGV[6],ARGV[1]);return 1`,
    [emailKey(account.email),key("account:"+account.id),inviteKey,key("accounts"),key("admin-initialized")],
    [account.id,JSON.stringify(account),inviteRecord,activationExpiresAt,actor,account.createdAt]);
  if (ok === -1) throw new AccessError(403, "소유자만 계정을 생성할 수 있습니다.");
  if (ok !== 1) throw new AccessError(409, "이미 등록된 이메일입니다. 기존 계정의 이용 조건을 변경해 주세요.");
  await auditAdminAction(actor,"create-account",account.id);
  return {account,invite,activationExpiresAt};
}
export async function createAdmin(data: {
  email: string;
  name: string;
  password: string;
}) {
  const account: Account = {
    id: randomUUID(),
    email: data.email,
    name: data.name,
    company: "진짜마케팅",
    role: "admin",
    status: "approved",
    expiresAt: 0,
    monthlyLimit: 0,
    features: { competitor: true, deepdive: true, reports: true },
    passwordHash: await hashPassword(data.password),
    version: 1,
    createdAt: Date.now(),
  };
  const result = await db().eval<unknown[], number>(
    `if redis.call('EXISTS',KEYS[1])==1 or redis.call('EXISTS',KEYS[3])==1 then return 0 end;redis.call('SET',KEYS[1],ARGV[1]);redis.call('SET',KEYS[2],ARGV[2]);redis.call('SET',KEYS[3],ARGV[1]);redis.call('ZADD',KEYS[4],ARGV[3],ARGV[1]);return 1`,
    [
      key("admin-initialized"),
      key("account:" + account.id),
      emailKey(account.email),
      key("accounts"),
    ],
    [account.id, JSON.stringify(account), account.createdAt],
  );
  if (result !== 1)
    throw new AccessError(
      409,
      "관리자 등록이 이미 완료되었거나 사용할 수 없는 이메일입니다.",
    );
  return account;
}
export async function issueAccount(
  inquiryId: string,
  grant: Grant,
  actor: string,
) {
  const inquiry = decode<Inquiry>(await db().get(key("inquiry:" + inquiryId)));
  if (!inquiry || inquiry.status === "closed")
    throw new AccessError(404, "문의를 찾을 수 없습니다.");
  if (inquiry.status !== 'pending') throw new AccessError(409,'이미 승인한 문의입니다. 고객 계정에서 링크를 재발급해 주세요.');
  const existingId = await db().get<string>(emailKey(inquiry.email));
  const previous = existingId ? await getAccount(existingId) : null;
  if (previous?.role === "admin")
    throw new AccessError(
      409,
      "관리자 이메일은 고객 계정으로 승인할 수 없습니다.",
    );
  const requested = getScannerPlan(inquiry.planId);
  const requestedPlan = requested?.id === 'single' || requested?.id === 'single-pdf'
    ? requested.id : requested?.monthly ? 'monthly' : undefined;
  const account: Account = {
    id: previous?.id || randomUUID(),
    email: inquiry.email,
    name: inquiry.name,
    company: inquiry.company,
    role: "customer",
    status: "approved",
    ...grantTerms({...grant,plan:grant.plan ?? requestedPlan},previous ?? undefined),
    passwordHash: previous?.passwordHash || null,
    version: (previous?.version || 0) + 1,
    createdAt: previous?.createdAt || Date.now(),
    approvedAt: Date.now(),
    approvedBy: actor,
  };
  const activation = account.passwordHash ? null : activationFor(account);
  const updated = { ...inquiry, status: "approved", accountId: account.id };
  const ok = await db().eval<unknown[], number>(
    `${LEGACY_SINGLE_USED}
local inquiry=redis.call('GET',KEYS[4]);if not inquiry or cjson.decode(inquiry).status~='pending' then return 0 end
local id=redis.call('GET',KEYS[1]);if (id or '')~=ARGV[1] then return 0 end
local raw=redis.call('GET',KEYS[2]);if raw then
  local u=cjson.decode(raw);if u.version~=tonumber(ARGV[2]) then return 0 end
  if not u.plan and u.monthlyLimit==1 and legacyUsed(7,#KEYS) then redis.call('SET',KEYS[6],'legacy','NX') end
end
redis.call('SET',KEYS[1],ARGV[3]);redis.call('SET',KEYS[2],ARGV[4]);
if ARGV[5]~='' then redis.call('SET',KEYS[3],ARGV[5],'PXAT',ARGV[6]) end
redis.call('SET',KEYS[4],ARGV[7],'KEEPTTL');redis.call('ZADD',KEYS[5],ARGV[8],ARGV[3]);return 1`,
    [
      emailKey(account.email),
      key("account:" + account.id),
      activation?.inviteKey ?? '',
      key("inquiry:" + inquiryId),
      key("accounts"),
      ...singleUsageKeys(account.id),
    ],
    [
      previous?.id || "",
      previous?.version || 0,
      account.id,
      JSON.stringify(account),
      activation?.inviteRecord ?? '',
      activation?.activationExpiresAt ?? 0,
      JSON.stringify(updated),
      account.createdAt,
    ],
  );
  if (ok !== 1)
    throw new AccessError(
      409,
      "다른 변경이 있었습니다. 목록을 새로고침해 주세요.",
    );
  await auditAdminAction(actor, "approve", account.id);
  return { account, invite: activation?.invite, activationExpiresAt: activation?.activationExpiresAt };
}
export async function activate(invite: string, password: string, session?: string) {
  const k = key("invite:" + digest(invite));
  const record = decode<{ userId: string; version: number }>(await db().get(k));
  if (!record)
    throw new AccessError(
      400,
      "활성화 링크가 만료되었거나 사용되었습니다. 재발급을 문의해 주세요.",
    );
  const account = await getAccount(record.userId);
  if (!account || account.version !== record.version || !isActive(account))
    throw new AccessError(403, "현재 사용할 수 없는 링크입니다.");
  const hash = await hashPassword(password);
  const ok = await db().eval<unknown[], number>(
    `local raw=redis.call('GET',KEYS[1]);local user=redis.call('GET',KEYS[2]);if not raw or not user then return 0 end;local u=cjson.decode(user);local i=cjson.decode(raw);if i.userId~=u.id or u.role~='customer' or u.version~=i.version or u.version~=tonumber(ARGV[1]) or u.status~='approved' or u.expiresAt<=tonumber(ARGV[3]) then return 0 end;u.passwordHash=ARGV[2];u.version=u.version+1;redis.call('SET',KEYS[2],cjson.encode(u));redis.call('DEL',KEYS[1]);if KEYS[3] then redis.call('SET',KEYS[3],cjson.encode({userId=u.id,version=u.version}),'EX',ARGV[4]) end;return 1`,
    [k, key("account:" + account.id), ...(session?[key('session:'+digest(session))]:[])],
    [record.version, hash, Date.now(), SESSION_SECONDS],
  );
  if (ok !== 1)
    throw new AccessError(409, "링크가 만료되었거나 이미 사용되었습니다.");
  return { ...account, passwordHash: hash, version: account.version + 1 };
}
export async function updateAccount(
  id: string,
  version: number,
  patch: Grant & Pick<Account,'status'>,
  actor: string,
) {
  const previous = await getAccount(id);
  const conflict = new AccessError(409, "계정이 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
  if (!previous || previous.role !== 'customer' || previous.version !== version) throw conflict;
  const account = {...previous, ...grantTerms(patch, previous), status:patch.status, version:version + 1};
  const activation = isActive(account) && !account.passwordHash ? activationFor(account) : null;
  const ok = await db().eval<unknown[], number>(
    `${LEGACY_SINGLE_USED}
local raw=redis.call('GET',KEYS[1]);if not raw then return 0 end
local u=cjson.decode(raw);if u.role~='customer' or u.version~=tonumber(ARGV[1]) then return 0 end
if not u.plan and u.monthlyLimit==1 and legacyUsed(4,#KEYS) then redis.call('SET',KEYS[3],'legacy','NX') end
redis.call('SET',KEYS[1],ARGV[2]);
if ARGV[3]~='' then redis.call('SET',KEYS[2],ARGV[3],'PXAT',ARGV[4]) end
return 1`,
    [key("account:" + id),activation?.inviteKey ?? '',...singleUsageKeys(id)],
    [version, JSON.stringify(account),activation?.inviteRecord ?? '',activation?.activationExpiresAt ?? 0],
  );
  if (ok !== 1) throw conflict;
  await auditAdminAction(actor, "update-account", id);
  return {account, invite:activation?.invite, activationExpiresAt:activation?.activationExpiresAt};
}
export async function reissueInvite(id: string, actor: string, version?: number) {
  const account = await getAccount(id);
  if (version !== undefined && account?.version !== version)
    throw new AccessError(409, "계정이 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
  if (!account || account.role !== "customer" || !isActive(account))
    throw new AccessError(400, "이용 기간과 승인 상태를 먼저 확인해 주세요.");
  const updated = { ...account, version: account.version + 1 };
  const { invite, activationExpiresAt, inviteKey, inviteRecord } = activationFor(updated);
  const ok = await db().eval<unknown[], number>(
    `local raw=redis.call('GET',KEYS[1]);if not raw or cjson.decode(raw).version~=tonumber(ARGV[1]) then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);redis.call('SET',KEYS[2],ARGV[3],'PXAT',ARGV[4]);return 1`,
    [key("account:" + id), inviteKey],
    [
      account.version,
      JSON.stringify(updated),
      inviteRecord,
      activationExpiresAt,
    ],
  );
  if (!ok)
    throw new AccessError(409, "다른 변경이 있었습니다. 새로고침해 주세요.");
  await auditAdminAction(actor, "reissue-invite", id);
  return {invite,activationExpiresAt,plan:accountPlan(updated)};
}
export async function deleteAccount(
  id: string,
  version: number,
  actor: string,
) {
  const account = await getAccount(id);
  if (!account || account.role !== "customer")
    throw new AccessError(404, "고객 계정을 찾을 수 없습니다.");
  const ok = await db().eval<unknown[], number>(
    `local raw=redis.call('GET',KEYS[1]);if not raw then return 0 end;local u=cjson.decode(raw);if u.role~='customer' or u.version~=tonumber(ARGV[1]) then return 0 end;redis.call('DEL',KEYS[1],KEYS[2]);redis.call('ZREM',KEYS[3],ARGV[2]);for i=4,#KEYS do redis.call('DEL',KEYS[i]) end;return 1`,
    [key("account:" + id), emailKey(account.email), key("accounts"),...activityStorageKeys(id),...singleUsageKeys(id),
      key('lab:v1:last:'+digest(id)),...Array.from({length:7},(_,i)=>key('lab:v1:badges:'+digest(id)+':'+activityDay(Date.now()-i*86400000))),...Array.from({length:7},(_,i)=>key('lab:v1:score:'+id+':'+activityDay(Date.now()-i*86400000)))],
    [version, id],
  );
  if (!ok)
    throw new AccessError(409, "계정이 변경되었습니다. 새로고침해 주세요.");
  await auditAdminAction(actor, "delete-account", id);
}
