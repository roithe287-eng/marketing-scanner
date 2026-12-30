import {academyId,academySubjects,academyKeywords,multiCampusAcademy} from './languageAcademy';
import {visitorFor} from './visitorProfiles';
import {companyFor} from './companyFields';
import {captureRepairContext,repairServices,type RepairContext} from './homeRepair';
import {RepairContextSchema} from './localPlaceSchema';
import {observedArea,areaLabel} from './localArea';
import {sameSite} from './siteIdentity';
import {z} from 'zod';
import type {LocalPlaceEvidence} from './localPlaceSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
import {analyzeWebsitePurpose} from './websitePurpose';
import {nonCommercePlaybook} from './nonCommercePlaybook';
import {classificationText,offeringClauses,ownBusinessRole,providerIdentity,providerBody,isContextOnlyEvidence} from './websiteIdentity';
import {fortuneTopic,fortuneRemote,fortuneVisit} from './fortuneService';
import {SKI_DESTINATIONS,seasonalProfile} from './seasonalPlaceCatalog';
import {isEditorialPage} from './pageRole';
import {serviceSpecialties} from './serviceSpecialties';
import {retailFamilies,retailItems,retailFormats,retailSearchTerms} from './retailOffer';
import {hairGoodsFacets,hairGoodsProducts,hairGoodsTopic} from './hairGoods';

