import {classificationText,isSecondarySection,providerBody} from './websiteIdentity';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryEvidence} from './industryDecisionSchema';

export const academyId='visit_language_academy';
export const academyLabel='어학원·외국어 교육';
export const academyIdentity=/어학원|(?:외국어|영어(?:회화)?|일본어|중국어|토익|토플|오픽|아이엘츠|텝스|TOEIC|TOEFL|IELTS)\s*(?:전문\s*)?학원/iu;
export const enrollment=/^(?:빠른\s*|온라인\s*|바로\s*|강의\s*|강좌\s*|[0-9]{1,2}월\s*)?(?:수강\s*(?:신청|등록)|(?:강좌|강의)\s*신청)(?:\s*(?:하기|바로가기|[→↗>]+))?$/u;
const operations=/수강\s*(?:신청|등록|료|기간|상담)|강의\s*(?:검색|시간|요일|레벨|목록|평가)|(?:강의|수업|강좌)\s*시간표|개강|학사\s*일정|강사\s*(?:소개|라인업)|레벨\s*(?:테스트|진단)|배치\s*고사|현장\s*강의|정규반|입문반/u;
const exclude=/후기|평점|순위|비교|추천|모음|매물|입점|프랜차이즈\s*창업|마케팅|광고\s*대행|채용|솔루션|관리\s*시스템|홈페이지\s*제작|납품|고객사|포트폴리오|교재\s*(?:판매|쇼핑몰)|서점|폐원|운영\s*종료|대학원(?:\s|$)/u;
const topics:[string,RegExp][]=[
  ['토익',/토익(?!\s*스피킹)|\bTOEIC\b(?!\s*speaking)/i],['토익스피킹',/토익\s*스피킹|TOEIC\s*speaking/i],
  ['토플',/토플|\bTOEFL\b/i],['오픽',/오픽|\bOPIc\b/i],['아이엘츠',/아이엘츠|\bIELTS\b/i],
  ['텝스',/텝스|\bTEPS\b/i],['지텔프',/지텔프|G-TELP/i],['영어회화',/영어\s*회화/],
  ['중국어',/중국어/],['일본어',/일본어/],['GRE',/\bGRE\b/i],['SAT',/\bSAT\b/i],
];
type Page=Pick<ExtractedWebsiteData,'title'|'h1'|'description'|'bodyText'>&Partial<Pick<ExtractedWebsiteData,'h2'|'siteEditing'|'ctaButtons'>>;
const courseText=(v:string)=>classificationText(v.split(/\n+/).filter(t=>!/미개설|폐강|개설하지|운영하지|제공하지|수업\s*종료/.test(t)).join('\n'));
/** Prefer the subject of a course page over a global catalog in its description. */
export function academySubjects(data:Page){
  const heading=courseText([data.title,...data.h1].join('\n'));
  const focus=topics.filter(([,pattern])=>pattern.test(heading));
  if(focus.length)return focus.slice(0,8).map(([label])=>label);
  const description=courseText(data.description);
  const offered=courseText([...(data.h2||[]),...providerBody(data).slice(0,6000).split(/\n+/).filter(t=>operations.test(t)||/수업|강의|과정|강좌|수강생/.test(t))].join('\n'));
  return topics.filter(([,pattern])=>pattern.test(description)||pattern.test(offered))
    .sort((a,b)=>Number(b[1].test(offered))-Number(a[1].test(offered))).map(([label])=>label).slice(0,8);
}

