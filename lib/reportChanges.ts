import {pageActions} from './pageActions';
import type {EventRow} from './studio';
import {interfaceActions} from './interfaceActions';
import { buildDiagnosisComparison, createDiagnosisBaseline } from './diagnosisComparison';
import { canonicalPage } from './geoComparison';
import { growthPageEvidence } from './growthPlan';
import { metadataCoverage } from './metadataCoverage';
import type { MarketingReport } from './reportSchema';

export type PageIdentity = { url: string; finalUrl: string; capturedAt: string };
export type ChangeChoice = { id: string; capturedAt: string; expiresAt: number };

export function pageIdentity(report: MarketingReport): PageIdentity | null {
  const p = growthPageEvidence(report);
  if (!p || !Number.isFinite(Date.parse(p.capturedAt))) return null;
  const url = canonicalPage(report.url), finalUrl = canonicalPage(p.finalUrl);
  return url && finalUrl ? {url, finalUrl, capturedAt:p.capturedAt} : null;
}

export function isEarlierPage(previous: MarketingReport, current: PageIdentity, now = Date.now()) {
  const before = pageIdentity(previous);
  return !!before && !!previous.sharedRetention && previous.sharedRetention.expiresAt > now &&
    before.url === canonicalPage(current.url) && before.finalUrl === canonicalPage(current.finalUrl) &&
    Date.parse(before.capturedAt) < Date.parse(current.capturedAt);
}

function observedFields(report: MarketingReport) {
  const page = growthPageEvidence(report);
  return {
    '대표 제목': page?.h1.join('\n').trim() || '',
    '검색 제목': page?.title?.trim() || '',
    '검색 설명': page?.description?.trim() || '',
    '버튼 문구': page?.ctaButtons.join('\n').trim() || '',
  };
}

// A narrow, transient projection. Do not attach this to a report or pass it to any export path.
export function previousSnapshot(previous: MarketingReport) {
  const retention = previous.sharedRetention;
  if (!retention || !pageIdentity(previous)) throw new Error('Missing dated evidence');
  const baseline = createDiagnosisBaseline(previous, retention.reportId);
  const p = previous.pageEvidence!;
  const partial = metadataCoverage(p.title,p.description,p.metadataTruncated);
  return {
    assessed:(previous.evidenceReview?.assessed??0)>0,
    proposed:{hero:previous.exampleCopy.heroHeadline.length<=400?previous.exampleCopy.heroHeadline:'',cta:previous.exampleCopy.ctaText.length<=160?previous.exampleCopy.ctaText:''},
    interfaceChecks:[...interfaceActions(previous),...pageActions(previous).filter(r=>r.group!=='업종별 비교')].map(({id,state})=>({id,state})),
    expiresAt: retention.expiresAt, fields: observedFields(previous), partial,
    baseline: {...baseline, checks:baseline.checks.map(c => ({...c, evidence:''}))},
  };
}
export type PreviousSnapshot = ReturnType<typeof previousSnapshot> & {events?:EventRow[]};

export function compareSnapshot(current: MarketingReport, previous: PreviousSnapshot, now = Date.now()) {
  const identity = pageIdentity(current);
  if (!identity || !(previous.expiresAt > now) || previous.expiresAt !== previous.baseline.expiresAt ||
      (current.sharedRetention && current.sharedRetention.expiresAt <= now) ||
      !previous.baseline.finalUrl || canonicalPage(previous.baseline.finalUrl) !== identity.finalUrl ||
      current.sharedRetention?.reportId === previous.baseline.reportId) return null;
  const result = buildDiagnosisComparison({...current, diagnosisBaseline:previous.baseline});
  if (!result || result.blocked || !result.timeKnown) return null;
  const afterFields = observedFields(current);
  const p = current.pageEvidence!;
  const partial = metadataCoverage(p.title,p.description,p.metadataTruncated);
  const fields = (Object.keys(afterFields) as (keyof typeof afterFields)[]).map(label => {
    const before = previous.fields[label], after = afterFields[label];
    const incomplete = (label === '검색 제목' && (partial.title || previous.partial.title)) ||
      (label === '검색 설명' && (partial.description || previous.partial.description));
    const changed = before && after && !incomplete ? before.replace(/\s+/g,' ') !== after.replace(/\s+/g,' ') : undefined;
    return {label, before, after, state:changed === undefined ? '확인 필요' : changed ? '문구 변경' : '동일'};
  });
  // Keep only IDs and states from the previous page. A missing observation cannot
  // resolve a finding, nor can two different diagnostic methods be compared.
  const prior=new Map((previous.interfaceChecks??[]).map(v=>[v.id,v.state]));
  const screen=result.methodMatched?[...interfaceActions(current),...pageActions(current).filter(r=>r.group!=='업종별 비교')].flatMap(row=>{
    const before=prior.get(row.id);
    if(!before||before==='manual'||row.state==='manual'||(before==='seen'&&row.state==='seen'))return [];
    const group=row.state==='seen'?'resolved':before==='seen'?'new':'kept';
    return [{id:row.id,title:row.title,group,action:row.action}];
  }):[];
  const showScores=result.methodMatched && previous.assessed && (current.evidenceReview?.assessed??0)>0;
  const axes=showScores ? result.axes : [];
  const norm=(v:string)=>v.trim().replace(/\s+/g,' ');
  const applied=([['대표 제목','hero',p.h1],['버튼 문구','cta',p.ctaButtons]] as const).map(([label,key,values])=>{
    const proposal=norm(previous.proposed?.[key]||'');
    const was=previous.fields[label].split('\n').map(norm);
    const now=values.map(norm).filter(Boolean);
    const state=!result.methodMatched||!proposal||/\[|미확인/.test(proposal)||!now.length?'확인 보류':
      now.includes(proposal)?was.includes(proposal)?'기존 문구 유지':'제안 문구 확인':'일치 문구 미확인';
    return {label,proposal,state};
  });
  return {fields, axes, items:result.items, methodMatched:result.methodMatched,screen,applied};
}

/** A single title can only be checked against an unambiguous proposed edit.
 * Do not infer that a page was updated from another AI measurement. */
export function verifyHeadline(before:string, proposal:string, observed:string, methodMatched:boolean){
  const clean=(v:string)=>v.normalize('NFKC').replace(/\s+/g,' ').trim();
  const [old,target,current]=[before,proposal,observed].map(clean);
  if(!methodMatched||!target||!current||/[\[\]]|미확인/.test(target)||
     [before,observed].some(v=>/[\r\n]/.test(v.trim())||v.length>=500))return '판정 보류';
  if(!old)return current===target?'현재 제안과 일치 · 이전 상태 미확인':'판정 보류';
  if(old===current)return '미변경';
  return current===target?'제안대로 변경':'다른 문구로 변경';
}
