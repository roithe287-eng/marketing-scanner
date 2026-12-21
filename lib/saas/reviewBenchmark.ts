import { benchmarkIdentity, benchmarkKeys, BENCHMARK_METRICS } from '../benchmarkStore';
import { DiagnosisScoresSchema, IndustryCategorySchema, type MarketingReport } from '../reportSchema';
import { activityDay } from './activity';
import { db, decode, key } from './store';

// Legacy observations had no owner field. A shared report alone is not proof:
// also require a matching server-written history entry from the QA account.
// Mark just that version, keeping the existing TTL and all later normal scans.
const FLAG_REVIEW = `
local account=redis.call('GET',KEYS[1])
if not account or cjson.decode(account).internalReview~=true then return 0 end
local raw=redis.call('HGET',KEYS[2],ARGV[1])
if not raw then return 0 end
local ok,r=pcall(cjson.decode,raw)
if not ok or type(r)~='table' or type(r.at)~='number' or r.internalReview==true
  or r.id~=ARGV[1] or r.method~=ARGV[2] or type(r.scores)~='table'
  or r.at<tonumber(ARGV[3]) or r.at>tonumber(ARGV[4]) then return 0 end
local function matches(scores)
  if type(scores)~='table' then return false end
  for k,v in pairs(cjson.decode(ARGV[5])) do if scores[k]~=v then return false end end
  return true
end
if not matches(r.scores) then return 0 end
for i=3,#KEYS do
  for _,row in ipairs(redis.call('LRANGE',KEYS[i],0,49)) do
    local valid,reading=pcall(cjson.decode,row)
    if valid and type(reading)=='table' and reading.at==tonumber(ARGV[3]) and matches(reading.scores)
      and type(reading.bench)=='table' and reading.bench.scoringMethod==r.method and reading.bench.category==ARGV[6] then
      r.internalReview=true
      redis.call('HSET',KEYS[2],ARGV[1],cjson.encode(r))
      return 1
    end
  end
end
return 0`;

export async function excludeReviewSample(record: unknown) {
  if (!Array.isArray(record) || typeof record[3] !== 'string' || record[3] === 'internal') return 0;
  const [raw, created,, owner] = record;
  const stored = decode<{ownerId:string; report:MarketingReport}>(raw);
  if (!stored || stored.ownerId !== owner) return 0;
  const report = stored.report;
  const page = report?.pageEvidence, bench = report?.industryBenchmark;
  if (!page || typeof page.finalUrl !== 'string' || !bench?.scoringMethod || bench.methodVersion !== 2) return 0;
  const time = Date.parse(page.capturedAt);
  const category = IndustryCategorySchema.safeParse(bench.category);
  const scores = DiagnosisScoresSchema.safeParse(report.diagnosis);
  if (!category.success || !scores.success || !Number.isFinite(time) || !Number.isFinite(created) || created < time) return 0;
  const id = benchmarkIdentity(page.finalUrl);
  if (!id) return 0;
  const end = Math.min(time + 180000, created);
  const dates = new Set([activityDay(time), activityDay(end)]);
  const history = [...dates].map(day => key('lab:v1:score:' + owner + ':' + day));
  const axes = Object.fromEntries(BENCHMARK_METRICS.map(axis => [axis, scores.data[axis]]));
  return db().eval<unknown[],number>(FLAG_REVIEW,
    [key('account:' + owner), benchmarkKeys(category.data, bench.scoringMethod)[0], ...history],
    [id, bench.scoringMethod, time, end, JSON.stringify(axes), category.data]);
}
