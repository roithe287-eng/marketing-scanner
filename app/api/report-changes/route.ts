import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requirePrincipal } from '@/lib/saas/auth';
import { canShareReports } from '@/lib/saas/types';
import { AccessError, failure, privateJson, readJson } from '@/lib/security/request';
import { getComparisonSource, recentComparisonSources, saveSharedReport } from '@/lib/shareStore';
import { MarketingReportSchema } from '@/lib/reportSchema';
import { isEarlierPage, pageIdentity, previousSnapshot, type ChangeChoice } from '@/lib/reportChanges';
import { db,key } from '@/lib/saas/store';
import { reportKey, RETENTION_LUA, retentionArgs } from '@/lib/reportRetentionStore';
import { gates,states,type EventRow } from '@/lib/studio';
import { canonicalPage } from '@/lib/geoComparison';

export const runtime = 'nodejs';
export const maxDuration = 30;
const page = z.object({
  url:z.string().max(4000), finalUrl:z.string().max(4000), capturedAt:z.string().datetime(),
}).strict();
const query = z.discriminatedUnion('action', [
  z.object({action:z.literal('save'), report:MarketingReportSchema,receipt:z.literal(true).optional()}).strict(),
  z.object({action:z.literal('journal'),id:z.string().regex(/^[A-Za-z0-9]{4,12}$/),
    entry:z.object({gate:z.number().int().min(0).max(gates.length-1),state:z.number().int().min(0).max(states.length-1)}).strict().optional()}).strict(),
  z.object({action:z.literal('list'), page}).strict(),
  z.object({action:z.literal('compare'), page, id:z.string().regex(/^[A-Za-z0-9]{4,12}$/)}).strict(),
]);
const expired = () => new AccessError(410,'같은 페이지의 유효한 이전 진단을 찾을 수 없습니다. 목록을 다시 확인해 주세요.');

// Verify the archive owner and its original TTL in the same transaction as the write.
// Keep only fixed status codes and server time, never a URL, note, capture or report.
const journalScript=RETENTION_LUA+`
if not data or data.ownerId~=ARGV[3] then return nil end
if ARGV[4]~='' then
 redis.call('LPUSH',KEYS[2],cjson.encode({gate=tonumber(ARGV[4]),state=tonumber(ARGV[5]),at=now}))
 redis.call('LTRIM',KEYS[2],0,99)
 redis.call('PEXPIREAT',KEYS[2],data.expiresAt)
end
return redis.call('LRANGE',KEYS[2],0,99)`;
async function journal(id:string,owner:string,entry?:Pick<EventRow,'gate'|'state'>){
 const events=await db().eval<unknown[],(string|EventRow)[]|null>(journalScript,[reportKey(id),key('journal:'+id)],
  [...retentionArgs(),owner,entry?.gate??'',entry?.state??'']);
 if(!events)throw expired();
 return events.map(row=>typeof row==='string'?JSON.parse(row) as EventRow:row);
}

export async function POST(req: NextRequest) {
  try {
    const principal = await requirePrincipal(req, true);
    if (!canShareReports(principal)) throw new AccessError(403,'결과 보관이 가능한 월 이용 계정에서 사용할 수 있습니다.');
    const input = query.parse(await readJson(req,2_000_000));
    const owner=principal.kind==='internal'?'internal':principal.account.id;
    if(input.action==='journal')return privateJson({events:await journal(input.id,owner,input.entry)});
    if (input.action === 'save') {
      if (!pageIdentity(input.report)) throw new AccessError(400,'페이지 주소와 수집 시각을 확인할 수 없습니다.');
      if (input.report.sharedRetention || input.report.diagnosisBaseline || input.report.geoBaseline)
        throw new AccessError(409,'이미 보관한 결과는 보관 기간을 연장할 수 없습니다.');
      const id = await saveSharedReport(input.report,principal,'private');
      if (!id) throw new AccessError(503,'결과를 보관하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      const stored = await getComparisonSource(id,principal);
      if (!stored?.sharedRetention) throw expired();
      return privateJson({expiresAt:stored.sharedRetention.expiresAt,...(input.receipt?{id}:{})});
    }
    const target = input.page;
    if (!canonicalPage(target.url) || !canonicalPage(target.finalUrl))
      throw new AccessError(400,'진단한 페이지 주소를 확인해 주세요.');
    if (input.action === 'compare') {
      const previous = await getComparisonSource(input.id,principal);
      if (!previous || !isEarlierPage(previous,target)) throw expired();
      return privateJson({...previousSnapshot(previous),events:await journal(input.id,owner)});
    }
    const choices = new Map<number,ChangeChoice>();
    const url=canonicalPage(target.url), finalUrl=canonicalPage(target.finalUrl);
    for (const row of await recentComparisonSources(principal)) {
      const {id,capturedAt,expiresAt}=row;
      const stamp=Date.parse(capturedAt);
      if (!(expiresAt>Date.now()) || !(stamp<Date.parse(target.capturedAt)) || choices.has(stamp)) continue;
      if (canonicalPage(row.url)!==url || canonicalPage(row.requestedUrl)!==url || canonicalPage(row.finalUrl)!==finalUrl) continue;
      choices.set(stamp,{id,capturedAt,expiresAt});
    }
    return privateJson({choices:Array.from(choices.values()).sort((a,b)=>Date.parse(b.capturedAt)-Date.parse(a.capturedAt))});
  } catch(error) { return failure(error); }
}
