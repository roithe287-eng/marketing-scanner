import {actionText,isSitePrompt,productLabel} from './observedText';
import type {MarketingReport} from './reportSchema';
import {reportSiteLabel} from './reportReadingFocus';
import {sameSite} from './siteIdentity';
import {matchesReportPage} from './geoComparison';
import {pageActions, type PageAction} from './pageActions';
import {interfaceActions, type InterfaceAction} from './interfaceActions';
import {applicationTextReady, buildPlatformApplication} from './platformApplication';
import {shareText} from './briefText';
import {websiteDisplay} from './websiteDisplay';

type Check = PageAction | InterfaceAction | (Omit<PageAction, 'group'> & {group: 'HTML 기본 항목'});
const fields = {
  hero: {slot: 0, label: '대표 제목', source: '수집한 H1', key: 'heading'},
  intro: {slot: 1, label: '소개 문구', source: '본문에서 찾은 소개 후보', key: 'industry'},
  cta: {slot: 2, label: '행동 버튼', source: '목적이 비슷한 버튼 후보', key: 'labels'},
} as const;

export type LiveEdit = {
  slot: number;
  edit: [label: string, before: string, after: string, why: string, check: string];
  source: string;
};

function missingReport(report: MarketingReport) {
  const d = report.industryDecision, p = report.pageEvidence;
  if (d?.status === 'review' && d.reason === 'restricted')
    return '페이지 접근이 제한되어 원본과 수정안을 비교할 수 없어요. 공개 페이지 주소로 다시 진단해 주세요.';
  if (d?.status === 'review' && d.reason === 'redirected' ||
      p && !sameSite(p.finalUrl, report.url) && !sameSite(report.url, p.finalUrl))
    return '다른 사이트의 원문이 섞이지 않도록 비교를 보류했어요. 도착한 페이지 주소를 확인해 주세요.';
  if (!p) return '이 진단에는 저장된 페이지 원문이 없어요. 같은 주소로 다시 진단하면 원문과 수정안을 비교할 수 있습니다.';
  if (d && !matchesReportPage(report, d.sourceUrl))
    return '업종을 확인한 페이지와 이 보고서의 주소가 달라 비교를 보류했어요. 진단한 페이지 주소를 확인해 주세요.';
}

// Select excerpts only after the original capture and its navigation have been verified.
function capturedCopy(report:MarketingReport) {
  const page=report.pageEvidence!;
  const clean=(value:string)=>value.replace(/\s+/g,' ').trim();
  const excerpt=(value:string)=>Array.from(value).length>94?Array.from(value).slice(0,93).join('').trimEnd()+'…':value;
  const navigation=/^(?:홈|메인|메뉴|팝업레이어 알림|공지사항|메뉴 열기|바로가기|더보기|자세히 보기|로그인|회원가입|검색|닫기|본문 바로가기|홈페이지|마이페이지|개인정보처리방침|이용약관|home|more|menu|login|close|skip to content)$/i;
  const collect=(values:string[])=>Array.from(new Set(values.map(clean).filter(v=>v&&!isSitePrompt(v)&&!navigation.test(v)&&!/(?:https?:\/\/|[?&](?:key|token|code)=)/i.test(v))));
  const title=page.metadataTruncated?.title?'':collect([page.title])[0];
  const description=page.metadataTruncated?.description?'':collect([page.description])[0];
  const buttons=collect(page.ctaButtons);
  const actions=buttons.filter(s=>/예약|문의|상담|신청|구매|장바구니|견적|주문|상품|결제|접수|체험|다운로드|contact|book|shop|buy/i.test(actionText(s)));
  const sections=collect(page.h2).filter(v=>v!==title);
  const products=report.productContext?.status==='observed'
    ?collect(report.productContext.sources.filter(p=>sameSite(p.url,page.finalUrl)).map(p=>productLabel(p.name))):[];
  const sourceText=[title,description,...page.h1,...page.h2,page.bodyText].join(' ');
  const services=report.industryDecision?.status==='matched'
    ?collect(report.industryDecision.serviceSpecialties||[]).filter(term=>sourceText.includes(term)):[];
  const list=(values:string[])=>excerpt(values.slice(0,3).join(' · '));
  const notes:{label:string;text:string}[]=[];
  const add=(label:string,value?:string)=>{
    if(value&&!notes.some(note=>note.text===excerpt(value)))notes.push({label,text:excerpt(value)});
  };
  add('검색 제목',title);
  const names=products.slice(0,3).filter(t=>t.length<=94).reduce((a,b)=>!a?b:a.length+b.length+3<=94?a+' · '+b:a,'');
  if(names)add('자사 상품 원문',names);
  else if(services.length)add('원문에 나온 서비스',list(services));
  else if(sections.length)add('본문 소제목',list(sections));
  else add('검색 설명',description);
  add('수집한 버튼',list(actions.length?actions:buttons));
  if(notes.length<3)add('검색 설명',description);
  return {notes,title,description,buttons,sections,excerpt,list,headings:collect(page.h1)};
}