export const CompetitionScopeSchema=z.object({
  version:z.literal(1),sourceUrl:z.string().url().max(4000),
  kind:z.enum(['commerce','service','organization','education','content','public_service','mixed','unknown']),
  profile:z.string().max(80),label:z.string().max(120),
  specialties:z.array(z.string().max(60)).max(16),
  serviceSpecialties:z.array(z.string().max(60)).max(8).optional(),
  retailItems:z.array(z.string().max(60)).max(24).optional(),
  retailFormats:z.array(z.string().max(60)).max(4).optional(),
  branchHosts:z.array(z.string().max(253)).max(12).optional(),
  area:z.string().max(100),district:z.string().max(40).optional(),destinations:z.array(z.string().max(60)).max(6),
  multiCampus:z.literal(true).optional(),nationwide:z.boolean(),repair:RepairContextSchema.optional(),
});
export type CompetitionScope=z.infer<typeof CompetitionScopeSchema>;
type Input=Partial<ExtractedWebsiteData>&{url:string;localPlaceEvidence?:LocalPlaceEvidence};
const profiles:Record<string,string>={agency:'광고·제작 대행',software:'소프트웨어',manufacturing:'제조',home:'시공·생활 서비스',medical:'병의원',legal:'법률',education:'교육',commerce:'상품 판매',restaurant:'식당',cafe:'카페',lodging:'숙박',rental:'대여',veterinary:'동물병원',pet_care:'반려동물 돌봄',pet_store:'반려동물 매장'};
const localProfiles=new Set(['medical','legal','professional','accounting','home','home_service','restaurant','cafe','lodging','rental','veterinary','pet_care','pet_store','beauty','education','fitness','automotive','real_estate','retail','culture','event','welfare','living','funeral','pharmacy']);
const facetRules:Record<string,[string,RegExp][]>={
  hairpieces_wigs:hairGoodsFacets,
  fortune_digital:[['사주·만세력',/사주|만세력|명리학/],['운세',/운세/],['궁합',/궁합/],['타로',/타로/],['점성술',/점성술/]],
  fortune_consultation:[['사주·명리',/사주|철학관|명리|역술/],['타로',/타로/],['신점',/신점/],['점성술',/점성술/]],
  custom_apparel:[['단체복',/단체복|과잠|유니폼/],['자수·프린팅',/자수|프린팅/]],
  medical:[['한방',/한방|한의원/],['치과',/치과|치아|임플란트/],['피부과',/피부과/],['안과',/안과|라식|라섹/],['정형외과',/정형외과/],['성형외과',/성형외과/],['내과',/내과/],['소아',/소아청소년과|소아과/],['산부인과',/산부인과/],['이비인후과',/이비인후과/]],
  legal:[['변호사',/법무법인|법률사무소|변호사/],['세무',/세무/],['회계',/회계/],['노무',/노무/],['법무사',/법무사/]],
  professional:[['세무',/세무/],['회계',/회계/],['노무',/노무/],['변리',/변리/]],
  education:[['기업·직무교육',/(?:기업|임직원|재직자|직무|사내)\s*(?:맞춤(?:형)?\s*)?(?:교육|연수)/],['미용',/미용|헤어|네일/],['외국어',/영어|어학|외국어/],['코딩',/(?<!노)(?:코딩|프로그래밍)(?!\s*(?:없이|없는|불필요|이?\s*필요\s*없))/],['음악',/음악|피아노|보컬/],['마케팅',/마케팅|광고/]],
  home:[['시공',/인테리어|리모델링|시공/],['청소',/청소/],['방역·해충 방제',/해충\s*(?:방제|퇴치)|방역|소독/],['이사',/이사/],['수리',/수리|누수/]],
  fitness:[['필라테스',/필라테스/],['요가',/요가/],['골프',/골프/],['헬스',/헬스|피트니스|\bPT\b/i],['수영',/수영/],['테니스',/테니스/]],
  automotive:[['정비',/정비|수리|카센터/],['세차',/세차|디테일링/],['판매',/중고차|자동차\s*매장/]],
  pet_care:[['미용',/미용|목욕/],['호텔',/호텔|위탁|돌봄/],['훈련',/훈련|유치원/]],
  pet_store:[['동물 분양·입양',/분양|입양/],['용품 판매',/용품|사료|간식/]],
  beauty:[['헤어',/미용실|헤어|커트|파마|헤어펌/],['네일',/네일|페디큐어/],['피부관리',/피부관리|에스테틱/],['왁싱',/왁싱/],['메이크업',/메이크업|메이커업/]],
  restaurant:[['한식',/한식|국밥|설렁탕|곰탕|냉면|백반|한정식|삼겹살|갈비|고깃집|고기집/],['일식',/일식|초밥|스시|이자카야|오마카세/],['중식',/중식|중국집|짜장|짬뽕|마라탕/],['양식',/양식|파스타|스테이크|이탈리안/],['치킨',/치킨/],['피자',/피자/],['분식',/분식|떡볶이|김밥/],['주점',/주점|술집|호프/]],
  cafe:[['커피',/커피|coffee/i],['베이커리',/베이커리|제과|빵집|bakery/i],['케이크',/케이크|케익/]],
  rental:[['차량',/렌터카|렌트카|자동차\s*(?:대여|렌탈)|차량\s*(?:대여|렌탈)/],['촬영장비',/카메라|촬영\s*장비/],['행사장비',/행사\s*장비|음향|조명|천막/],['생활가전',/정수기|공기청정기|비데|생활\s*가전/]],
  event:[['사진촬영',/사진관|스튜디오|사진\s*촬영/],['웨딩',/웨딩|예식|결혼식/],['행사대관',/행사장|공연장|대관/]],
  business_services:[['시설 경비',/시설\s*경비|사업장\s*보안/],['건물·시설 관리',/건물\s*관리|시설\s*관리/],['인력 파견',/인력\s*파견/],['채용 대행',/채용\s*대행|헤드헌팅/]],
};
facetRules.accounting=facetRules.professional;
facetRules.home_service=facetRules.home;
const profileTerms:Record<string,RegExp>={
  medical:/한방병원|한의원|치과\s*의원|치과|피부과|성형외과|정형외과|안과|이비인후과|건강\s*검진/iu,
  medical_consulting:/(?:병원|의료기관)\s*(?:(?:개원|경영|전문)\s*)?(?:컨설팅|마케팅)|개원\s*컨설팅/iu,
  property_sales:/(?:아파트|오피스텔|상가|주택)\s*분양/iu,
  real_estate:/공인중개사|부동산\s*(?:중개|매물)|상가\s*(?:중개|임대)/iu,
  legal:/경영권\s*분쟁|기업\s*구조\s*변경|법률\s*(?:상담|사무소)|법무법인|형사\s*사건/iu,
  rehabilitation:/개인\s*(?:회생|파산)|채무\s*조정/iu,
  accounting:/세무사|세무\s*(?:상담|신고)|기장\s*대행|회계\s*(?:사무소|법인)/iu,
  franchise:/프랜차이즈|가맹\s*(?:모집|상담|창업|본부)/iu,
  startup:/창업\s*(?:상담|컨설팅|지원)|사업화\s*멘토링/iu,
  insurance:/(?:자동차|운전자|기업|여행자|실손|건강|종신|정기|실비|배상책임)\s*보험|보험\s*(?:상담|대리점|중개)/iu,
  study_abroad:/유학원|유학\s*(?:수속|상담)|어학\s*연수/iu,
  corp_cargo:/(?:해상|항공|육상|국제)\s*(?:화물\s*)?(?:운송|운수|물류|포워딩)|화물\s*운송|포워딩/iu,
  education:/(?:기업|사내|임직원|재직자)\s*(?:맞춤(?:형)?\s*)?(?:교육|연수)|(?:코딩|외국어|영어|미용|네일|음악|피아노|보컬|직무)\s*(?:학원|수업|교육|강의|과정)|수강\s*과정/iu,
  home:/(?:입주|이사)\s*청소|인테리어\s*시공|리모델링|누수\s*(?:수리|탐지)|해충\s*(?:방제|퇴치)/iu,
  home_service:/(?:입주|이사)\s*청소|인테리어\s*시공|리모델링|누수\s*(?:수리|탐지)|해충\s*(?:방제|퇴치)/iu,
  event:/웨딩\s*(?:촬영|스튜디오)|촬영\s*스튜디오|사진관|행사\s*대관|예식장/iu,
  rental:/(?:렌터카|렌트카|공유오피스)|(?:정수기|생활\s*가전|카메라|촬영\s*장비|행사\s*장비|차량|자동차|스키\s*장비)\s*(?:렌탈|렌털|대여)/iu,
  business_services:/시설\s*경비|사업장\s*보안|건물\s*관리|시설\s*관리|인력\s*파견|채용\s*대행|헤드헌팅/iu,
  lodging:/호텔|펜션|리조트|캠핑장/iu,
  travel:/패키지\s*여행|가이드\s*투어|여행사|(?:국내|해외)\s*여행/iu,
  travel_booking:/패키지\s*여행|가이드\s*투어|여행사|(?:국내|해외)\s*여행/iu,
  fitness:/필라테스|피트니스|요가|헬스장|골프\s*(?:레슨|연습장)/iu,
  software:/회계\s*(?:ERP|솔루션|소프트웨어)|예약\s*(?:솔루션|시스템)|교육\s*(?:운영\s*)?LMS/iu,
};
function providerSpecialties(profile:string,data:Input):string[]{
  const identity=providerIdentity(data),headings=providerIdentity({...data,description:''});
  if(profile==='commerce'){
    const products=[...data.productDiscovery?.sources||[],...data.productContext?.sources||[]];
    const sourceUrl=data.finalUrl||data.url;
    if(data.industryDecision?.status==='matched'&&data.industryDecision.retailSpecialties?.length===1&&
       data.industryDecision.label===data.industryDecision.retailSpecialties[0]+' 판매')return data.industryDecision.retailSpecialties;
    const primary=retailFamilies(identity,products,sourceUrl);
    return primary.length?primary:retailFamilies(providerBody(data),[],sourceUrl);
  }
  const facets=facetRules[profile]||[];
  if(profile==='hairpieces_wigs'){
    const products=hairGoodsProducts([...(data.productDiscovery?.sources||[]),...(data.productContext?.sources||[])],data.finalUrl||data.url);
    const merchandise=[identity,...products.map(p=>classificationText(p.name))].join('\n');
    return facets.filter(([,match])=>match.test(merchandise)).map(([label])=>label);
  }
  const primary=facets.filter(([,re])=>re.test(headings));
  const metadataFacets=primary.length&&!profile.startsWith('fortune_')?primary:facets.filter(([,re])=>re.test(identity));
  // Brand-only metadata may omit the actual service. Use scoped first-party
  // body content only as a fallback; customer cases and related posts stay out.
  const body=classificationText(providerBody(data));
  const offeringText=[data.description||'',providerBody(data)].flatMap(offeringClauses)
    .filter(t=>/(?:제공|취급|판매|운영|시술|대행)(?:합니다|하고|하며|됩니다|해드립니다|\s*중입니다)|진료\s*과목\s*[:：]/.test(t)&&!/관련|고객사|참고\s*(?:정보|자료)/.test(t)).join('\n');
  return [...new Set([
    ...(metadataFacets.length?metadataFacets:facets.filter(([,re])=>re.test(body))),
    ...facets.filter(([,re])=>re.test(classificationText(offeringText))),
  ].map(([id])=>id))];
}

