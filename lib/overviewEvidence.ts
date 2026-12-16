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

const blocked=/access denied|permission to view|captcha|verify (?:you are|you're) human|접근이 제한|페이지를 찾을 수|서비스 점검|공사중|사이트 준비중|販売終了/i;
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
   [/microcontrollers?|microprocessors?|analog (?:devices|products)|processors?|memory|SRAM|microcontrollers|DRAM|NAND|메모리/i,/power (?:management|devices|modules)|amplifiers?|sensors?|wireless|embedded|connectivity|storage|SSD|저장장치/i,/integrated circuits|transistors?|diodes?|MOSFET|converters?|\bICs?\b|silicon carbide|반도체소자/i]],
 ['corp_elevator',/elevators?|escalators?|승강기|엘리베이터/i,
   [/elevators?|리프트/i,/escalators?|moving walks|에스컬레이터/i,/maintenance|modernization|installation|유지관리/i]],
 ['corp_rubber',/\btyres?\b|\btires?\b|타이어/i,
   [/tire finder|find (?:your |a )?(?:tire|tyre)|tire sizes?|tyre sizes?|shop by vehicle|타이어찾기/i,/winter tires?|all.season|all.terrain|summer tyres?|승용차용|사계절/i,/tire care|tire warranty|tire dealers?|tire pressure|공기압/i]],
 ['visit_vehicle',/vehicles|automobiles|automotive|cars?,|electric (?:cars?|vehicles?)|SUVs?|hybrid|승용차|자동차|전기차/i,
   [/SUVs?\b|hybrids?|sedans?|hatchbacks?|승용차|세단/i,/build (?:and|&) price|build your|test drive|configure|시승신청|견적내기/i,/find (?:a |your )?dealer|locate (?:a )?dealer|dealership|dealer locator|전시장/i]],
];
const publicRules:Rule[]=[
 ['visit_civic',/government|commonwealth|city council|국민\s*민원|공공\s*서비스|시청|군청|구청|특별자치시|city (?:of|and county)|county of|state of|official (?:website|portal)|\.gov\b/i,
   [/vital (?:and |& )?(?:public )?records|birth certificate|marriage licen[cs]e|get (?:a birth|married)|결혼신고|출생신고|가족관계|주민등록/i,/parking (?:ticket|violation|complaint)|(?:pay|file) (?:a |your )?(?:bill|fine|tax)|\b(?:property |business |council |income )?tax(?:es)?\b|fines & fees|재산세|지방세|주정차|세금납부/i,/citizenship|immigration|public benefits|government benefits|public health|health (?:&|and) (?:social|human)|passports|visas and migration|사회복지|기초생활|복지지원|민원신청|전자민원/i,/driving (?:and|,)|driver.s licen[cs]e|transportation|public transport|(?:building |get )?permits?|license search|business licenses|교통행정|교통정보|건축허가/i,/housing|housing assistance/i,/agency directory|city departments|government departments|departments and agencies|city council|local government|municipal services|^departments$|state agencies|services (?:directory|and information)|government services|조직도|행정복지센터/i]],
 ['visit_policy',/government|정책정보|정부대표|공공정책/i,
   [/ministries and agencies|government directory|directorates|government ministers|정부조직|정부부처/i,/government policies|policy documents|publications|consultations|policy statements|정책자료|정책브리핑/i,/prime minister|first minister|cabinet office|national polic(?:y|ies)|국무회의|정책소식/i]],
 ['visit_library',/library|national archives|도서관|기록원/i,
   [/reading rooms?|research (?:guides|our records)|library card|열람실|소장자료/i,/digital collections?|catalog(?:ue)? search|search (?:our|the) (?:catalog|collections)|archives catalog|기록물검색|자료검색/i,/borrow|lending|researchers|archivists|대출|원문보기/i]],
 ['visit_exhibit',/museum|art gallery|gallery of art|national gallery|미술관|박물관/i,
   [/special exhibitions?|current exhibitions?|exhibitions? (?:&|and|on)|^exhibitions?$|전시안내|기획전/i,/plan (?:a|your) visit|opening hours|admission|book tickets|tickets and visitor|visit us|관람시간|관람안내/i,/permanent collection|our collection|collection highlights|artworks|galleries|our exhibitions|explore the collection|소장품/i]],
];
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
 if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.pathname.split('/').filter(Boolean).length>3&&!/\/(?:home|index)\.(?:html?|aspx?|jsp|do)$/i.test(u.pathname)||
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
  if(id.length<2||text.length>230||denied.test(text)||isExcludedOffering(text)||/[<>{}]/.test(text)||indirect.test(text)||seen.has(id))return;
  seen.add(id);rows.push({field,text,url});
 }
 add('title',d.title);d.h1.slice(0,4).forEach(s=>add('heading',s));add('description',d.description||'');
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
 if(government&&!storefront){
   const result=apply(publicRules);
   if(result)return result;
 }
 if(!storefront){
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
 if(!sales&&!subsidiary){
   // A group-wide overview needs a corporate anchor plus distinct divisions.
   const group=head(/그룹(?:$|\s|[|｜·])|홀딩스|[a-z]{2,}group$|\b(?:group|holding company|holdings|federation of companies|diverse businesses|diversified (?:global )?group|conglomerate|integrated trading|general trading company|sogo shosha|diversified businesses)\b/i);
   const intro=find(/^(?:그룹소개|주요사업|회사소개|회사 소개|회사개요|기업정보|사업 부문|사업영역|구조 및 조직|계열사|group companies|affiliates|company profile|group company|corporate profile|corporate governance|our companies|major group companies)$/i);
   const divisions=find(/^(?:사업\s*(?:영역|분야|소개|부문)|주요사업|비즈니스|[a-z0-9&]+ business|business(?:es)?(?: (?:segments|areas|units|divisions|& products))?|our business(?:es)?|our industries|product segments|what we do)$/i);
   const lines=select(sectors,divisions||group||intro||heads[0]);
   // Investor relations pages name their rating agencies. They do not
   // make the issuer a credit bureau.
   const financialGroup=head(/금융\s*(?:지주|그룹)|financial (?:holdings|group)\b/i);
   if(financialGroup){
     const governance=select([/^(?:그룹 소개|계열사 소개|그룹사|그룹경영활동|our group|group companies)$/i,
       /^(?:기업\s*지배구조|지배구조 공시|주주총회|주주구성|corporate governance|shareholder meetings?)$/i],financialGroup);
     if(governance.length===2)return match('corp_group',url,[financialGroup,...governance]);
   }
   const company=head(/\b(?:corporate|corporation|industries limited|holdings)\b|주식회사/i);
   const subsidiaries=find(/^(?:(?:major )?subsidiaries(?: & associates)?|group companies|주요 계열사)$/i);
   if(company&&divisions&&lines.length>=2&&(subsidiaries||lines.length>=3))
     return match('corp_group',url,[company,divisions,...lines]);
   const affiliate=find(/^(?:계열사|그룹사|그룹 소개|계열사 소개|affiliates|group companies|major group companies|our companies)$/i);
   const overview=find(/(?:그룹은|그룹의).{0,60}(?:물류|유통|금융|사업).{0,60}(?:분야|산업|사업)/);
   const ownership=find(/^(?:그룹\s*소개|그룹\s*연혁|계열사\s*현황|기업지배구조|국내계열사|지주회사|our group|group purpose|group presentation|group companies|core companies|holding companies|governance & ethics|corporate governance|company profile|business model|group structure|no\. of companies|our story|our portfolio)$/i);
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
