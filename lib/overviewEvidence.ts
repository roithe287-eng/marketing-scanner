import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {visitorProfiles} from './visitorProfiles';
import {companyFields} from './companyFields';
import {isEditorialPage} from './pageRole';
import {isExcludedOffering} from './websiteIdentity';
import {sameSite} from './siteIdentity';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'h1'|'bodyText'>&
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'communityContext'|'schemaTypes'|'productContext'|'productDiscovery'>>;
type Match=Extract<IndustryDecision,{status:'matched'}>;
type Rule=[string,RegExp,RegExp[],number?];

const blocked=/access denied|permission to view|captcha|website (?:is temporarily unavailable|will be back soon)|verify (?:you are|you're) human|접근이 제한|페이지를 찾을 수|서비스 점검|공사중|사이트 준비중|販売終了/i;
const indirect=/제작사례|구축사례|도입사례|우수사례|고객사|납품처|대행업체|경쟁사|취급하지|생산하지|제공하지|운영종료|서비스종료|사업종료|이용후기|매각완료|for clients|customer stories|case stud(?:y|ies)|our clients|partners only|no longer|discontinued|does not (?:sell|offer|provide)|formerly offered|third.part(y|ies)|we help you sell/i;
const denied=/공지사항|기사제보|채용공고 보기|후기모음|뉴스룸|기업뉴스|수상소식|개인정보|사업자등록번호|이메일|copyright|privacy|\bcookies?\b|subscribe to|terms (?:of use|and conditions)|press release|job openings|careers at|customer testimonials|https?:|@|\d{3}[-. ]\d{3,4}[-. ]\d{4}/i;
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const distinct=(a:IndustryEvidence,b:IndustryEvidence)=>{
 const x=key(a.text),y=key(b.text);
 return !x.includes(y)&&!y.includes(x);
};
const profiles=[...visitorProfiles,...companyFields];
function match(id:string,sourceUrl:string,evidence:IndustryEvidence[]):Match|undefined{
 const profile=profiles.find(v=>v.id===id);
 if(evidence.length<3||new Set(evidence.slice(0,4).map(v=>key(v.text))).size!==Math.min(4,evidence.length))return;
 if(id==='legal')return {status:'matched',category:'legal',label:'법무법인·법률 서비스',sourceUrl,evidence:evidence.slice(0,4)};
 if(!profile)return;
 return {status:'matched',category:profile.category,label:profile.label,sourceUrl,evidence:evidence.slice(0,4)};
}

// Each expression describes a different activity. One headline or menu item
// may satisfy at most one part of a rule, even if the header is repeated.
const commercial:Rule[]=[
 ['legal',/\blaw firm\b|attorneys at law|solicitors|법무법인|법률사무소/i,
   [/^(?:개인회생(?:\s*[·•/⋅]\s*파산)?|개인파산|형사변호|민사소송|이혼소송|가사소송|상속분쟁)$/, /^(?:빠른\s*상담|법률\s*상담|상담\s*신청|변호사\s*상담|상담\s*예약)$/,
    /practice areas|our practices|our expertise|services and industries|업무분야/i,/^(?:antitrust|intellectual property|competition law|banking law)$/i,/our (?:lawyers|attorneys|people)|find (?:a |an )?(?:lawyer|attorney)|lawyer search|professional search|구성원 검색|변호사 소개/i,/litigation|arbitration|corporate law|mergers (?:&|and) acquisitions|dispute resolution|지식재산권|국제중재/i]],
 ['visit_job',/채용.{0,12}플랫폼|기업\s*정보\s*플랫폼|구직\s*플랫폼|취업검색|job match|reviews, salaries|find (?:your next |a )?jobs?|job search|career platform/i,
   [/채용\s*공고|채용정보|공채\s*캘린더|search jobs|job alerts|job matches/i,/이력서|지원\s*현황|기업\s*회원|구인등록|resum[eé]|post a job/i,/연봉|기업\s*리뷰|면접\s*후기|salary|salaries|company reviews|research companies|기업리뷰/i]],
 ['visit_university',/school of (?:public|policy|management|business|economics)|graduate school|대학원/i,
   [/^admissions?$|지원자격|입학전형/i,/academic calendar|master['’]?s|doctoral|undergraduate|학사일정|석사과정/i,/tuition|financial aid|장학금|등록금/i]],
 ['visit_course',/learn online|learning platform|online (?:tech |IT )?(?:learning|courses|classes|education|training)|learn (?:to code|data|programming)|digital courses|온라인\s*강의|온라인\s*교육/i,
   [/browse (?:all )?courses|course (?:catalog|library)|view (?:all )?courses|all courses|courses|popular (?:classes|courses)|강의목록|강좌검색/i,/instructors?|certific(?:ate|ation)|lessons?|tutorials?|hands.on (?:labs|projects)|skill assessments|mentors|nanodegree|bite.sized lessons|강사진|수료증/i,/get started|start learning|enroll|courses? (?:in|for)|learning paths?|free trial|subscribe|pricing|view plans|수강신청/i]],
 ['visit_stay',/hotels?|resorts?|accommodation|호텔|리조트/i,
   [/rooms?\s*(?:&|and)\s*guests?|guest rooms?|check.in|room types?|hotel rooms?|rooms & suites|my (?:booking|reservation)|객실유형|객실안내/i,/find (?:a |your )?hotels?|book (?:now|a room|your stay|direct)|hotel deals|reservations?|숙박 예약/i,/nightly rate|hotel brands|hotels in|meeting rooms|hotel offers|offers & packages|member rates|hotel destinations|top destinations|예약확인/i]],
 ['corp_cargo',/logistics|express shipping|mailing and shipping|container shipping|express delivery|freight|parcel delivery|ship parcels|print postage|배송\s*서비스|택배\s*서비스/i,
   [/track & trace|^track$|shipment tracking|track (?:a |your )?(?:parcel|package|shipment|container)|^tracking$|화물추적|배송조회/i,/shipping rates?|find a rate|shipping guide|schedules?|^price$|postage|ship freight|parcel|international shipping|운임조회|선박\s*스케줄/i,/^book$|ship (?:now|online|internationally)|send a package|schedule a pickup|shipping services|warehousing|supply chain|customs clearance| 해상운송/i]],
 ['corp_machines',/construction equipment|industrial machinery|heavy equipment|industrial equipment|specialized equipment|industrial automation|material handling|장비, 부품|공급망 자동화|건설기계|산업기계/i,
   [/machines? (?:are|for)|heavy equipment|cranes?|machinery|excavators?|loaders?|중고 장비|컨베이어|굴삭기|물류 자동화|industrial robots?|forklifts?|굴착기|지게차/i,/equipment.*(?:parts|service)|spare parts|used equipment|parts and service|parts & service|service parts|부품 구매|유지\s*보수|창고관리|자재처리|보관 및 회수 시스템|자동화 창고|분류 시스템/i,/dealer (?:network|locator)|find a dealer|dealer\b|대리점찾기/i]],
 ['corp_chipgear',/semiconductor (?:equipment|manufacturing|process|industry|production|lithography|test)|process control.{0,60}inspection|반도체\s*(?:제조장비|장비)/i,
   [/wafer|lithography|photomask|silicon wafers|memory test|precision power|웨이퍼/i,/etch|metrology|deposition|inspection|patterning|process control|analog test|semiconductor test|노광장비/i,/equipment|tools|systems?|machines?|장비/i]],
 ['corp_chip',/semiconductor|microchips?|microcontroller|integrated circuits|memory chips?|chip design|반도체\s*소자/i,
   [/microcontrollers?|microprocessors?|analog (?:devices|products)|processors?|memory|SRAM|^regulators$|DRAM|NAND|메모리/i,/power (?:management|devices|modules)|amplifiers?|sensors?|wireless|embedded|connectivity|storage|SSD|저장장치/i,/integrated circuits|transistors?|diodes?|MOSFET|converters?|\bICs?\b|silicon carbide|반도체소자/i]],
 ['corp_elevator',/elevators?|escalators?|승강기|엘리베이터/i,
   [/elevators?|리프트/i,/escalators?|moving walks|에스컬레이터/i,/maintenance|modernization|installation|유지관리/i]],
 ['corp_rubber',/\btyres?\b|\btires?\b|타이어/i,
   [/tire finder|find (?:your |a )?(?:tire|tyre)|tire sizes?|tyre sizes?|shop by vehicle|타이어찾기/i,/winter tires?|all.season|all.terrain|summer tyres?|승용차용|사계절/i,/tire care|tire warranty|tire dealers?|tire pressure|공기압/i]],
 ['visit_vehicle',/vehicles|automobiles|automotive|cars?,|electric (?:cars?|vehicles?)|SUVs?|hybrid|승용차|자동차|전기차/i,
   [/SUVs?\b|hybrids?|sedans?|hatchbacks?|승용차|세단/i,/build (?:and|&) price|build your|test drive|configure|시승신청|견적내기/i,/find (?:a |your )?dealer|locate (?:a )?dealer|dealership|dealer locator|전시장/i]],
];
const publicRules:Rule[]=[
 ['visit_civic',/government|commonwealth|(?:city|county|borough|district|metropolitan|regional|town|unitary|municipal|local) council|\bcouncil\b|city hall|county government|(?:official|state) portal|municipality of|state government|국민\s*민원|공공\s*서비스|시청|군청|구청|특별자치시|(?:^|\s)city$|city (?:of|and county)|county of|state of|official (?:website|portal)|\.gov\b/i,
   [/vital (?:and |& )?(?:public )?records|birth certificate|marriage licen[cs]e|get (?:a birth|married)|결혼신고|출생신고|가족관계|주민등록/i,/parking (?:ticket|violation|complaint)|(?:pay|file) (?:a |your )?(?:bill|fine|tax)|\b(?:property |business |council |income )?tax(?:es)?\b|fines & fees|water (?:and sewer )?bills?|재산세|지방세|주정차|세금납부/i,/citizenship|immigration|public benefits|government benefits|public health|health (?:&|and) (?:social|human)|passports|visas and migration|health and wellbeing|community services|adult social care|children and families|사회복지|기초생활|복지지원|민원신청|전자민원/i,/driving(?: and|,)|driver services|vehicle registration|parking and travel|roads and transport|driver.s licen[cs]e|transportation|public transport|driving licence|highways and transport|streets and parking|parking permits|(?:building |get )?permits?|license search|business licenses?\b|교통행정|교통정보|건축허가/i,/\bhousing\b|housing assistance/i,/bin collections?|waste (?:collection|and recycling)|recycling (?:and|&)|rubbish and recycling|trash collection|garbage (?:collection|and recycling)/i,/council (?:meetings?|minutes)|public meetings?|planning applications?|planning and building|apply for planning|building control|council and democracy|council services|councillors|council meetings|planning permission|planning and development|planning and environment/i,/register to vote|elections and local government|voter registration|voter information|elections and voting|voting and elections|polling place/i,/agency directory|agencies & departments|state departments|find an agency|city departments|government departments|departments and agencies|city council|local government|municipal services|state services|agency listing|agencies and departments|your government|government agencies|^departments$|^agencies$|state agencies|(?:find|search) services|services (?:directory|and information)|government services|조직도|행정복지센터/i]],
 ['visit_policy',/government|정책정보|정부대표|공공정책/i,
   [/ministries and agencies|government directory|directorates|government ministers|government agency directory|정부조직|정부부처/i,/government policies|policy documents|publications|consultations|policy statements|정책자료|정책브리핑/i,/prime minister|first minister|cabinet office|national polic(?:y|ies)|^national (?:day rally|budget)|^federal budget$|국무회의|정책소식/i]],
 ['visit_library',/library|national archives|도서관|기록원/i,
   [/reading rooms?|research (?:guides|our records)|library card|열람실|소장자료/i,/digital collections?|catalog(?:ue)? search|search (?:our|the) (?:catalog|collections)|archives catalog|기록물검색|자료검색/i,/borrow|lending|researchers|archivists|대출|원문보기/i]],
 ['visit_exhibit',/museum|art gallery|gallery of art|national gallery|미술관|박물관|과학관/i,
   [/special exhibitions?|current exhibitions?|exhibitions? (?:&|and|on)|^exhibitions?$|^on view|exhibits|exhibitions and events|what.s on|전시안내|기획전|상설전시|특별전시/i,/plan (?:a|your) visit|opening hours|admission|book tickets|tickets and visitor|visit us|buy tickets|get tickets|pricing & hours|ticket prices|hours and admission|hours & admission|hours and directions|plan your day|opening times|관람시간|관람안내|관람예약/i,/permanent collection|our collection|collection highlights|artworks|galleries|our exhibitions|explore the collection|museum collection|^collections?$|collection online|search the collection|소장품|소장자료/i]],
];
// A ministry domain or a disclosure menu alone cannot determine an institution’s work.
const institutions:Rule[]=visitorProfiles.filter(v=>v.id.startsWith('visit_institution_')&&!v.id.startsWith('visit_institution_kr_'))
 .map(v=>[v.id,v.identity,v.details,v.id==='visit_institution_policydata'?3:2]);
const municipality:Rule=['visit_civic',/[가-힣]{2,14}(?:특별자치도|특별자치시|시청|군청|구청|광역시|시|군|구)(?:청|청장|청홈페이지|[\s:|>ㆍ·,｜]|$)/,
 [/민원\s*(?:처리|편람|서식|발급|신청|상담|접수|실안내|사무)|무인민원|전자민원/,
 /주민등록|가족관계|여권(?:민원|신청|발급|안내)|출생신고|전입신고/,
 /재산세|지방세|자동차세|세무민원|취득세/,
 /주정차|차량\s*등록|자동차등록|건축민원|건축허가|교통정보|대중교통/,
 /복지포털|기초생활|보육지원|주민자치센터|행정복지센터/]];
const campus:Rule=['visit_university',/대학교|종합대학|과학기술원|\buniversity\b|institute of technology|\bcollege\b/i,
 [/학부(?:과정|입학)?|학사관리|학사공지|^학과(?:소개|안내)?$|학사(?:일정|안내|정보)|undergraduate|bachelor.s degree/i,
 /일반대학원|대학원|postgraduate|graduate (?:studies|programs|school|courses)|masters? degrees?/i,
 /입학(?:처|안내|정보)|입시요강|모집요강|입시안내|신입생|수시모집|정시모집|admissions?|how to apply/i,
 /등록금|장학금|tuition|financial aid|scholarships?|fees and funding/i,
 /학과소개|단과대학|대학소개|faculties|faculties and schools|academic departments|schools and colleges/i]];

const sectors=[
 /^(?:철강|철강사업|금속|철강[ ·/]+물류|steel|metals?(?: & minerals?)?(?: company| division)?)$/i,
 /^(?:석유화학|화학|화학사업|에너지|신재생에너지|chemicals?(?: division| company)?|materials|basic materials|energy(?: & chemicals)?(?: division| company)?)$/i,
 /^(?:자동차|모빌리티|차량|자동차부품|mobility|automotive(?: division| company)?|transportation)$/i,
 /^(?:식품|식품사업|농업|food(?: & agri business)?(?: company| division)?|foods? & beverages?|food industry|foods?|consumer products|retail|selective retailing)$/i,
 /^(?:금융|금융사업|보험|금융서비스|finance|financial services|insurance|real estate)$/i,
 /^(?:건설|인프라|산업 기술|기계|건설장비|machinery(?: company)?|construction|infrastructure|industrial technology|engineering|construction machinery|machinery & infrastructure)$/i,
 /^(?:엔터테인먼트|엔터테인먼트사업|엔터테인먼트 및 미디어|entertainment|music|pictures|game & network services)$/i,
 /^(?:electronics|consumer electronics|technology|technology solutions|electrical products|electronic components|telecommunications)$/i,
 /^(?:항공우주|항공우주사업|aerospace(?: and transportation systems)?|aviation)$/i,
 /^(?:광산기계|mining|earthmoving|mining equipment)$/i,
 /^(?:냉동공조|refrigeration and freezing|heating and cooling)$/i,
 /^(?:의약바이오사업|바이오|헬스케어|헬스케어사업|life sciences|healthcare|health care|pharmaceuticals)$/i,
];

export function overviewEvidence(d:Input):Match|undefined {
 const url=d.finalUrl||d.url;
 if(!sameSite(d.url,url)||url.length>4000||d.collectionNotice||d.communityContext||isEditorialPage(d))return;
 const u=new URL(url);
 if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.pathname.split('/').filter(Boolean).length>3&&!/\/(?:home|index|main)(?:\.(?:html?|aspx?|jsp|do))?$/i.test(u.pathname)||
    /\/(?:press|news|blog|reviews?|showcase|portfolio|customers?|jobs?|careers?|case-studies|article|search|boards?|newsroom|partners?)(?:[/.\-_]|$)/i.test(u.pathname)||
    [...u.searchParams.keys()].some(k=>!/^(?:utm_\w+|lang|locale|hl|gclid|redirected_from|r)$/i.test(k)))return;
 const raw=[d.title,d.description,...d.h1.slice(0,4)].join(' ');
 // A provider can address its own clients. Do not use that sentence as
 // evidence, and require an explicit practice identity on the title itself.
 const scope=/\blaw firm\b/i.test(d.title)?raw.replace(/\bour clients\b/gi,''):raw;
 if(blocked.test(raw+' '+d.bodyText.slice(0,240))||indirect.test(scope)||isExcludedOffering(raw)||
   /news magazine|recruitment agency|consulting for|comparison of|price comparison|web design|website design|마케팅 대행|웹사이트 제작|대학병원|인근 호텔|홍보대행|납품 실적|기사제보/i.test(raw))return;
 const rows:IndustryEvidence[]=[],seen=new Set<string>();
 function add(field:IndustryEvidence['field'],s:string){
  const text=s.trim().replace(/\s+/g,' '),id=key(text);
  if(id.length<2||text.length>230||denied.test(text)||isExcludedOffering(text)||/[<{}]|>(?!\s)/.test(text)||indirect.test(text)||seen.has(id))return;
  seen.add(id);rows.push({field,text,url});
 }
 add('title',d.title);d.h1.slice(0,4).forEach(s=>add('heading',s));const description=d.description||'';
 // A long introductory sentence can still supply a complete first clause.
 // Keep a contiguous, word-bounded excerpt only if no exclusion was present.
 if(description.length>230&&!denied.test(description)&&!indirect.test(description)&&!isExcludedOffering(description)){
   const end=description.slice(0,225).lastIndexOf(' ');
   if(end>=60)add('description',description.slice(0,end));
 }else add('description',description);
 const heads=rows.slice();
 if(!heads.length)return;
 let ignore=false;
 for(const part of d.bodyText.slice(0,14000).split(/\n+/).slice(0,500)){
   if(part.length<40&&/^(?:customer stories|our customers|portfolio|our clients|case studies|testimonials|partners|고객사|적용 사례|포트폴리오|납품처|고객 후기)$/i.test(part.trim()))ignore=true;
   if(/^(?:academics|admissions?|products|our (?:business(?:es)?|services|products)|businesses|business segments|product categories|제품소개|사업분야|사업소개|주요사업|제품정보)$/i.test(part.trim()))ignore=false;
   if(!ignore)add('body',part);
 }
 const body=rows.slice(heads.length);
 if(body.length<2)return;
 const find=(p:RegExp)=>body.find(v=>p.test(v.text));
 const head=(p:RegExp)=>heads.find(v=>p.test(v.text));
 const select=(patterns:RegExp[],anchor:IndustryEvidence)=>{
  const chosen:IndustryEvidence[]=[];
  for(const re of patterns){
   const hit=body.find(v=>re.test(v.text)&&distinct(v,anchor)&&chosen.every(other=>distinct(v,other)));
   if(hit)chosen.push(hit);
  }
  return chosen;
 };
 function apply(rules:Rule[]){
   const hits:Match[]=[];
   for(const [id,identity,terms,count=2]of rules){
     if(id==='legal'&&/광고대행|광고 대행|사무소 찾기|비교 플랫폼|legal directory|compare lawyers/i.test(raw))continue;
     if(id==='corp_chip'&&/semiconductor (?:equipment|test|lithography)|반도체\s*(?:제조장비|장비)/i.test(raw))continue;
     if(id==='visit_vehicle'&&/\b(?:tires?|tyres?)\b|타이어/i.test(raw))continue;
     const anchor=head(identity);
     if(!anchor)continue;
     const evidence=select(terms,anchor);
     if(evidence.length<count)continue;
     const result=match(id,url,[anchor,...evidence]);
     if(result)hits.push(result);
   }
   return hits.length===1?hits[0]:undefined;
 }
 const sales=d.productContext?.commerce||
    /쇼핑몰|공식몰|온라인스토어|온라인 스토어|shopping mall|online store|online shop/i.test(raw)||
    !!find(/^(?:장바구니|결제하기|구매하기|add to cart|shopping cart|checkout|buy now)$/i);
 const storefront=sales||d.productDiscovery?.commerce;
 const government=/(?:^|\.)(?:gov(?:\.[a-z]{2})?|go\.(?:kr|jp)|gouv\.fr|gob\.es|govt\.nz|gov\.scot|gov\.wales)$/i.test(u.hostname)||
   /^(?:the )?(?:city of|city and county of|municipality of) /i.test(d.title)&&(/official (?:website|site) (?:for|of) (?:the )?city/i.test(d.description)||/\.ca$/i.test(u.hostname));
 const landing=/^\/[a-z]{2}(?:[-_][a-z]{2})?$/i.test(u.pathname)||/^\/(?:[a-zA-Z0-9_-]{1,20}\/){0,3}(?:main|index|home|intro|portal)?(?:\.(?:html?|aspx?|jsp|php|do|kr))?\/?$/i.test(u.pathname)||
   /\.go\.kr$/i.test(u.hostname)&&/^\/(?:main|index)\.[a-z]{2,15}$/i.test(u.pathname);
 const local=/\.go\.kr$/i.test(u.hostname);
 const publicHost=/\.(?:go|or|re)\.kr$/i.test(u.hostname)||
   /\.kr$/i.test(u.hostname)&&!!find(/경영\s*공시/)&&!!find(/정보\s*공개/);
 if(landing&&!storefront&&publicHost&&!/채용전문|수험|후기|관광안내|입시|여행사|예약대행|광고대행|구축사례|위탁판매|학원/.test(raw)){
   const eligible=institutions.filter(([id,pattern])=>heads.some(h=>h.field!=='description'&&pattern.test(h.text))&&
     (id!=='visit_institution_policydata'||local));
   const institution=apply(eligible);
   if(institution)return institution;
   if(local&&heads.some(h=>h.field!=='description'&&municipality[1].test(h.text))){
     const civic=apply([municipality]);
     if(civic)return civic;
   }
 }
 if(landing&&!storefront&&/\.(?:ac\.kr|edu|ac\.uk|ca|edu\.au)$/i.test(u.hostname)&&
   !/대학교.{0,14}(?:병원|박물관|도서관|의료원|입시컨설팅)|대학입시|입학대행|교육원|university (?:hospital|museum|library|press|bookstore)|admission[s]? consult|campus store/i.test(raw)&&
   heads.some(h=>h.field!=='description'&&campus[1].test(h.text))){
   const university=apply([campus]);
   if(university)return university;
 }
 if(government&&!storefront){
   // Some council portals use only a place name in the title.
   // Require the UK government host and independent council transactions.
   if(/\.gov\.uk$/i.test(u.hostname)&&landing){
     const council=find(/^(?:your council|council services|view council services|council and elections)$/i);
     if(council){
       const services=select([/^council tax(?: online)?$/i,/^(?:bins?|rubbish|waste) (?:and|&) recycling$/i,
         /^planning (?:and|&) building control$/i,/^housing$/i,/^resident parking permits$/i],council);
       if(services.length>=3)return match('visit_civic',url,[council,...services]);
     }
   }
   const directory=head(/government|state of|\.gov\b/i);
   const agencies=find(/^(?:state agency directory|search agencies|find an agency|agencies and departments)$/i);
   const services=find(/^(?:search services|online services|government services|find (?:online )?services|popular services|all services|online services directory)$/i);
   if(directory&&agencies&&services)return match('visit_civic',url,[directory,agencies,services]);
   // Municipal services outrank policy navigation only with several
   // independent transaction types on the same official portal.
   const [id,identity,terms]=publicRules[0];
   const broad=apply([[id,identity,terms,3]]);
   if(broad)return broad;
   const result=apply(publicRules);
   if(result)return result;
 }
 if(!storefront){
   const map=find(/^(?:museum map|visit the museum|museum hours|관람 동선|박물관 안내도)$/i);
   if(landing&&map&&!/hotel|resort|travel|tourism|tickets? reseller|tour guide|여행|호텔/i.test(raw)){
     const collection=select([/^(?:exhibitions?|exhibits|전시안내|상설전시)$/i,/^(?:collections?|소장품|소장자료)$/i,
       /^(?:plan your visit|gallery closures|관람시간|관람안내)$/i],map);
     if(collection.length===3)return match('visit_exhibit',url,[map,...collection]);
   }
   const cultural=apply(publicRules.slice(2));
   if(cultural)return cultural;
 }
 if(government)return;
 const subsidiary=/그룹(?:의)?\s*(?:계열사|자회사|소속)|(?:affiliate|subsidiary|a member|part) of (?:the )?.{0,65}\bgroup\b/i.test(raw);
 if(!sales){
   const producer=head(/(?:PCB|인쇄회로기판|회로기판).{0,12}(?:제조|생산)|(?:manufacturer|producer) of (?:printed circuit boards|PCBs)/i);
   if(producer){
     const boards=select([/(?:네트워크|통신|서버|스토리지|컴퓨터|가속기).{0,10}용\s*(?:PCB|회로기판)/i,
       /(?:항공|우주|자동차|의료|산업기기).{0,10}용\s*(?:PCB|회로기판)/i,/^(?:다층회로기판|다층 PCB|HDI 기판|Multilayer PCB)$/i],producer);
     if(boards.length>=2)return match('corp_electronic',url,[producer,...boards]);
   }
 }
 // A navigation link to affiliates is not itself a claim of ownership.
 // Require three first-party operating segments on the same company page.
 if(landing&&!sales&&!/계열사|자회사|대행|고객사/.test(d.title)){
   const own=find(/^(?:사업소개|사업부문|사업영역)$/);
   if(own&&find(/^(?:투자정보|주주정보|기업지배구조)$/)){
     const activity=select([/^건설사업$/,/^환경사업$/,/^콘크리트사업$/,/^에너지사업$/,/^바이오사업$/,/^식품사업$/,/^화학사업$/],own);
     if(activity.length>=3&&activity.every(r=>d.description.includes(r.text)))
       return match('corp_group',url,[own,...activity]);
   }
 }
 if(!sales&&!subsidiary&&!/industries we serve|industries served|client industries|for our customers|research group|group travel|group tours?|group bookings?|group fitness|focus group|고객사례|고객 산업군/i.test(raw)){
   // A group-wide overview needs a corporate anchor plus distinct divisions.
   // An explicit holding structure and a list of operating companies can
   // corroborate a group even when its trade name omits "Group".
   const holder=find(/(?:지주회사|지주사)(?:['’"”]|입니다|로|인|가|로서|$)|(?:we are|is) (?:a |an )?(?:listed |diversified )?holding company/i);
   const holdings=find(/^(?:[-•]\s*)?(?:사업회사\s*소개|자회사\s*소개|계열사\s*(?:현황|소개)|계열회사|주요\s*자회사|자회사|portfolio companies|our subsidiaries|subsidiaries and affiliates)$/i);
   const investments=find(/사업\s*포트폴리오|그룹\s*경영|지배\s*구조|계열사\s*투자|investment portfolio|^corporate governance$/i);
   if(holder&&holdings&&investments&&distinct(holder,investments)&&distinct(holder,holdings))
     return match('corp_group',url,[holder,holdings,investments]);
   // Portfolio can be a supplier's work gallery. Treat it as an ownership
   // section only with governance AND an explicit holding identity.
   const issuer=head(/\bholdings\b|홀딩스|지주회사/i);
   const affiliates=find(/^(?:계열사\s*현황|major group affiliates|그룹사\s*소개)$/i);
   const board=find(/^(?:기업\s*지배구조|주주총회|corporate governance)$/i);
   const bodyIssuer=find(/^(?:[a-z\d &.-]+ holdings|[가-힣A-Z\d ]+홀딩스)$/i);
   if(affiliates&&bodyIssuer&&board&&find(/^(?:IR\s*정보|공시|investor relations)$/i))
     return match('corp_group',url,[bodyIssuer,affiliates,board]);
   if(issuer&&board){
     const units=find(/(?:strategic business units|conglomerate map|core investments|our portfolio|our subsidiaries)/i);
     const ownership=find(/^(?:ownership structure|shareholdings structure|portfolio of companies)$/i);
     if(units&&distinct(units,issuer))return match('corp_group',url,[issuer,units,board]);
     const portfolioTitle=d.bodyText.slice(0,14000).split(/\n/).find(x=>/^our portfolio$/i.test(x.trim()));
     if(portfolioTitle&&ownership&&distinct(ownership,board))
       return match('corp_group',url,[issuer,{field:'body',text:portfolioTitle.trim(),url},ownership,board]);
   }
   if(landing){
     const directory=find(/^(?:(?:view|see) all companies|(?:discover )?(?:our )?group of companies)$/i);
     const own=head(/\bgroup\b|\bholdings\b/i);
     if(directory&&own){
       const entities=body.filter(r=>r.text.length<=80&&/^[\w &.'()-]+ (?:limited|ltd\.?|inc\.?|corporation|plc)$/i.test(r.text));
       const names=new Set(entities.map(row=>key(row.text.replace(/ (?:limited|ltd\.?|inc\.?|corporation|plc)$/i,''))));
       if(names.size>=3)return match('corp_group',url,[own,directory,...entities]);
     }
     if(directory&&find(/^(?:investor corner|investor relations|financial reports)$/i)){
       const areas=select([/^home (?:solutions|textiles)$/i,/^(?:pipes|metals) (?:&|and) steel$/i,
         /^infrastructure (?:&|and) energy$/i,/^automotive$/i,/^financial services$/i],directory);
       if(areas.length>=3)return match('corp_group',url,[directory,...areas]);
     }
     const holding=head(/\bholding company\b|\bholdings\b/i);
     const investments=find(/^investments$/i);
     if(holding&&investments&&find(/^investor relations$/i)){
       const lines=select(sectors,investments);
       if(lines.length>=2&&/holding company/i.test(raw))return match('corp_group',url,[holding,investments,...lines]);
     }
   }
   const enterprise=head(/\bholdings?\b|지주회사|지주사|홀딩스|conglomerate|\bdiversified (?:group|business|portfolio|investment)|business group|enterprise group|diverse (?:businesses|offerings)|산업그룹|금융그룹|[가-힣]{2,}그룹(?:$|\s)/i);
   if(enterprise){
     const proof=select([/^(?:계열사\s*(?:현황|소개|안내)?|관계회사|관계사\s*(?:현황|소개)?|자회사|그룹사\s*(?:소개|현황)?|사업회사|our companies|our businesses|our portfolio|portfolio companies|our investments|operating companies|investee companies|subsidiaries|business units|group structure|business portfolio)$/i,
       /^(?:\b(?:ownership structure|corporate governance|group profile|group overview|our divisions|business divisions|group history|business segments|financial highlights|investor relations|investment portfolio|business areas|our sectors|consolidated financial statements)\b|주요사업|그룹\s*개요|주요\s*비즈니스|그룹\s*소개|그룹\s*연혁|기업\s*지배구조|주주\s*총회|공시정보|투자정보|경영공시)$/i],enterprise);
     if(proof.length===2)return match('corp_group',url,[enterprise,...proof]);
   }
   const structure=head(/(?:그룹|금융지주|홀딩스|지주회사|\bgroup\b|\bholdings\b|conglomerate|portfolio of (?:companies|businesses)|our businesses|we develop businesses|building businesses|our maisons & businesses)/i);
   // Plural operating areas and distinct lines of business outrank
   // a single sector mentioned in the company introduction.
   const index=find(/^(?:divisions|our divisions|businesses|our businesses|business areas|activities|our investments|business segments|사업부문|사업분야)$/i);
   const operator=head(/\b(?:limited|inc\.?|corp(?:oration)?|group|holdings|conglomerate)\b|diversified business(?:es)?|주식회사|그룹/i);
   if(index&&operator&&!/industries we serve|industries served|our customers|consulting|consultancy|market reports|fund management|investment advice|portfolio management|광고 대행|산업별 고객/i.test(raw)){
     const markets=select([...sectors,
       /^(?:utilities|oil refinery|petrochemicals|power generation)$/i,
       /^(?:construction contracting|cement manufacturing|property development|building materials & solutions)$/i,
       /^(?:hotels and resorts|hospitality|grocery retail|sugar refinery)$/i,
       /^(?:wine & liquor distribution|food distribution|trading & industrial|industrial)$/i,
       /^(?:property|investments)$/i],index);
     const owner=find(/^(?:investor relations|group executives|shareholdings structure|corporate governance|investor centre|governance)$/i);
     const explicit=/conglomerate|diversified business|multiple sectors|diverse businesses/i.test(raw);
     if(markets.length>=3&&(explicit||owner)){
       return match('corp_group',url,[operator,index,...markets]);
     }
   }
   // Company ownership, investor reporting and segment listings must be
   // supported by separate elements, not by a count of sector keywords.
   if(landing&&index){
     const legal=head(/\bindustries\b|\binvestments? corporation\b|\bindustrial (?:company|group)\b/i);
     const lead=find(/^(?:corporate governance|leadership|board of directors|corporate leadership)$/i);
     if(legal&&lead){
       const divisions=select([/^(?:power|electricity|renewables|water)$/i,
         /^(?:toll roads|light rail|transportation|logistics|automotive)$/i,
         /^(?:healthcare|pharmaceuticals|health services)$/i,
         /^(?:agribusiness|food & beverage|food and beverages)$/i,
         /^(?:retail & distribution|retail and distribution|retail)$/i,
         /^(?:industrial|steel|materials)$/i],index);
       if(divisions.length>=3)return match('corp_group',url,[legal,index,...divisions]);
     }
     const segments=find(/^(?:our business segments|our divisions|operating segments)$/i);
     const investors=find(/^(?:investors|investor relations)$/i);
     const earnings=find(/\bgroup (?:revenues?|profit|earnings|turnover)\b/i);
     if(investors&&segments&&lead&&distinct(segments,index))
       return match('corp_group',url,[segments,index,investors,lead]);
     if(investors&&earnings&&/^(?:divisions|business segments|our businesses)$/i.test(index.text))
       return match('corp_group',url,[index,earnings,investors]);
   }
   if(landing&&structure&&/\bgroup\b/i.test(structure.text)){
     const companies=find(/^(?:group of companies|our group companies|(?:[\w.-]+ )?business groups)$/i);
     const scope=find(/^(?:key businesses|group revenue|expertise across industries|diversified businesses|operating companies)$/i);
     if(companies&&scope)return match('corp_group',url,[structure,companies,scope]);
   }
   const investor=head(/\bindustrial investment company\b|\bholding company\b|산업지주회사/i);
   if(investor){
     const assets=find(/^(?:our )?portfolio companies$/i);
     const ownership=find(/^(?:ownership|ownership structure|board and management|annual report)$/i);
     if(assets&&ownership&&find(/^(?:how we invest|investment approach|our investments)$/i))
       return match('corp_group',url,[investor,assets,ownership]);
   }
   const operations=select([
     /^(?:그룹사|그룹사\s*소개|주요\s*자회사|계열사\s*소개|계열사|국내\s*계열사|our companies|portfolio companies|group companies|companies & brands|our businesses|our divisions|our subsidiaries|our operating companies|business divisions|our maisons|business segments|no\. of companies)$/i,
     /^(?:group (?:corporate )?structure|group presentation|group profile|group overview|group governance|our group|the group|holding company|계열사\s*현황|기업\s*지배구조|그룹\s*소개|그룹\s*개요|그룹\s*연혁|지주회사\s*소개|our portfolio|emerging businesses|portfolio investments|other businesses|사업\s*포트폴리오)$/i,
     /^(?:주요\s*사업|사업\s*영역|사업\s*분야|business areas|business sectors|industry sectors|industries|our sectors|our investments|business units|our brands|our business segments|sectors)$/i
   ],structure||heads[0]);
   const corporateIdentity=structure&&!/tour group|working group|study group|group lessons?|group classes/i.test(raw);
   if(corporateIdentity&&operations.length>=2&&operations.some(v=>/companies|businesses|segments|divisions|subsidiaries|maisons|사업|계열사|자회사|그룹사/i.test(v.text)))
     return match('corp_group',url,[structure,...operations]);
   const maison=head(/maisons (?:and|&) businesses/i);
   if(maison){
     const managing=find(/^(?:group presentation|corporate governance)$/i);
     const divisions=find(/^(?:jewellery maisons|specialist watchmakers|fashion & accessories)$/i);
     if(managing&&divisions)return match('corp_group',url,[maison,managing,divisions]);
   }
   if(corporateIdentity&&/luxury group/i.test(structure.text)){
     const houses=find(/^(?:our )?(?:houses|maisons|brands)$/i);
     const stats=find(/group.{0,10}financial (?:data|highlights|results)|consolidated (?:figures|results)/i);
     if(houses&&stats)return match('corp_group',url,[structure,houses,stats]);
   }
   if(corporateIdentity&&/our businesses|group of companies/i.test(raw)){
     const groups=body.filter(v=>v.text.length<=65&&/^[a-z][a-z &.-]+ group$/i.test(v.text));
     if(groups.length>=2&&find(/owned|independently managed|ownership|operated independently/i))
       return match('corp_group',url,[structure,...groups.slice(0,2)]);
   }
   // Do not treat a customer industry selector as a list of business divisions.
   const sectorsHeading=find(/^(?:our businesses|our business|business areas|business segments|business divisions|divisions|businesses|business|사업영역|사업분야)$/i);
   // Named operating units can establish a portfolio without a legal suffix.
   // Require separate markets, a division index and a first-party company profile.
   const corporateInfo=find(/^(?:corporate profile|company profile|corporate governance|기업\s*개요|회사\s*개요)$/i);
   if(sectorsHeading&&corporateInfo&&!/consulting|services for|clients across|our customers/i.test(raw)){
     const units=select([/^(?:mineral|metals?|steel|materials?).{0,32} business unit\b/i,
       /^(?:integrated |renewable )?energy.{0,22} business unit\b/i,
       /^(?:mobility|automotive|transportation).{0,24} business unit\b/i,
       /^(?:digital|industrial|infrastructure).{0,36} business unit\b/i,
       /^(?:food|agriculture|consumer).{0,32} business unit\b/i],sectorsHeading);
     if(units.length>=3)return match('corp_group',url,[sectorsHeading,corporateInfo,...units]);
   }
   const supplier=head(/(?:industrial|industrialization|technologies|automation|technology leader|engineering|our global operating locations)/i);
   if(sectorsHeading&&supplier&&!/consulting|recruitment|services for|clients across|our customers/i.test(raw)){
     const portfolio=select([/^(?:industrial automation|industrial business solutions|factory automation|automation systems)$/i,
       /^(?:smart infrastructure|energy|new energy|energy solutions|power systems|building automation)$/i,
       /^(?:healthcare|health care|life sciences|medical systems|medical solutions)$/i,
       /^(?:aerospace|transportation|mobility|mobility, digital & infrastructure|automotive|aerospace technologies)$/i,
       /^(?:chemicals|chemicals \+ materials|metals|materials|electronic components)$/i],sectorsHeading);
     const linesOfBusiness=head(/energy.{0,25}industrial.{0,25}electronics|industry.{0,30}infrastructure.{0,25}mobility/i);
     if(portfolio.length>=2&&linesOfBusiness&&find(/^(?:power electronics|semiconductors|energy solutions|industrial equipment)$/i))
       return match('corp_group',url,[linesOfBusiness,sectorsHeading,...portfolio]);
     if(portfolio.length>=3&&find(/^(?:investors?|investor relations|corporate profile|leadership|products?|our products|solutions|our solutions|business units)$/i))
       return match('corp_group',url,[supplier,sectorsHeading,...portfolio]);
   }
   const scope=head(/industry, infrastructure and mobility|industry, mobility and infrastructure/i);
   if(scope&&head(/technology leader|technology (?:company|group)/i)){
     const topics=select([/^infrastructure$|^smart infrastructure$/i,/^industrial automation$|^industrial (?:ai|software)|\bindustrial automation engineering\b/i,/^mobility$|^rail transport$/i],heads[0]);
     if(topics.length>=2)return match('corp_group',url,[scope,...topics]);
   }
   const group=head(/그룹(?:$|\s|[|｜·])|홀딩스|[a-z]{2,}group$|\b(?:group|holding company|holdings|federation of companies|diverse businesses|diversified (?:global )?group|conglomerate|integrated trading|general trading company|sogo shosha|diversified businesses)\b/i);
   const intro=find(/^(?:그룹소개|주요사업|회사소개|회사 소개|회사개요|기업정보|사업 부문|사업영역|구조 및 조직|계열사|group companies|affiliates|company profile|group company|corporate profile|corporate governance|our companies|major group companies)$/i);
   const divisions=head(/^(?:business divisions|business segments)$/i)||find(/^(?:사업\s*(?:영역|분야|소개|부문)|주요사업|비즈니스|[a-z0-9&]+ business|business(?:es)?(?: (?:segments|areas|units|divisions|& products))?|our business(?:es)?|our industries|product segments|what we do)$/i);
   const lines=select(sectors,divisions||group||intro||heads[0]);
   // Investor relations pages name their rating agencies. They do not
   // make the issuer a credit bureau.
   const financialGroup=head(/금융\s*(?:지주|그룹)|financial (?:holdings|group)\b/i);
   if(financialGroup){
     const governance=select([/^(?:그룹\s*소개|계열사\s*소개|그룹사|그룹경영활동|our group|group companies)$/i,
       /^(?:기업\s*지배구조|지배구조 공시|주주총회|주주구성|corporate governance|shareholder meetings?)$/i],financialGroup);
     if(governance.length===2)return match('corp_group',url,[financialGroup,...governance]);
   }
   const company=head(/\b(?:corporate|corporation|industries limited|holdings)\b|주식회사/i);
   const subsidiaries=find(/^(?:(?:major )?subsidiaries(?: & associates)?|group companies|주요 계열사)$/i);
   if(company&&divisions&&lines.length>=2&&(subsidiaries||lines.length>=3))
     return match('corp_group',url,[company,divisions,...lines]);
   const affiliate=find(/^(?:계열사|그룹사|그룹 소개|계열사 소개|affiliates|group companies|major group companies|our companies)$/i);
   const overview=find(/(?:그룹은|그룹의).{0,60}(?:물류|유통|금융|사업).{0,60}(?:분야|산업|사업)/);
   const ownership=find(/^(?:그룹\s*소개|그룹\s*연혁|계열사\s*현황|기업지배구조|국내계열사|지주회사|our group|group purpose|group presentation|group corporate structure|group companies|core companies|holding companies|governance & ethics|corporate governance|company profile|business model|group structure|no\. of companies|our story|our portfolio)$/i);
   const portfolio=select([/^(?:주요\s*사업|사업\s*(?:소개|영역|회사소개)|계열사\s*(?:현황|소개)?|국내계열사|businesses|our businesses|business verticals|our companies|core companies|main businesses|companies & brands|brands|our brands|group companies|industry sectors|business segments|companies|sectors|our maisons & businesses)$/i,
     /^(?:그룹\s*소개|국외계열사|해외계열사|계열사\s*(?:현황|소개)?|그룹\s*history|지주회사|holding companies|holding company|companies & brands|business model|emerging businesses|other businesses|no\. of companies|core companies|business verticals|group presentation|our brands|our group|business units|group structure|our business|corporate governance)$/i],group||heads[0]);
   if(group&&lines.length>=2&&(divisions||affiliate||ownership||/diversified (?:group|businesses)|conglomerate|general trading company|지주회사/i.test(group.text)))
     return match('corp_group',url,[group,...lines]);
   const multi=find(/\b(?:multiple|several|diverse|diversified|two|three|four|five|six|seven|eight|nine|ten) (?:business )?(?:sectors|industries|businesses|divisions)\b/i);
   if(ownership&&portfolio.length===2&&multi&&!group)return match('corp_group',url,[multi,...portfolio]);
   if(group&&multi&&ownership&&distinct(multi,group)&&distinct(group,ownership))return match('corp_group',url,[group,multi,ownership]);
   if(group&&portfolio.length===2&&(ownership||divisions||lines.length)&&!/(?:focus group|study group|hotel group|group tour|group travel|group fitness|research group|group booking)/i.test(group.text))
     return match('corp_group',url,[group,...portfolio,...lines]);
   if(group&&affiliate&&overview&&distinct(affiliate,overview))return match('corp_group',url,[group,affiliate,overview]);
   if(divisions&&lines.length>=2&&(group||intro&&lines.length>=3&&head(/corporation|주식회사|코퍼레이션|기업|corporate/i)))
     return match('corp_group',url,[group||intro!,divisions,...lines]);
   if(intro&&divisions&&lines.length>=2&&find(/그룹$|group companies/i))
     return match('corp_group',url,[find(/그룹$|group companies/i)!,divisions,...lines]);
   if(group&&divisions&&affiliate&&distinct(affiliate,divisions)&&find(/^(?:brands|our brands|company profile|corporate governance|major subsidiaries|기업지배구조|그룹 연혁|관계사)$/i))
     return match('corp_group',url,[group,divisions,affiliate]);
 }
 // Product navigation alone is not a purchase path on an industrial site.
 if((!sales||!d.productContext?.commerce&&head(/전자부품\s*제조|종합부품\s*제조/))&&!/장바구니|checkout|add to (?:cart|bag)|shopping cart|shop now/i.test(d.bodyText.slice(0,10000))){
   const chipParts=find(/\bDRAM\b.{1,65}\bNAND\b/i),products=find(/^products? & solutions/i);
   const memory=find(/(?:메모리|반도체|HBM|소비자향\s*SSD|enterprise SSD|flash memory|semiconductor|memory solutions)/i);
   if(chipParts&&memory&&products&&memory!==chipParts&&distinct(memory,chipParts))return match('corp_chip',url,[chipParts,memory,products]);
   const supply=head(/종합부품\s*제조|전자부품\s*제조/),board=find(/패키지기판|회로기판/),component=find(/^(?:MLCC|카메라 모듈|camera module)$/i);
   if(supply&&board&&component)return match('corp_electronic',url,[supply,board,component]);
   if(storefront){
     const industrial=apply(commercial.filter(([id])=>id.startsWith('corp_')));
     if(industrial)return industrial;
   }
 }
 if(!d.productContext?.commerce&&head(/electric vehicles|automobiles|electric cars|전기자동차/i)&&find(/build (?:&|and) price|test drive|dealer locator|locate dealer/i)){
   const vehicle=apply(commercial.filter(([id])=>id==='visit_vehicle'));
   if(vehicle)return vehicle;
 }
 if(storefront||/marketplace|홈쇼핑|온라인몰|비즈니스 컨설팅|서비스 대행/i.test(raw))return;
 return apply(commercial);
}