/** Uses the same page-purpose and playbook decisions as the report, never search snippets. */
export function buildCompetitionScope(input:Input):CompetitionScope{
  const data={...input,finalUrl:input.finalUrl||input.url,title:input.title||'',description:input.description||'',h1:input.h1||[],h2:input.h2||[],bodyText:input.bodyText||''};
  if(data.industryDecision?.status==='review')return {version:1,sourceUrl:data.finalUrl,kind:'unknown',profile:'unknown',label:'업종 확인 필요',specialties:[],area:'',destinations:[],nationwide:false};
  const visitor=visitorFor(data.industryDecision);
  if(visitor?.id===academyId){
    const specialties=academySubjects(data);
    // A list of campuses is not a single operating city. In particular, never
    // restrict a multi-campus homepage to the last city in its title.
    const place=data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence;
    const multi=multiCampusAcademy(data.title,data.description,data.finalUrl,place?.campusMenu);
    const local=multi?undefined:observedArea(place?.address,data.title);
    return {version:1,sourceUrl:data.finalUrl,kind:visitor.kind,profile:visitor.id,label:visitor.label,specialties,...(multi?{multiCampus:true as const}:{}),area:local?.area||'',district:local?.district,destinations:[],nationwide:false};
  }
  if(visitor)return {version:1,sourceUrl:data.finalUrl,kind:visitor.kind,profile:visitor.id,label:visitor.label,specialties:[],area:'',destinations:[],nationwide:false};
  const company=companyFor(data.industryDecision);
  if(company?.id==='corp_cargo'||data.industryDecision?.status==='matched'&&data.industryDecision.category==='logistics'){
    const modes=serviceSpecialties('corp_cargo',providerIdentity(data),providerBody(data));
    if(company?.id==='corp_cargo'||modes.length)return {
      version:1,sourceUrl:data.finalUrl,kind:'organization',profile:'corp_cargo',label:'물류·운송 서비스',specialties:[],
      ...(modes.length?{serviceSpecialties:modes}:{}),area:'',destinations:[],nationwide:false,
    };
  }
  if(company)return {version:1,sourceUrl:data.finalUrl,kind:'organization',profile:company.id,label:company.label,specialties:[],area:'',destinations:[],nationwide:false};
  const pageType=data.industryDecision?.status==='page_type'?data.industryDecision.kind:!data.communityContext&&isEditorialPage(data)?'editorial':undefined;
  if(pageType)return {version:1,sourceUrl:data.finalUrl,kind:pageType==='editorial'?'content':'public_service',profile:pageType,
    label:pageType==='editorial'?'정보·콘텐츠 페이지':'공공·지원 안내',specialties:[],area:'',destinations:[],nationwide:false};
  const purpose=analyzeWebsitePurpose(data),place=data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence;
  const identity=providerIdentity(data),headings=providerIdentity({...data,description:''});
  const role=ownBusinessRole(data),book=nonCommercePlaybook(purpose,identity,place);
  const kind=purpose.kind==='unknown'&&!['agency','software','manufacturing','home','education'].includes(role||'')&&/쇼핑몰|공식몰|전문몰|온라인몰|스토어|\bshop\b|\bstore\b/i.test(identity)?'commerce':purpose.kind;
  const business=purpose.business?.id;
  let profile=business==='hairpieces_wigs'||business==='custom_apparel'?business:kind==='commerce'?'commerce':role==='manufacturing'?'manufacturing':book.local&&place&&place.sector!=='local'?place.sector:business||book.industry||book.id;
  // Preserve comparable trades when a more detailed diagnosis is available.
  const serviceFamilies:Record<string,string>={
    photo_studio:'event',tax_office:'accounting',audit_firm:'accounting',labor_office:'professional',
    patent_office:'professional',registry_office:'legal',pipe_service:'home_service',
    cleaning_service:'home_service',appliance_care:'home_service',moving_service:'home_service',
  };
  profile=serviceFamilies[profile]??profile;
  if(profile.startsWith('place_'))profile=profile.slice(6);
  if(profile==='organization'&&role==='manufacturing')profile=role;
  const repair=['home','home_service'].includes(profile)
    ?place?.repair||captureRepairContext({headings:[...data.h1,data.title],description:eligibleMetadata(data.description),lines:providerBody(data).split(/\n+/u),address:place?.address||'',detailPage:new URL(data.finalUrl).pathname!=='/'})
    :undefined;
  const specialties=repair?[]:providerSpecialties(profile,data);
  const declaredFocus=serviceSpecialties(profile,headings,providerBody(data));
  const serviceFocus=repair?.services||(declaredFocus.length?declaredFocus:serviceSpecialties(profile,identity));
  const inventory=[...data.productDiscovery?.sources||[],...data.productContext?.sources||[]].filter(p=>sameSite(p.url,data.finalUrl));
  const items=profile==='commerce'?retailItems(identity,inventory,data.finalUrl):[];
  const formats=kind==='commerce'?retailFormats([identity,providerBody(data),...inventory.map(p=>p.name)].join('\n')):[];
  const season=place?.seasonal?.profiles.map(p=>p.id)||[];
  if(season.length&&purpose.kind!=='commerce'&&!['agency','software','manufacturing'].includes(profile))specialties.push(...season.map(s=>'season:'+s));
  const headingDestinations=SKI_DESTINATIONS.filter(d=>d.aliases.test(headings));
  const destinations=specialties.includes('season:ski')?(headingDestinations.length?headingDestinations.map(d=>d.id):place?.seasonal?.destinations.map(d=>d.id)||[]):[];
  const fortuneConsult=profile==='fortune_consultation';
  const fortuneText=fortuneConsult?classificationText([identity,providerBody(data)].join('\n')):'';
  const nationwide=repair?(!repair.areas.length&&/전국\s*(?:출장|출동)/u.test(identity)):profile==='fortune_digital'||(fortuneConsult?fortuneRemote.test(fortuneText):/(?:전국|온라인|비대면)\s*(?:출장|서비스|상담|수업|교육|진료|지원)/.test(identity));
  const local=(localProfiles.has(profile)&&!nationwide)||(fortuneConsult&&fortuneVisit.test(fortuneText));
  const location=repair?repair.areas[0]:local?(observedArea(place?.address,place?.name||headings)||observedArea('',eligibleMetadata(data.description))):undefined;
  const area=location?.area||'';
  return {version:1,sourceUrl:data.finalUrl,kind,profile,...(repair?{repair}:{}),label:repair?.services[0]||profiles[profile]||purpose.business?.label||book.label,specialties:[...new Set(specialties)].slice(0,16),...(serviceFocus.length?{serviceSpecialties:serviceFocus}:{}),...(formats.length?{retailFormats:formats}:{}),...(items.length?{retailItems:items}:{}),area,...(location&&place?.branchHosts?.length?{branchHosts:place.branchHosts}:{}),...(location?.district?{district:location.district}:{}),destinations:destinations.slice(0,6),nationwide};
}

