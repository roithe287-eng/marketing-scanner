import type { MarketingReport } from './reportSchema';
import { canonicalPage } from './geoComparison';
import { sameSite } from './siteIdentity';
import { diagnosisAxes } from './diagnosisVisuals';
import { groupReadings, type Reading } from './lab';

// Accept only the vetted candidates from reportForPresentation. A partial crawl is not a comparison score.
export function reportCandidates(report: MarketingReport) {
  const urls: string[] = [];
  for (const row of report.competitorAnalysis?.competitors ?? []) {
    const href = canonicalPage(row.finalUrl || row.link);
    if (!href || row.fetchError || !(row.metaTitle || row.h1 || row.metaDescription || row.ctaTexts?.length))
      continue;
    if (
      [report.url, report.pageEvidence?.finalUrl, ...urls].some(
        (u) => u && (u === href || sameSite(u, href) || sameSite(href, u)),
      )
    )
      continue;
    urls.push(href);
    if (urls.length === 2) break;
  }
  return urls;
}

// The server groups by requested URL, destination and scoring method. Never default to another report
// (including a different page on the same domain) when this capture isn't present in the history.
export async function reportHistory(rows: Reading[], report: MarketingReport) {
  const page = report.pageEvidence;
  const url = canonicalPage(report.url),
    final = page && canonicalPage(page.finalUrl);
  if (!page || !url || !final || !report.diagnosisMethod || canonicalPage(page.requestedUrl) !== url)
    return [];
  const at = Date.parse(page.capturedAt);
  if (!Number.isFinite(at) || !globalThis.crypto?.subtle) return [];
  // Mirror reading() without sending the report's URL, query or redirect to another endpoint.
  const input = new TextEncoder().encode(JSON.stringify([url, final, report.diagnosisMethod]));
  const bytes = await crypto.subtle.digest('SHA-256', input);
  const key = Array.from(new Uint8Array(bytes).slice(0, 12), (n) => n.toString(16).padStart(2, '0')).join('');
  const group = groupReadings(rows.filter((r) => r.group === key && r.at <= at))[0];
  const last = group?.at(-1);
  if (
    !last ||
    last.at !== at ||
    last.total !== report.overallScore ||
    !diagnosisAxes.every((a) => last.scores[a.key] === report.diagnosis[a.key])
  )
    return [];
  return group;
}