// A school name, a subject and separate operating information must come from the
// submitted page. An enrollment CTA is evidence only when captured as a control.
export function academyEvidence(data:Page,url:string):IndustryEvidence[]|undefined {
  const heading=[data.title,...data.h1].join(' ');
  if(!academyIdentity.test(heading)||exclude.test(heading)||/학원(?:용|을 위한| 대상)|솔루션|마케팅\s*대행|입점\s*문의/.test(data.description))return;
  const rows:IndustryEvidence[]=[];
  function add(field:IndustryEvidence['field'],value:string){
    const text=value.replace(/\s+/g,' ').trim();
    if(!text||text.length>240||isSecondarySection('',text)||/@|https?:\/\/|0\d{1,2}[- ]\d{3,4}[- ]\d{4}|고객사|채용|모집공고|제휴|개인정보|등록번호|마감|접수종료/.test(text))return;
    if(!rows.some(r=>r.text===text))rows.push({field,text,url});
  }
  add('title',data.title);
  data.h1.slice(0,4).forEach(t=>add('heading',t));
  const identity=rows.find(r=>academyIdentity.test(classificationText(r.text)));
  if(!identity)return;
  add('description',data.description);
  (data.h2||[]).slice(0,20).forEach(t=>add('heading',t));
  for(const el of data.siteEditing?.elements||[]){
    if(el.kind==='cta'&&!isSecondarySection(el.heading,el.text,el.href)&&operations.test(el.text))add('action',el.text);
  }
  if(!data.siteEditing)data.ctaButtons?.forEach(t=>add('action',t));
  for(const t of providerBody(data).slice(0,8000).split(/\n+/).slice(0,320))add('body',t);
  const subjects=academySubjects(data);
  const subject=rows.find(r=>topics.some(([name,re])=>subjects.includes(name)&&re.test(courseText(r.text))));
  const operation=rows.find(r=>r!==identity&&r!==subject&&['body','heading','action'].includes(r.field)&&operations.test(courseText(r.text)));
  if(!subject||!operation)return;
  const support=rows.find(r=>r!==operation&&r!==subject&&r!==identity&&operations.test(courseText(r.text)));
  return [...new Set([identity,subject,operation,...(support?[support]:[])])];
}

/** A corporate footer address must not localize an entire campus network.
 * Only a list of locations in identity metadata counts, never unrelated footer text or reviews. */
export function multiCampusAcademy(title:string,description:string,url:string,campusMenu=false){
  const sites=/(?:강남역?|종로|신촌|건대|홍대|여의도|신림|잠실|구로|수원|분당|일산|평촌|인천|부평|대전|대구|부산대?|서면|광주|울산|서울|제주|경기|동성로|송도)/gu;
  const list=(text:string)=>text.split(/[,·ㆍ|/]/u).filter((v,_,all)=>all.length>1)
    .flatMap(v=>v.trim().match(sites)||[]);
  const multiple=(text:string)=>new Set(list(text)).size>=2;
  if(multiple(title)||/전국\s*(?:캠퍼스|지점)/u.test(title))return true;
  if(/(?:지점|캠퍼스|센터|[가-힣]{2,}점)(?:\s|$|[|·,])/u.test(title)||/(?:^|[?&/])(?:brancode|campus|branch|loc)(?:=|\/)/i.test(url))return false;
  return campusMenu||multiple(description)||/전국\s*(?:캠퍼스|지점)/u.test(description);
}

export function hasCampusOptions(options:string[]){
  return multiCampusAcademy('',options.filter(v=>/^[가-힣]{2,8}$/.test(v)).join(','),'');
}

export function academyKeywords(subjects:string[],text:string){
  const terms=subjects.flatMap(subject=>{
    const literal=topics.find(([name])=>name===subject)?.[1].exec(text)?.[0];
    return literal?[literal+' 학원']:[];
  });
  return [...terms,...(/외국어\s*학원/.test(text)?['외국어 학원']:[])];
}

// Compare operators, not domains. Some campuses have a second website with
// the same school name. Generic "토익학원" alone is never a brand.
export function academyBrand(title:string){
  const prefix=title.match(/([가-힣a-z0-9]{2,20})\s*어학원/i)?.[1]?.toLowerCase();
  return prefix&&!/^(?:영어|중국|일본|토익|토플|외국|전문|종합|강남|종로|대구)$/.test(prefix)?prefix:undefined;
}