/** Older scopes may omit specialties; retained original metadata can fill them. */
export function refineStoredCompetitionScope(saved:CompetitionScope|undefined,input:Input):CompetitionScope{
  if(!saved)return buildCompetitionScope(input);
  const focus=saved.serviceSpecialties||serviceSpecialties(saved.profile,providerIdentity(input),providerBody(input));
  const items=saved.retailItems||(saved.profile==='commerce'?retailItems(providerIdentity(input),[],input.finalUrl||input.url):[]);
  return {...saved,...(items.length?{retailItems:items}:{}),specialties:saved.specialties.length?saved.specialties:providerSpecialties(saved.profile,input).slice(0,16),
    ...(focus.length?{serviceSpecialties:focus}:{})};
}

const equivalent=[['corp_cargo','international_logistics'],['home','home_service'],['legal','accounting','professional'],['hospitality','lodging'],['travel','travel_booking'],['medical_consulting','agency']];
const known=(scope:CompetitionScope)=>!['service','unknown','mixed','organization'].includes(scope.profile)&&scope.kind!=='unknown';
export function competitionMismatch(own:CompetitionScope,candidate:CompetitionScope,strict=true):string|undefined{
  if(candidate.profile==='public_service'&&own.kind!=='public_service')return '후보 URL에 자사의 제공 방식과 다른 공공·지원 안내가 확인됨';
  if(!['content','public_service','unknown'].includes(own.kind)&&candidate.kind==='content')return '콘텐츠 페이지에서 자사와 같은 제공 업무를 확인하지 못함';
  if(['commerce','mixed'].includes(own.kind)&&['content','education','public_service'].includes(candidate.kind))return '상품 판매 업체와 정보·교육 페이지의 사업 유형이 다름';
  if(own.kind==='commerce'&&candidate.kind!=='commerce'&&candidate.kind!=='mixed'&&candidate.kind!=='unknown')return '자사는 상품 판매형이며 후보는 다른 제공 방식의 업체';
  if(!['commerce','mixed','unknown'].includes(own.kind)&&candidate.kind==='commerce')return '자사는 서비스·기관형이며 후보는 상품 판매형';
  if(own.retailItems?.length&&(strict||candidate.retailItems?.length)&&!own.retailItems.some(item=>candidate.retailItems?.includes(item)))return '같은 상품 대분류 안에서 공통 세부 품목을 확인하지 못함';
  if(own.retailFormats?.length&&!own.retailFormats.some(format=>candidate.retailFormats?.includes(format))&&(strict||candidate.retailFormats?.length))return '해외직구·정기구독 등 같은 판매 방식이 확인되지 않음';
  const editorialComparison=own.kind==='content'&&candidate.kind==='content'&&(own.profile==='editorial'||candidate.profile==='editorial');
  if(known(own)&&!editorialComparison){
    if(known(candidate)&&own.profile!==candidate.profile&&!equivalent.some(g=>g.includes(own.profile)&&g.includes(candidate.profile)))return `실제 제공 업무 불일치: 자사 ${own.label} · 후보 ${candidate.label}`;
    if(strict&&!known(candidate))return '후보 원문에서 자사와 같은 제공 업무를 확인하지 못함';
  }
  if(own.serviceSpecialties?.length){
    const offered=candidate.serviceSpecialties||[];
    if(!own.serviceSpecialties.some(service=>offered.includes(service))&&(strict||offered.length>0))return '같은 세부 서비스를 후보 원문에서 확인하지 못함';
  }
  if(own.repair&&candidate.repair&&own.repair.areas.length){
    if(candidate.repair.areas.length&&repairAreaMatch(own.repair,candidate.repair))return;
    if(strict||candidate.repair.areas.length)return '후보 원문에서 겹치는 출장 지역 또는 사업장 지역을 확인하지 못함';
  }
  // A shared seasonal label cannot hide a conflicting service (and vice versa).
  for(const seasonal of [false,true]){
    const requested=own.specialties.filter(s=>s.startsWith('season:')===seasonal),offered=candidate.specialties.filter(s=>s.startsWith('season:')===seasonal);
    if(requested.length&&!requested.some(s=>offered.includes(s))&&(strict||offered.length))return '세부 제공 업무 또는 시즌 서비스가 다르거나 원문 근거가 부족함';
  }
  if(own.destinations.length&&!own.destinations.some(s=>candidate.destinations.includes(s))&&(strict||candidate.destinations.length))return '스키장·이용 목적지가 다르거나 후보의 해당 지역 운영 근거가 부족함';
  if(own.profile==='fortune_consultation'&&candidate.profile===own.profile){
    if(own.nationwide&&!candidate.nationwide&&(strict||candidate.area))return '전화·채팅 등 자사와 같은 원격 상담 방식을 확인하지 못함';
    if(!own.nationwide&&own.area&&!candidate.area&&(strict||candidate.nationwide))return '방문 상담 후보의 지역을 확인하지 못함';
  }
  if(own.district&&!own.nationwide&&!own.destinations.length&&((strict&&!candidate.area)||(candidate.area&&candidate.area!==own.area)))return '같은 도시에서 제공하는 업체 원문을 확인하지 못함';
  if(own.area&&(own.profile==='fortune_consultation'?!(own.nationwide&&candidate.nationwide):!candidate.nationwide)){
    const sameDestination=own.destinations.some(id=>candidate.destinations.includes(id));
    const overlap=candidate.area?(own.area===candidate.area||own.area.startsWith(candidate.area+' ')||candidate.area.startsWith(own.area+' ')):sameDestination;
    if(!overlap&&(strict||candidate.area))return '지역 서비스의 운영 지역이 다르거나 후보 원문에서 해당 지역을 확인하지 못함';
  }
}