// Only frozen observations contribute to the meter. A draft is never a new crawl.
export function liveSector(report: MarketingReport) {
  const missing = missingReport(report);
  if (missing) return {missing} as const;
  const p = report.pageEvidence!, decision = report.industryDecision;
  const purpose = report.sitePurpose && matchesReportPage(report, report.sitePurpose.sourceUrl) ? report.sitePurpose : undefined;
  const scoped = {...report, sitePurpose: purpose};
  const application = buildPlatformApplication(scoped);
  if (!application.hasEvidence) return {missing: '요청한 페이지와 저장된 원문을 대조할 수 없어요. 주소를 확인하고 다시 진단해 주세요.'} as const;
  const copy=capturedCopy(scoped);
  const sector = decision ? decision.status === 'review' ? '업종 확인 필요' : decision.label : purpose?.label || '페이지 진단';
  const goal = purpose?.goal && purpose.goal.key !== 'unknown' ? purpose.goal : undefined;
  const review = report.evidenceReview && matchesReportPage(report, report.evidenceReview.sourceUrl) ? report.evidenceReview : undefined;
  // Both requested URL and classification must belong to this recorded navigation.
  // Run both checkers against its final page, including mobile subdomain redirects
  // in either direction. Keep the stored report and its source URLs unchanged.
  const captured = {
    url: p.finalUrl, pageEvidence: p, sitePurpose: purpose,
    industryDecision: decision && {...decision, sourceUrl: p.finalUrl},
  };
  const checks: Check[] = [...pageActions(captured), ...interfaceActions(captured)];
  // Older reports may have a verified HTML review but no recorded sector classification.
  // Never mix the narrower review into the page checks, which already cover some of its criteria.
  if (!checks.length && review) {
    for (const item of review.criteria) {
      checks.push({
        id: item.id, group: 'HTML 기본 항목', title: item.label, fact: item.evidence, action: item.rule,
        state: item.status === 'pass' ? 'seen' : item.status === 'review' ? 'manual' : 'check',
      });
    }
  }
  // Pair the measurement with its own page text. Keep counts, states and scores unchanged.
  const quotes:Record<string,string|undefined>={
    title:copy.title, description:copy.description, heading:copy.list(copy.headings),
    subheads:copy.list(copy.sections), labels:copy.list(copy.buttons),
  };
  for(const row of checks){
    const quote=Object.hasOwn(quotes,row.id)?quotes[row.id]:undefined;
    if(quote&&!row.fact.includes(quote))row.fact+=' · “'+copy.excerpt(quote)+'”';
  }
  const totals = {check: 0, seen: 0, manual: 0};
  for (const row of checks) totals[row.state]++;
  const rows: LiveEdit[] = [];
  for (const field of application.fields) {
    if (field.id === 'title' || field.id === 'description') continue;
    // A held classification supplies a generic CTA beside empty template slots.
    if (field.id === 'cta' && decision?.status === 'review' &&
        !applicationTextReady(report.exampleCopy.heroHeadline) && !applicationTextReady(report.exampleCopy.subHeadline)) continue;
    const {slot, label, source, key} = fields[field.id];
    const before = field.before.trim(), after = field.value.trim();
    if (!applicationTextReady(after) || before.replace(/\s+/g, ' ') === after.replace(/\s+/g, ' ')) continue;
    const match = checks.find(item => item.id === key);
    const reason = !before && field.id==='hero' && copy.title
      ? 'H1 원문 미확인 · 검색 제목과 첫 화면의 실제 문구를 대조하세요.'
      : !before ? label + ' 원문 미확인 · 화면에서 먼저 확인하세요.'
      : field.id === 'hero' && p.h1.length > 1 ? '여러 제목이 수집됐어요. 첫 화면에서 바꿀 제목 하나를 먼저 확인하세요.'
      : field.id === 'intro' ? '본문에서 찾은 문구입니다. 첫 화면과 대조하세요.'
      : match ? match.fact + ' · ' + match.action : field.check;
    const check=field.id==='hero'&&!before
      ?'첫 화면에 이미 제목이 있는지 확인한 뒤, 검증한 문구만 반영하세요.':field.check;
    rows.push({slot, source, edit: [label, before, after, reason, check]});
  }
  // A URL in the site's fallback label or CTA is displayed as a host only.
  const name = reportSiteLabel(report);
  const site = /^https?:\/\//i.test(name) || report.url.replace(/^https?:\/\//i, '').replace(/\/$/, '') === name ? new URL(p.finalUrl).hostname : name;
  const host = application.ctaUrl ? websiteDisplay(new URL(application.ctaUrl), p.title,site).host : '';
  const button = application.fields.find(field=>field.id==='cta')?.before.trim();
  return {
    site, button, observed:copy.notes,
    heading: [sector, goal && (goal.label + (goal.observed ? '' : ' 확인 필요'))].filter(Boolean).join(' · '),
    goal: goal?.label, host,
    score: review ? review.assessed ? {label: 'HTML 충족', value: review.passed + '/' + review.assessed} : undefined :
      !report.evidenceReview && Number.isFinite(report.diagnosis?.firstView) ? {label: '첫 화면 AI 참고', value: report.diagnosis.firstView + '점'} : undefined,
    checks, rows, totals,
  } as const;
}

export type LiveSector = Exclude<ReturnType<typeof liveSector>, {missing: string}>;

export function sectorBrief(rows: LiveEdit[], mask: number) {
  return rows.filter((_, i) => mask & (1 << i)).map(({edit: [label, before, after, , check]}) =>
    [label + ' 수정 검토', '현재 · ' + (shareText(before) || '원문 확인 필요'), '제안 · ' + shareText(after), shareText(check)].join('\n')
  ).join('\n\n');
}
