import {actionText,isSitePrompt,productLabel} from './observedText';
import {shareText} from './briefText';
import {sameSite} from './siteIdentity';
import {editingEvidence} from './siteGuidebook';
import {isBoilerplateSource,type SourceLibrary} from './reportContent';
import type {MarketingReport} from './reportSchema';
import type {ReportInsights} from './reportInsights';
import {safeHttpUrl} from './citationMeasurement';

export type CompanyRow={label:string;values:{text:string;href?:string;sourceId?:string}[]};
const clean=(s:string|undefined)=>(s||'').replace(/\s+/g,' ').trim();
const noise=/^(?:로그인|회원가입|장바구니 비우기|검색|닫기|자세히 보기|바로가기|메뉴|이전|다음|홈으로|untitled|loading|access denied|403|404|error|상품 선택|옵션 선택)$|쿠키 설정|개인정보처리|무단 전재|사업자등록번호/i;
const signature=(s:string)=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase();

// Report copy and external comparison data are deliberately excluded from this list.
export function companyRows(report:MarketingReport,sources:SourceLibrary,site:string){
 const page=editingEvidence(report);
 if(!page||!sameSite(page.finalUrl,report.url)||!sameSite(page.finalUrl,sources.pageUrl)||
    (report.industryDecision?.status==='review'&&['restricted','redirected'].includes(report.industryDecision.reason)))return [];
 const rows:CompanyRow[]=[];
 const seen=new Set([signature(site)]);
 const add=(label:string,candidates:CompanyRow['values'],limit=1,maxLength=120)=>{
   const values:CompanyRow['values']=[];
   for(const candidate of candidates){
     const text=clean(candidate.text),key=signature(text);
     if(shareText(text)!==text||text.length<2||text.length>maxLength||noise.test(text)||isSitePrompt(text)||seen.has(key))continue;
     seen.add(key);values.push({...candidate,text});
     if(values.length===limit)break;
   }
   if(values.length)rows.push({label,values});
 };
 const pool=sources.groups.filter(g=>g.sourceUrl===sources.pageUrl&&!g.truncated&&!isBoilerplateSource(g));
 if(!page.metadataTruncated?.description)add('홈페이지 소개',[{text:page.description}],1,175);
 const products=report.productContext?.status==='observed'?report.productContext.sources: [];
 add('확인한 상품',products.flatMap(p=>{
   const href=safeHttpUrl(p.url),name=productLabel(p.name);
   return href&&sameSite(page.finalUrl,href)&&!/[?&](?:token|key|password|auth|code|signature)=/i.test(href)&&!/^옵션|^선택해/.test(name)?[{text:name,href}]:[];
 }),3,64);
 const groups=(kind:'heading'|'cta'|'text')=>pool.filter(g=>g.kinds.includes(kind)).map(g=>({text:g.text,sourceId:g.id}));
 if(!rows.some(row=>row.label==='확인한 상품'))add('페이지 주요 문구',groups('heading'),3,64);
 if(!rows.length)add('본문에서 확인한 문구',groups('text').filter(g=>g.text.length>=14),1,150);
 add('버튼 문구',groups('cta').filter(g=>/구매|신청|상담|문의|견적|예약|장바구니|접수|보러|주문|방문|체험|제품|상품|매장|상세|contact|shop|buy|book/i.test(actionText(g.text))),3,42);
 return rows;
}

export function reportNotes(report:MarketingReport,data:ReportInsights,site:string,task?:string){
 const page=editingEvidence(report);
 const title=page?.title&&!page.metadataTruncated?.title&&sameSite(page.finalUrl,report.url)&&shareText(page.title)===page.title&&page.title.length<=140?clean(page.title):'';
 const summary=data.reviewSummary;
 const primary=task?.replace(/^H1$/i,'첫 화면 대표 제목(H1)').replace(/^CTA$/i,'문의·구매 등 행동 버튼(CTA)');
 const names=[...new Set(data.messageRows.filter(r=>!r.isOwn&&r.available&&!r.collectionFailed).map(r=>clean(r.name)).filter(Boolean))];
 return {
  overview:primary?site+' · '+primary+' 우선 점검':site+' · 홈페이지에서 확인한 내용',
  geo:summary.verified?(site+' · OpenAI 답변 '+summary.verified+'건 확인 · 브랜드 언급 '+summary.brandMentioned+'건'+(summary.unknownMention?' · 언급 여부 미확인 '+summary.unknownMention+'건':'')):(data.questions[0]?.question?'확인 질문 · '+data.questions[0].question:site+' · AI 답변과 연결 출처'),
  search:title?'수집한 제목 · '+title:site+' · 페이지 문구와 검색 설정',
  competition:names.length?[site,...names.slice(0,3)].join(' · ')+(names.length>3?' 외 '+(names.length-3)+'곳':''):site+' · 비교 후보와 수집 범위',
  actions:report.criticalIssues[0]?.title?('주요 검토 항목 · '+report.criticalIssues[0].title):site+' · 담당자별 작업과 완료 기준',
 };
}