/** A client noun cannot be the whole query for a provider with a clear role. */
export function scopeAllowsKeyword(query:string,scope?:CompetitionScope):boolean{
  if(!scope)return true;
  if(scope.profile===academyId)return academyKeywords(scope.specialties,query).some(term=>term.replace(/\s/g,'').toLowerCase()===query.replace(/\s/g,'').toLowerCase());
  if(scope.repair)return repairServices(query).some(s=>scope.repair!.services.includes(s));
  const queryRegion=scope.area&&!scope.nationwide?observedArea('',query):undefined;
  if(queryRegion&&queryRegion.area!==scope.area&&!scope.area.startsWith(queryRegion.area+' '))return false;
  if(profileTerms[scope.profile]&&['property_sales','franchise','startup','medical_consulting','study_abroad','business_services','event'].includes(scope.profile)&&!profileTerms[scope.profile].test(query))return false;
  const subjects=serviceSpecialties(scope.profile,query),knownSubjects=scope.serviceSpecialties||[];
  if(knownSubjects.length&&subjects.length&&!subjects.some(service=>knownSubjects.includes(service)))return false;
  if(scope.profile==='commerce'&&scope.specialties.length){
    const items=retailItems(query,[],scope.sourceUrl);
    if(items.length&&scope.retailItems?.length&&!items.some(item=>scope.retailItems?.includes(item)))return false;
    const families=retailFamilies(query,[],scope.sourceUrl);
    if(families.length&&!families.some(family=>scope.specialties.includes(family)))return false;
    if(!families.length&&/^(?:(?:[가-힣]{2,10})\s+)?(?:치과|병원|의원|미용실|학원|식당|숙박|호텔|법률사무소)(?:\s*(?:예약|상담|추천))?$/u.test(query.trim()))return false;
  }
  if(scope.profile==='hairpieces_wigs')return hairGoodsTopic.test(query)&&!/모발\s*이식|탈모\s*(?:약|치료|클리닉)|두피\s*시술/.test(query);
  if(scope.profile.startsWith('fortune_'))return (fortuneTopic.test(query)||/^궁합$/.test(query.trim()))&&!(scope.profile==='fortune_digital'&&/상담|점집|철학관/.test(query));
  if(!['insurance','finance','unknown','service','mixed'].includes(scope.profile)&&/^(?:(?:자동차|차량|여행|배상책임)\s*)?보험(?:\s*(?:가입|상담|보장|보장\s*분석))?$/.test(query.trim()))return false;
  if(scope.profile==='medical'&&/^(?:호주산?\s*)?(?:영양제|건강식품|건강기능식품)$/.test(query.trim()))return false;
  if(scope.profile==='rental'&&!/렌탈|렌털|렌터카|렌트|대여|강습|rental/i.test(query))return false;
  const localRoleTerms:Record<string,RegExp>={event:/촬영|사진관|웨딩|예식|행사|스튜디오|대관|파티룸/,funeral:/장례|추모|봉안|상조/,living:/세탁|수선|수리|인쇄|도장|택배|보관|수거/,accounting:/세무|회계|기장|신고|노무|특허|변리/};
  if(localRoleTerms[scope.profile]&&!localRoleTerms[scope.profile].test(query))return false;
  const roleTerms:Record<string,RegExp>={international_logistics:/이사|물류|운송|포워딩|통관|freight|relocation|logistics/i,agency:/광고|마케팅|브랜딩|제작|대행/,medical_consulting:/컨설팅|마케팅|광고|개원/,software:/소프트웨어|솔루션|시스템|SaaS|프로그램/i,manufacturing:/제조|생산|공장|가공/,home:/시공|인테리어|리모델링|청소|소독|방역|수리|누수|이사|해충\s*(?:방제|퇴치)/,education:/교육|학원|수업|강의|과정|수강|학교|클래스/};
  return !roleTerms[scope.profile]||roleTerms[scope.profile].test(query);
}

