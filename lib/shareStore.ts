import {verifiedBriefing} from './naverBriefingProvider';
import {reconcileStoredIndustry} from './storedIndustry';
import {presentBenchmark} from './benchmarkPresentation';
import {reviewStoredCitation} from './storedCitation';
import { getRedisClient } from "./redisClient";
import { MarketingReport, MarketingReportSchema } from "./reportSchema";
import { Principal, canReadOwner, canShareReports } from "./saas/types";
import { db, key, decode } from "./saas/store";
import {REPORT_RETENTION_SECONDS as TTL_SECONDS} from './reportRetention';
import {reportKey,generateReportId,READ_REPORT_LUA,RETENTION_LUA,retentionArgs} from './reportRetentionStore';
import {AccessError} from './security/request';
import {commercialSearchSnapshot} from './naverReportPolicy';
const validId = (id: string) => /^[A-Za-z0-9]{4,12}$/.test(id);
type Stored = {
  version: 2;
  ownerId: string;
  createdAt: number;
  expiresAt: number;
  visibility?: 'private';
  comparisonSources?: string[];
  report: MarketingReport;
};
export async function saveSharedReport(
  report: MarketingReport,
  principal: Principal,
  visibility: 'shared' | 'private' = 'shared',
): Promise<string | null> {
  const ownerId =
    principal.kind === "internal" ? "internal" : principal.account.id;
  if (!canShareReports(principal)) return null;
  const createdAt=Date.now();
  let expiresAt=createdAt+TTL_SECONDS*1000;
  const comparisonSources=[...new Set([report.diagnosisBaseline?.reportId,report.geoBaseline?.reportId].filter((id):id is string=>!!id))];
  const references=report.sharedRetention ? [report.sharedRetention.reportId,...comparisonSources] : comparisonSources;
  for(const sourceId of new Set(references)) {
    const source=await getSharedReport(sourceId,principal);
    if(!source?.sharedRetention)throw new AccessError(410,'보고서가 만료되었거나 열람 권한이 없습니다. 새로 진단해 주세요.');
    expiresAt=Math.min(expiresAt,source.sharedRetention.expiresAt);
  }
  if(expiresAt<=Date.now())throw new AccessError(410,'보고서의 보관 기간이 만료되었습니다. 새로 진단해 주세요.');
  const {sharedRetention:_retention,diagnosisBaseline:_diagnosis,geoBaseline:_geo,...snapshot}=commercialSearchSnapshot(verifiedBriefing(report));
  for (let i = 0; i < 5; i++) {
    const id = generateReportId();
    const stored: Stored = {
      version: 2,
      ownerId,
      ...(visibility === 'private' ? {visibility} : {}),
      // Legacy comparisons retain only dependency IDs in the private envelope.
      ...(comparisonSources.length ? {comparisonSources} : {}),
      createdAt,
      expiresAt,
      report:snapshot,
    };
    const ok=await db().eval<unknown[],number>(
      `if redis.call('EXISTS',KEYS[1])==1 then return 0 end;redis.call('ZADD',KEYS[2],ARGV[3],ARGV[4]);redis.call('ZREMRANGEBYSCORE',KEYS[2],'-inf',ARGV[5]);redis.call('EXPIRE',KEYS[2],ARGV[6]);redis.call('SET',KEYS[1],ARGV[1],'PXAT',ARGV[2]);return 1`,
      [reportKey(id),key('reports:'+ownerId)],
      [JSON.stringify(stored),expiresAt,createdAt,id,createdAt-TTL_SECONDS*1000,TTL_SECONDS],
    );
    if(ok===1){
      return id;
    }
  }
  return null;
}
export async function getSharedReport(
  id: string,
  principal: Principal,
): Promise<MarketingReport | null> {
  if (!principal) return null;
  return readSharedReport(id, principal);
}

/** A share URL grants read-only access until the original retention deadline.
 * Keep owner-scoped reads separate for account lists and mutations. */
export async function getPublicSharedReport(id: string): Promise<MarketingReport | null> {
  return readSharedReport(id, null);
}

// Administrator access to other accounts is deliberately not used for comparisons.
export async function getComparisonSource(id: string, principal: Principal) {
  if (!canShareReports(principal)) return null;
  return readSharedReport(id, principal, true);
}

/** A fresh public link can only be issued from the customer's own private copy. */
export async function privateShareSource(id: string, principal: Principal) {
  if (principal.kind !== 'account' || principal.account.role !== 'customer' || !canShareReports(principal)) return null;
  const source = await readStoredReport(id, principal, true);
  return source?.isPrivate ? source.report : null;
}

// Keep crawled text and full reports inside Redis until the owner explicitly selects one.
const COMPARISON_INDEX_LUA = RETENTION_LUA + `
if not data or data.ownerId~=ARGV[3] then return nil end
local p=data.report.pageEvidence
if type(p)~='table' or type(p.requestedUrl)~='string' or type(p.finalUrl)~='string'
 or type(p.capturedAt)~='string' or type(data.report.url)~='string' then return nil end
return {data.report.url,p.requestedUrl,p.finalUrl,p.capturedAt,data.expiresAt}`;

