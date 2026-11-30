import assert from 'node:assert/strict';
import {extractWebsite} from '../lib/extractWebsite';
import {analyzeMarketing} from '../lib/analyzeMarketing';
import {finalizeReportEvidence} from '../lib/evidenceReview';
import {MarketingReportSchema} from '../lib/reportSchema';
import {capturePageEvidence} from '../lib/pageEvidence';
import {collectSiteDiagnostics} from '../lib/collectSiteDiagnostics';
import {collectBusinessDocuments} from '../lib/businessResearch';
import {industryDocuments} from '../lib/industrySourceScope';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose,isNonCommerce} from '../lib/websitePurpose';
import {buildServiceStrategy} from '../lib/serviceStrategy';
import {withBudget} from '../lib/runtime/budget';

async function verify() {
  assert.equal(process.env.VERCEL_ENV, 'preview');
  const target = 'https://gamjauhak.com/';
  await withBudget(104_000, async () => {
    const page = await withBudget(14_000, () => extractWebsite(target));
    assert.match(page.title, /감자유학/);
    const [diagnostics, docs] = await Promise.all([
      collectSiteDiagnostics(page.finalUrl,{seed:page.diagnosticSeed,robots:page.seoEvidence?.robots,budgetMs:6000}),
      collectBusinessDocuments(page.finalUrl,{seed:page.businessDocuments?.[0],links:page.businessLinks,robots:page.seoEvidence?.robots,nonCommerce:isNonCommerce(analyzeWebsitePurpose(page)),budgetMs:6000})
    ]);
    page.businessDocuments = industryDocuments(page.finalUrl,[...docs,...diagnostics.pages.flatMap(p=>!p.noindex&&p.businessDocument?[p.businessDocument]:[])]).filter((d,i,rows)=>rows.findIndex(row=>row.url===d.url)===i).slice(0,9);
    page.industryDecision = reviewIndustry(page);
    const report = await analyzeMarketing(page);
    const final = MarketingReportSchema.parse(finalizeReportEvidence({...report,url:target,pageEvidence:capturePageEvidence(page),industryDecision:page.industryDecision,siteDiagnostics:diagnostics,serviceStrategy:buildServiceStrategy(page)},page));
    assert.equal(final.checklist?.length,12);
    assert.equal(Object.keys(final.diagnosis).length,8);
    assert.ok(final.criticalIssues.length || final.quickWinsDetailed?.length);
    console.log('Live diagnosis validated: Korean page, 8 scored axes and 12 evidence checks.');
  });
}
verify().catch(error=>{ console.error('Live diagnosis check failed',error.name, error.status, error instanceof assert.AssertionError ? error.message : 'See diagnostic stage'); process.exitCode=1; });