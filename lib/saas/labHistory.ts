import type { MarketingReport } from '../reportSchema';
import { getComparisonSource, recentComparisonSources } from '../shareStore';
import { canShareReports, type Principal } from './types';
import { db, key, decode } from './store';
import { activityDay } from './activity';
import { recordReturn } from './lab';
import { withBudget } from '../runtime/budget';

import { digest } from '../security/request';
import { canonicalPage } from '../geoComparison';
import type { Reading, Task } from '../lab';
import { diagnosisAxes } from '../diagnosisVisuals';

export function nextChecks() {
  const owners = {
    firstView: '디자이너',
    cta: '기획자',
    copywriting: '마케터',
    trust: '운영자',
    conversionFlow: '개발자',
    adLanding: '마케터',
    mobileUx: '개발자',
    seo: '개발자',
  };
  const acceptance = {
    firstView: '첫 화면을 5초간 본 사람에게 어떤 서비스인지 물어보고 수정 전후 답변을 비교하세요.',
    cta: '버튼을 누른 다음 화면의 제목이 버튼에서 예고한 행동과 일치하는지 확인하세요.',
    copywriting: '제목과 첫 문단을 따로 읽어 보고 같은 약속을 반복한 문장을 표시하세요.',
    trust: '사례의 날짜와 출처가 연결되는지, 표시된 서비스 조건이 현재도 유효한지 검토하세요.',
    conversionFlow:
      '선택 입력란을 비우고 다음 단계까지 진행하세요. 뒤로 갔다 돌아와도 입력값이 유지되는지 확인하세요.',
    adLanding: '광고별 도착 주소에서 금액, 대상, 만료일을 하나씩 대조하고 다른 조건은 소재에도 반영하세요.',
    mobileUx: '320px, 390px 화면에서 글자를 확대한 뒤에도 고정 버튼이 마지막 입력란을 가리지 않는지 확인하세요.',
    seo: '페이지 원본에서 제목과 설명을 각각 한 개로 유지하고, 화면의 첫 제목과 서비스명이 같은지 확인하세요.',
  };
  return Object.fromEntries(
    diagnosisAxes.map((a) => [a.key, { owner: owners[a.key], edit: a.action, check: acceptance[a.key] }])
  ) as Record<string, Task>;
}
const day = 86400000;
type Summary = Pick<
  MarketingReport,
  'url' | 'pageEvidence' | 'diagnosisMethod' | 'industryBenchmark' | 'diagnosis' | 'overallScore'
>;
export function reading(r: Summary): Reading | null {
  const url = canonicalPage(r.url),
    page = r.pageEvidence;
  if (!page || !url || !r.diagnosisMethod || canonicalPage(page.requestedUrl) !== url) return null;
  const final = canonicalPage(page.finalUrl),
    at = Date.parse(page.capturedAt);
  if (!Number.isFinite(at) || !final) return null;
  const u = new URL(url);
  const bench = r.industryBenchmark;
  const ok =
    bench?.methodVersion === 2 &&
    bench.hasSufficientSample &&
    bench.sampleSize >= 10 &&
    bench.metrics?.length === 8;
  return {
    group: digest(JSON.stringify([url, final, r.diagnosisMethod])).slice(0, 24),
    ...(!u.search ? { rescan: u.href } : {}),
    label: u.hostname + u.pathname.slice(0, 88) + (u.search ? ' · 조건 ' + digest(u.search).slice(0, 5) : ''),
    at,
    total: r.overallScore,
    scores: r.diagnosis,
    bench:
      bench?.methodVersion === 2
        ? { ...bench, hasSufficientSample: !!ok, metrics: ok ? bench.metrics : undefined }
        : null,
  };
}
const indexKey = (owner: string, t: number) => key('lab:v1:score:' + owner + ':' + activityDay(t));
export async function captureReading(p: Principal, report: Summary) {
  // The login-free network sees only reports deliberately placed in its shared archive.
  if (p.kind !== 'account') return;
  const a = p.account;
  await withBudget(1500, async () => {
    const row = reading(report);
    const now = Date.now(),
      expiry = Date.parse(activityDay(now) + 'T00:00:00+09:00') + 7 * day;
    const tasks: Promise<unknown>[] = [recordReturn(p)];
    if (canShareReports(p) && row && row.at <= now && row.at > now - 600000) {
      tasks.push(
        db().eval(
          "local acc=redis.call('GET',KEYS[1]);if not acc or cjson.decode(acc).version~=tonumber(ARGV[1]) then return 0 end;redis.call('LPUSH',KEYS[2],ARGV[2]);redis.call('LTRIM',KEYS[2],0,49);redis.call('PEXPIREAT',KEYS[2],ARGV[3]);return 1",
          [key('account:' + a.id), indexKey(a.id, now)],
          [a.version, JSON.stringify(row), expiry]
        )
      );
    }
    await Promise.all(tasks);
  }).catch(() => {});
}
export async function readHistory(p: Principal): Promise<Reading[]> {
  if (!canShareReports(p)) return [];
  const all: Reading[] = [];
  if (p.kind === 'account') {
    const pipe = db().pipeline();
    for (let i = 0; i < 7; i++) pipe.lrange(indexKey(p.account.id, Date.now() - i * day), 0, 49);
    const days = await pipe.exec<unknown[][]>();
    for (const raw of days.flat()) {
      const item = decode<Reading>(raw);
      if (item) all.push(item);
    }
  }
  const archive = await recentComparisonSources(p);
  const saved = archive.filter((r) => !all.some((s) => s.at === Date.parse(r.capturedAt))).slice(0, 10);
  for (let i = 0; i < saved.length; i += 2) {
    await Promise.all(
      saved.slice(i, i + 2).map(async (record) => {
        const report = await getComparisonSource(record.id, p);
        const item = report && reading(report);
        if (item) all.push(item);
      })
    );
  }
  const now = Date.now();
  return all
    .filter((r) => r.at <= now && r.at > now - 7 * day)
    .sort((a, b) => b.at - a.at)
    .slice(0, 50);
}