export async function recentComparisonSources(principal: Principal) {
  if (!canShareReports(principal)) return [];
  const owner = principal.kind === 'internal' ? 'internal' : principal.account.id;
  const ids = (await db().zrange<string[]>(key('reports:' + owner), 0, 49, {rev:true})).filter(validId);
  const results: {id:string;url:string;requestedUrl:string;finalUrl:string;capturedAt:string;expiresAt:number}[] = [];
  for (let i=0; i<ids.length; i+=10) {
    const batch = ids.slice(i,i+10);
    const pipe = db().pipeline();
    for (const id of batch) pipe.eval(COMPARISON_INDEX_LUA,[reportKey(id)],[...retentionArgs(),owner]);
    const rows = await pipe.exec<([string,string,string,string,number]|null)[]>();
    rows.forEach((row,index) => {
      if (!row || !Array.isArray(row) || row.length!==5) return;
      const [url,requestedUrl,finalUrl,capturedAt,expiresAt]=row;
      results.push({id:batch[index],url,requestedUrl,finalUrl,capturedAt,expiresAt});
    });
  }
  return results;
}

async function readSharedReport(id: string, principal: Principal | null, ownOnly = false): Promise<MarketingReport | null> {
  return (await readStoredReport(id,principal,ownOnly))?.report ?? null;
}

async function readStoredReport(id: string, principal: Principal | null, ownOnly = false) {
  if (!validId(id)) return null;
  const stored=await db().eval<unknown[],[unknown,number,number,string]|null>(READ_REPORT_LUA,[reportKey(id)],retentionArgs());
  if(!stored||!Array.isArray(stored)||(principal&&!canReadOwner(stored[3],principal)))return null;
  const record=decode<Stored>(stored[0]);if(!record)return null;
  if (ownOnly) {
    const owner = principal?.kind === 'internal' ? 'internal' : principal?.account.id;
    if (!owner || stored[3] !== owner || record.ownerId !== owner) return null;
  }
  if(!principal&&record.visibility==='private')return null;
  const parsed=MarketingReportSchema.safeParse(record.report);
  if(!parsed.success)return null;
  const {diagnosisBaseline:_diagnosis,geoBaseline:_geo,...current}=parsed.data;
  const report=reconcileStoredIndustry(commercialSearchSnapshot(verifiedBriefing(current)));
  return {isPrivate:record.visibility==='private',report:{...report,sharedRetention:{reportId:id,createdAt:stored[1],expiresAt:stored[2]},adWasteSimulation:null,industryBenchmark:presentBenchmark(report.industryBenchmark),
    llmCitationTest:reviewStoredCitation(report.llmCitationTest,report.url)}};
}
export async function updateSharedReportCompetitor(
  id: string,
  competitorAnalysis: unknown,
  principal: Principal,
): Promise<boolean> {
  if (!validId(id)) return false;
  const privileged = principal.kind === 'account' && principal.account.role === 'admin';
  if (!canShareReports(principal)) return false;
  const owner = principal.kind === 'internal' ? 'internal' : principal.account.id;
  for(let attempt=0;attempt<3;attempt++) {
    const raw=await db().get<string|Stored>(reportKey(id));
    const record=decode<Stored>(raw);if(!record||record.version!==2||record.visibility==='private')return false;
    // Keep JSON arrays intact: Lua cjson turns empty arrays into objects on re-encoding.
    const replacement=JSON.stringify({...record,report:{...record.report,competitorAnalysis}});
    const result=await db().eval<unknown[],number>(
      RETENTION_LUA+`if not data then return 0 end;if ARGV[3]~='privileged' and data.ownerId~=ARGV[3] then return 0 end;local current=cjson.decode(data.raw);if current.createdAt~=tonumber(ARGV[5]) then return 2 end;redis.call('SET',KEYS[1],ARGV[4],'KEEPTTL');return 1`,
      [reportKey(id)],
      [...retentionArgs(),privileged?'privileged':owner,replacement,record.createdAt],
    );
    if(result!==2)return result===1;
  }
  return false;
}
export async function listOwnReports(principal: Principal) {
  const owner =
    principal.kind === "internal" ? "internal" : principal.account.id;
  const own=await listReportsForOwner(owner,principal);
  if(principal.kind==='account'&&principal.account.role==='admin'){
    const legacy=await listReportsForOwner('internal',principal);
    return [...own,...legacy].sort((a,b)=>b.createdAt-a.createdAt).slice(0,50);
  }
  return own;
}
export async function listReportsForOwner(owner:string,principal:Principal) {
  if(principal.kind==='internal'&&owner!=='internal')throw new AccessError(403,'보고서 목록 접근 권한이 없습니다.');
  if(principal.kind==='account'&&principal.account.role!=='admin'&&principal.account.id!==owner)throw new AccessError(403,'보고서 목록 접근 권한이 없습니다.');
  if(!canReadOwner(owner,principal))return [];
  await db().zremrangebyscore(
    key("reports:" + owner),
    0,
    Date.now() - TTL_SECONDS * 1000,
  );
  const ids = await db().zrange<string[]>(key("reports:" + owner), 0, 49, {
    rev: true,
  });
  const records = await Promise.all(
    ids.map(async (id) => {
      const entry = await readStoredReport(id, principal);
      const report = entry?.report;
      if(!report)await db().zrem(key("reports:"+owner),id);
      return report
        ? {
            id,
            isPrivate:entry.isPrivate,
            createdAt:report.sharedRetention.createdAt,
            expiresAt:report.sharedRetention.expiresAt,
            url: report.url,
            title: report.meta?.siteName || report.meta?.domain || report.url,
          }
        : null;
    }),
  );
  return records.filter((record):record is NonNullable<typeof record>=>record!==null);
}
export function isShareStoreAvailable() {
  return getRedisClient() !== null;
}