export function eligibleMetadata(text:string|undefined):string{
  return text&&!isContextOnlyEvidence('',text)?classificationText(text):'';
}

/** Search seeds come from the page's verified offering vocabulary. */
export function scopedSearchTerms(text:string,scope:CompetitionScope|undefined):string[]{
  if(!scope)return [];
  if(scope.profile===academyId)return academyKeywords(scope.specialties,text);
  if(scope.profile==='commerce')return retailSearchTerms(text,[...scope.specialties,...scope.retailItems||[],...scope.retailFormats||[]]);
  if(scope.repair)return repairServices(text).filter(s=>scope.repair!.services.includes(s));
  const rule=profileTerms[scope.profile];
  return rule?[...text.matchAll(new RegExp(rule.source,rule.flags+'g'))].map(match=>match[0]):[];
}

export function competitionScopeLabel(scope:CompetitionScope):string{
  const season=scope.specialties.find(s=>s.startsWith('season:'))?.slice(7);
  const label=season&&seasonalProfile(season)?.label||scope.label;
  const destinations=scope.destinations.map(id=>SKI_DESTINATIONS.find(d=>d.id===id)?.label||id).filter(label=>!scope.area.split(' ').includes(label));
  return [...new Set([label,...scope.specialties.filter(s=>!s.startsWith('season:')),...scope.retailItems?.slice(0,5)||[],...scope.serviceSpecialties||[],...scope.retailFormats||[],areaLabel(scope),...destinations])].filter(Boolean).join(' · ');
}

/** Compare every advertised area, keeping a same-city match only if at least
 * one scope actually describes the whole city. Office addresses are weaker. */
export function repairAreaMatch(own:RepairContext,other:RepairContext){
  return own.areas.flatMap(a=>other.areas.flatMap(b=>{
    const ownJobs=a.services||own.services,otherJobs=b.services||other.services;
    if(!ownJobs.some(job=>otherJobs.includes(job)))return [];
    if(a.area!==b.area||a.town&&b.town&&a.town!==b.town||a.district&&b.district&&a.district!==b.district)return [];
    const rank=(a.town&&b.town?6:a.district&&b.district?4:2)-(b.source==='사업장 주소'?1:0);
    return [{area:b,rank}];
  })).sort((a,b)=>b.rank-a.rank)[0];
}
