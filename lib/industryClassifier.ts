import {domesticBusiness} from './domesticBusiness';
import {industrialProducts} from './industrialProducts';
import {organizationEvidence} from './organizationEvidence';
import {shopOverview,retailHeadline} from './shopOverview';
import {overviewEvidence} from './overviewEvidence';
import {retailEvidence} from './retailEvidence';
import {offeringFromSources} from './offerEvidence';
import {catalogIdentity,catalogFallback} from "./catalogIdentity";
import {visitorDecision} from './visitorEvidence';
import {companyDecision} from './companyEvidence';
import {serviceDecision} from './serviceEvidence';
import {pageSignal,signalDecision} from './pageSignals';
import {repairServices} from './homeRepair';
import {INDUSTRY_LABELS} from './industryCategory';
export {INDUSTRY_LABELS} from './industryCategory';
import {industryDocuments,isIndustryOverview} from './industrySourceScope';
import {isEditorialPage} from './pageRole';
import {retailFamilies,retailItems,verifiedRetailCollection} from './retailOffer';
import {placeSector} from './localPlaceCatalog';
import {directIndustries} from './providerClaims';
import {keywordList} from './industryLanguage';
import {providerIdentity,ownBusinessRole,providerBody,classificationText,isExcludedOffering,isContextOnlyEvidence} from './websiteIdentity';
import { ExtractedWebsiteData } from "./extractWebsite";
import { IndustryCategory } from "./reportSchema";
import {analyzeWebsitePurpose,isNonCommerce} from './websitePurpose';
import {sameSite} from './siteIdentity';
import type {IndustryDecision,IndustryEvidence,IndustryOfferPage} from './industryDecisionSchema';
import {isSecondarySection,isOtherBranch} from './websiteIdentity';
import {nonCommercePlaybook} from './nonCommercePlaybook';

// Use the same identity chosen for the report. Client examples and seasonal
// product mentions must not replace a professional service or commerce model.
const PLACE_INDUSTRIES:Partial<Record<string,IndustryCategory>>={
  pharmacy:'medical',finance:'finance',medical:'medical',legal:'legal',professional:'legal',
  veterinary:'pet',pet_care:'pet',pet_store:'pet',cafe:'food',restaurant:'food',
  lodging:'travel',travel:'travel',beauty:'beauty',education:'education',fitness:'sports',
  automotive:'automotive',home_service:'interior',real_estate:'realestate',retail:'commerce',
  event:'event',rental:'rental',
};
const SEASON_INDUSTRIES:Partial<Record<string,IndustryCategory>>={
  ski:'sports',snow_ice:'sports',water_leisure:'sports',surf_dive:'sports',beach_pool:'sports',
  camp_picnic:'travel',strawberry:'travel',harvest:'travel',flowers_foliage:'travel',fishing_tidal:'travel',
  winter_car:'automotive',season_event:'travel',seasonal_food:'food',cooling:'interior',
};
const SERVICE_INDUSTRIES:Partial<Record<string,IndustryCategory>>={
  software:'it_service',agency:'consulting',accounting:'legal',home:'interior',home_service:'interior',
  hospitality:'travel',real_estate:'realestate',fitness:'sports',study_abroad:'education',
  education:'education',content:'media',community:'media',event:'event',rental:'rental',hiring:'business_services',
};

const CATEGORY_HINTS: Record<IndustryCategory, string[]> = {
  education: ["학원", "강의", "수업", "교육", "과외", "온라인 클래스", "코딩스쿨", "수강", "튜터", "유학", "어학연수", "academy", "school", "course"],
  medical: ["병원", "의원", "클리닉", "진료", "치과", "한의원", "의료", "hospital", "clinic", "medical"],
  commerce: ["쇼핑", "매장", "판매", "브랜드", "제품", "shop", "store"],
  realestate: ["부동산", "아파트", "매매", "전세", "월세", "분양", "임대", "estate", "realtor"],
  legal: ["법무", "변호사", "세무사", "노무사", "법률", "소송", "상담", "lawyer", "attorney"],
  beauty: ["미용", "뷰티", "네일", "왁싱", "피부관리", "메이크업", "미용실", "salon", "beauty"],
  food: ["음식점", "카페", "레스토랑", "맛집", "배달", "delivery", "restaurant", "cafe"],
  travel: ["여행", "숙박", "호텔", "펜션", "리조트", "관광", "투어", "travel", "hotel"],
  logistics: ["해외이사", "귀국이사", "국제운송", "국제물류", "포워딩", "해상운송", "항공운송", "freight", "relocation"],
  it_service: ["SaaS", "소프트웨어", "앱", "플랫폼", "솔루션", "개발", "cloud", "app"],
  manufacturing: ["제조", "공장", "생산", "산업재", "부품", "설비", "manufacturing"],
  finance: ["금융", "은행", "보험", "투자", "대출", "카드", "finance", "banking"],
  consulting: ["컨설팅", "마케팅", "광고", "대행", "에이전시", "consulting", "agency"],
  media: ["미디어", "콘텐츠", "매거진", "블로그", "유튜브", "뉴스", "media", "content"],
  sports: ["헬스", "요가", "필라테스", "PT", "피트니스", "골프", "gym", "fitness"],
  pet: ["반려동물", "강아지", "고양이", "펫", "동물병원", "사료", "pet", "dog"],
  automotive: ["자동차", "정비", "튜닝", "중고차", "렌트카", "auto", "car"],
  parenting: ["육아", "유아", "아동", "베이비", "장난감", "kids", "baby"],
  interior: ["인테리어", "리모델링", "건축", "설계", "가구", "청소", "입주청소", "이사청소", "누수", "해충방제", "해충퇴치", "interior", "design"],
  event: ["웨딩", "촬영", "예식", "사진관", "행사 대관"],
  rental: ["렌탈", "렌털", "대여", "공유오피스"],
  business_services: ["시설 경비", "시설 관리", "사업장 보안", "건물 관리", "인력 파견", "헤드헌팅"],
  ecommerce: ["온라인 쇼핑몰", "이커머스", "장바구니", "결제", "cart", "checkout"],
  fortune: [],
  etc: [],
};

// Keep each evidence channel separate. A repeated meta/OG description is one observation.
const broadHints=new Set(['브랜드','제품','매장','상담','앱','플랫폼','콘텐츠','설계','카드','app','store','shop','content']);
const concreteHints=(category:IndustryCategory)=>CATEGORY_HINTS[category].filter(h=>!broadHints.has(h));
function matchingHints(text:string,hints:string[]){
  return hints.filter(h=>/^[a-z ]+$/i.test(h)?new RegExp('\\b'+h.replace(/ /g,'\\s+')+'\\b','i').test(text):text.toLowerCase().includes(h.toLowerCase()));
}
type IndustryInput=Parameters<typeof analyzeWebsitePurpose>[0]&Partial<Pick<ExtractedWebsiteData,'ogTitle'|'collectionNotice'>>;
function industrySources(data:IndustryInput){
  const eligible=(s:string|undefined)=>s&&!isContextOnlyEvidence('',s)&&!keywordList(s)?classificationText(s):'';
  const names=[data.title,...data.h1||[],data.ogTitle].map(eligible).filter(Boolean);
  const meta=[...new Set([data.description,data.ogDescription].map(eligible).filter(Boolean))];
  const body=providerBody(data).slice(0,6000).split(/\n+/).map(eligible).filter(Boolean);
  const primary=[...names,...meta];
  const independent=body.map(line=>primary.reduce((v,p)=>v.split(p).join(' '),line)).filter(line=>line.trim()&&!primary.some(p=>p.includes(line.trim())));
  return {names,meta,body,independent};
}

/**
 * 키워드 기반 빠른 예비 분류 (AI 호출 전 힌트)
 */
export function classifyIndustryFromEvidence(data:IndustryInput,purpose=analyzeWebsitePurpose(data)): IndustryCategory | null {
  if(purpose.community)return 'media';
  if(purpose.business)return purpose.business.industry;
  if(isNonCommerce(purpose)&&ownBusinessRole(data)==='manufacturing')return 'manufacturing';
  if(isNonCommerce(purpose)&&purpose.sector){
    const categories:Record<NonNullable<typeof purpose.sector>['id'],IndustryCategory>={legal:'legal',medical:'medical',medical_consulting:'consulting',property_sales:'realestate',insurance:'finance',rehabilitation:'legal',startup:'consulting',franchise:'consulting'};
    return categories[purpose.sector.id];
  }
  if(isNonCommerce(purpose)){
    const place=data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence;
    const book=nonCommercePlaybook(purpose,providerIdentity(data),place);
    const season=book.id.startsWith('season_')?SEASON_INDUSTRIES[book.id.slice(7)]:undefined;
    if(!season&&place?.sector==='rental'&&/렌터카|렌트카|(?:자동차|차량)\s*대여/.test(providerIdentity(data)))return 'automotive';
    const localSector=book.local&&(place?.sector||book.id.replace(/^place_/,''));
    const specialty=book.id==='study_abroad'?SERVICE_INDUSTRIES[book.id]:undefined;
    const local=localSector?PLACE_INDUSTRIES[localSector]:undefined;
    const category=season||specialty||local||book.industry||SERVICE_INDUSTRIES[book.id];
    if(category)return category;
    // A concrete local business without a benchmark category must not fall
    // through to incidental words such as insurance in its operating terms.
    if(book.local&&place&&place.sector!=='local')return 'etc';
  }
  if(data.productContext?.sources.length&&(data.productContext.commerce===true||data.productContext.discovery==='public_catalog'))return 'ecommerce';
  if(purpose.kind==='commerce'&&(ownBusinessRole(data)==='retail'||data.productDiscovery?.sources.some(product=>sameSite(product.url,data.finalUrl||data.url))))return 'ecommerce';
  const sources=industrySources(data);
  if(purpose.declaredIndustry)return purpose.declaredIndustry.category;
  const scores=Object.keys(CATEGORY_HINTS).map(key=>{
    const category=key as IndustryCategory,hints=concreteHints(category);
    const nameHits=matchingHints(sources.names.join(' '),hints).length;
    const metaHits=matchingHints(sources.meta.join(' '),hints).length;
    const bodyHits=matchingHints(sources.independent.join(' '),hints).length;
    const eligible=nameHits>=2||nameHits>=1&&(metaHits>=1||bodyHits>=1)||metaHits>=1&&bodyHits>=1||bodyHits>=3;
    return {category,score:nameHits*5+Math.min(3,metaHits)*2+Math.min(3,bodyHits),eligible};
  }).filter(s=>s.eligible).sort((a,b)=>b.score-a.score);
  if(scores[0]&&scores[0].score>(scores[1]?.score||0))return scores[0].category as IndustryCategory;
  return null;
}

const roleCategories={agency:'consulting',software:'it_service',manufacturing:'manufacturing',home:'interior',education:'education',retail:'ecommerce'} as const;
const comparableCategory=(category:IndustryCategory)=>category==='commerce'?'ecommerce':category;

function providerClaims(row:IndustryEvidence){
  const text=classificationText(row.text);
  const explicit=directIndustries(text);
  if(explicit.length||!['title','heading'].includes(row.field))return explicit;
  const role=ownBusinessRole({title:text});
  if(role)return [roleCategories[role]];
  if(/(?:동물병원|동물의료센터)(?:\s|$)/.test(text))return ['pet'] as const;
  if(/(?:법무법인|법률사무소|법무사)(?:\s|$)/.test(text))return ['legal'] as const;
  if(/(?:병원|의원|치과|한의원|클리닉)(?:\s*[|·-]|$)/.test(text))return ['medical'] as const;
  return [];
}

/** Authorize industry-specific output from first-party statements and products only. */
export function reviewIndustry(input:IndustryInput):IndustryDecision{
  const sourceUrl=input.finalUrl||input.url;
  const data={...input,businessDocuments:industryDocuments(sourceUrl,input.businessDocuments)};
  if(!sameSite(sourceUrl,data.url)&&!sameSite(data.url,sourceUrl))return {status:'review',reason:'redirected',sourceUrl,evidence:[]};
  // Domain reports can mirror a merchant's entire title and meta description.
  // Treat their own audit fields as stronger page-role evidence.
  const intro=data.bodyText.slice(0,2400);
  if(/(?:meta data analysis|website analysis|website overview|website report)/i.test(intro)&&
    /domain name\s*:/i.test(intro)&&/registrar url\s*:/i.test(intro)&&/domain extension\s*:|seo issue/i.test(intro))
    return {status:'review',reason:'insufficient',sourceUrl,evidence:[]};
  if(data.collectionNotice)return {status:'review',reason:'restricted',sourceUrl,evidence:[]};
  const organization=organizationEvidence(data);
  // A labelled investor site can also be an operating company. An affiliate
  // footer is weaker evidence than its own products and production process.
  if(organization&&!(organization.status==='matched'&&organization.label==='기업집단·복수 사업'))return organization;
  const holding=/그룹은|그룹의공식|그룹을|지주사|그룹$|그룹홈|홀딩스|지주회사|그룹공식|공식그룹|금융지주|금융그룹|그룹홈페이지|holdings|기업들에투자|그룹입니다|그룹사소개|groupofficial|holdingcompany/i.test((data.title+data.description).replace(/\s/g,''));
  const koreanContent=/\.kr$/i.test(new URL(sourceUrl).hostname)||/[가-힣]/.test(data.title+data.description+data.bodyText.slice(0,3000));
  const parent=organization&&(holding||!koreanContent||/그룹(?:$|\s*공식|\s*[-|])|group/i.test(data.title)||/그룹의\s*지주회사/.test(data.bodyText));
  if(parent&&organization)return organization;
  const domestic=domesticBusiness(data);
  // Prefer a specific product and its corroborating technical detail to a broad sector.
  const specialist=domestic&&['산업용 펌프·유체 설비','항온항습기·환경 시험 장비','수산물·해조류 가공식품','산업용 가공·자동화 설비','에어커튼·공조 기기','교육·실습 장비','포장기계·충진 설비','금속 표면처리·정밀가공','실험실 장비·시험 기기','태양광·신재생에너지 설비','이차전지 생산 장비','반도체 설계·소자','측정공구·수공구 제조','산업용 밸브·배관 부품','산업용·특수 가스','식품 원료·소금 제조','방송·음향 설비','스포츠 바닥재·인조잔디'].includes(domestic.label);
  const instrument=domestic?.label==='센서·측정 장비'&&/산업용\s*계측기/.test(data.description);
  const processClaim=domestic&&(
    domestic.label==='철강·금속 가공'&&/단조|정밀냉연/.test(data.title)||
    domestic.label==='식품·음료 제품'&&domestic.evidence.some(e=>/beverage\s*manufacturer|식음료\s*제조기업/i.test(e.text))||
    domestic.label==='가구·공간 제품'&&/가구/.test(data.title)&&/원목가구|조달가구/.test(data.description)||
    domestic.label==='디스플레이·조명'&&/모니터/.test(data.title));
  const supplier=domestic&&(specialist||instrument||processClaim||domestic.category!=='manufacturing'||domestic.label.endsWith(' 제조·유통')&&/자체공장|직영몰|직접생산|자사몰|공장직영|제조(?:와|및)?유통|원두납품|커피원두제조/.test((data.title+' '+data.description).replace(/\s/g,'')))
    ?domestic:industrialProducts(data)??domestic;
  // A list of affiliates does not establish that the operator is a holding
  // company when two separate product lines name the same production field.
  if(organization&&(/계열사.{0,3}관계사/.test(data.bodyText)||new Set(data.bodyText.match(/[가-힣]{2,8}사업(?=\s|$)/gm)).size>=3)){
    const productLines=supplier?.evidence.filter(x=>x.field==='body'&&/(?:재료|소재|부품|장비)\s*사업$/.test(x.text));
    if((!productLines||productLines.length<2)&&!(supplier?.status==='matched'&&supplier.label==='전기·소방·통신 설비 공사'&&supplier.evidence.some(e=>e.field==='title'||e.field==='description')))return organization;
  }
  const visitor=supplier??organization??visitorDecision(data)??catalogIdentity(data)??overviewEvidence(data);
  if(visitor)return visitor;
  const catalog=shopOverview(data);
  // Require explicit retail intent before overriding an ambiguous service or material term.
  if(catalog&&retailHeadline(data))return catalog;
  const signal=!data.communityContext&&!isEditorialPage(data)&&pageSignal(data);
  if(signal){
    if(signal.kind==='commerce'&&catalog)return catalog;
    const decision=signalDecision(signal);
    return decision.status==='matched'?retailEvidence(data,decision):decision;
  }
  const purpose=analyzeWebsitePurpose(data);
  const place=data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence;
  const rows:IndustryEvidence[]=[];
  const add=(field:IndustryEvidence['field'],value:string|undefined,url=sourceUrl)=>{
    const text=value?.replace(/\s+/g,' ').trim();
    if(!text||text.length<2||(field!=='product'&&keywordList(text))||isSecondarySection('',text,url)||!classificationText(text)||!sameSite(url,sourceUrl))return;
    if(!rows.some(row=>row.text===text.slice(0,240)))rows.push({field,text:text.slice(0,240),url});
  };
  add('title',data.title);
  data.h1.slice(0,4).forEach(text=>add('heading',text));
  add('description',data.description||data.ogDescription);
  // A clinic title may start with the branch name and end in a list of search terms.
  // Retain just the name when the same page also identifies the location and patient hours.
  if(keywordList(data.title)&&purpose.sector?.id==='medical'&&place?.sector==='medical'&&place.address){
    const prefix=data.title.match(/^([^|｜]+)[|｜]/u)?.[1].trim();
    const hours=place.signals.find(signal=>signal.key==='hours'&&/진료\s*시간/u.test(classificationText(signal.excerpt)));
    if(hours&&prefix===place.name&&placeSector('medical').identity.test(classificationText(prefix))){
      add('title',prefix);
      add('body',hours.excerpt);
    }
  }
  const primary=rows.filter(row=>row.field!=='body');
  const headings=rows.filter(row=>row.field==='title'||row.field==='heading');
  for(const line of providerBody(data).slice(0,7000).split(/\n+/u).slice(0,24)){
    for(const text of line.split(/(?<=[.!?。])\s+/u).slice(0,5)){
      if(!headings.some(row=>row.text.includes(text.trim())||text.trim()===row.text))add('body',text);
    }
  }
  const offerPages=new Map<IndustryOfferPage['category'],IndustryOfferPage>();
  const overview=isIndustryOverview(sourceUrl);
  for(const doc of data.businessDocuments){
    if(doc.source==='search_excerpt'||doc.url===sourceUrl||isOtherBranch(doc.title,place?.branch)||isSecondarySection(doc.title,'',doc.url))continue;
    const sections=doc.sections.filter(s=>!isSecondarySection(s.heading,s.text,doc.url)).slice(0,4);
    for(const section of sections)add('document',section.text,doc.url);
    if(overview&&!isIndustryOverview(doc.url)&&doc.title.trim()){
      const fromTitle=new Set(providerClaims({field:'title',text:doc.title,url:doc.url}).map(comparableCategory));
      const categories=[...new Set(sections.flatMap(s=>directIndustries(s.text)).map(comparableCategory))];
      const category=categories[0];
      const titleSupports=category&&(!fromTitle.size?matchingHints(classificationText(doc.title),concreteHints(category)).length>0:fromTitle.has(category));
      if(categories.length===1&&category!=='etc'&&titleSupports&&!offerPages.has(category)){
        offerPages.set(category,{category,url:doc.url,title:doc.title.trim().slice(0,160)});
      }
    }
  }
  const inventory=[...data.productDiscovery?.sources||[],...data.productContext?.sources||[]];
  for(const product of inventory){
    if(!/^(?:[+>›→\s]*더\s*보기|banner|배너|상품\s*(?:섬네일|썸네일)|상세\s*보기|상품\s*이미지|view\s*more)$/i.test(product.name.trim()))add('product',product.name,product.url);
  }
  const publication=isEditorialPage(data);
  if(!purpose.community&&(publication||purpose.kind==='public_service')&&primary.length){
    const kind=purpose.kind==='public_service'&&!publication?'public_service':'editorial';
    const label=kind==='editorial'?'정보·콘텐츠 페이지':'공공·지원 안내';
    return {status:'page_type',kind,label,sourceUrl,evidence:rows.filter(row=>row.field!=='document'&&row.field!=='product').slice(0,4)};
  }
  const shop=purpose.kind==='commerce'&&['purchase','subscribe'].includes(purpose.goal.key)&&purpose.goal.observed&&ownBusinessRole(data)==='retail';
  if(shop)for(const action of purpose.goal.evidence)add('action',action.text);

  const claims=(list:IndustryEvidence[])=>new Set(list.flatMap(row=>[...providerClaims(row)].map(comparableCategory)));
  const lead=claims(headings),confirmed=claims(rows.filter(row=>row.field==='body'||row.field==='document'));
  const allClaims=claims(rows);
  const collection=purpose.kind==='commerce'&&verifiedRetailCollection(data);
  const candidate=(shop||collection)&&!purpose.business?'ecommerce':classifyIndustryFromEvidence(data,purpose);
  const selected=candidate&&comparableCategory(candidate);
  // If headline and substantive copy agree, a stale description may be ignored.
  // A competing service declared in the headline or substantive copy still requires review.
  const corroborated=lead.size===1&&confirmed.size===1&&[...lead][0]===[...confirmed][0];
  const conflict=lead.size>1||confirmed.size>1||allClaims.size>1&&!corroborated;
  if(conflict&&!purpose.community&&!(collection&&!lead.size)){
    const evidence=rows.filter(row=>providerClaims(row).length).slice(0,4);
    if(offerPages.size>=2)return {status:'review',reason:'multiple_offers',sourceUrl,evidence,offerPages:[...offerPages.values()].slice(0,4)};
    return {status:'review',reason:'conflicting',sourceUrl,evidence};
  }
  if(!purpose.business&&!purpose.sector&&!purpose.community&&!shop&&!collection){
    const service=serviceDecision(data);
    if(service?.status==='review')return service;
    if(service?.status==='matched'&&(!allClaims.size||allClaims.has(comparableCategory(service.category))||
        service.category==='media'&&allClaims.size===1&&allClaims.has('event')))return service;
  }
  // Product families on first-party business pages outrank weak terms like
  // "개발" or "투자". Do not override an explicit provider or a shop.
  const catalogueOnly=(inventory.length>0||data.productDiscovery?.commerce)&&inventory.every(x=>x.kind==='catalog_product')&&
    !/결제|구매하기|주문하기|장바구니|판매가|공식몰|쇼핑몰|배송비|buy now|checkout/i.test([data.title,data.description,data.bodyText].join(' '));
  if(!purpose.community&&!purpose.business&&!publication&&!shop&&(!collection||catalogueOnly)&&
     !purpose.declaredIndustry&&(purpose.kind!=='commerce'||catalogueOnly)){
    const company=companyDecision(data);
    if(company?.status==='matched'&&(!allClaims.size||allClaims.has(comparableCategory(company.category)))){
      const heading=[data.title,...data.h1].join(' ');
      const medicalSupply=purpose.sector?.id==='medical'&&company.category==='manufacturing'&&
        /의료기기|의약품|제약|치과용|제품소개|치료제/.test(company.evidence.map(r=>r.text).join(' '))&&
        !/진료예약|진료안내|의료진|병원|의원|한의원|클리닉|진료시간/.test(heading.replace(/\s/g,''));
      const agency=purpose.sector?.id==='franchise'&&company.category==='consulting'&&/브랜드\s*빌더|마케팅\s*(?:대행|기업)/.test(data.description)&&!/가맹\s*(?:희망|신청|모집|개설)/.test(heading);
      if(!purpose.sector||medicalSupply||agency)return company;
    }
  }
  const specialists=[...purpose.business?.evidence||[],...purpose.sector?.evidence||[],...purpose.community?.evidence||[]];
  const direct=selected?rows.filter(row=>providerClaims(row).some(category=>comparableCategory(category)===selected)):[];
  const specialistEvidence=rows.filter(row=>specialists.some(s=>s.text.replace(/\s+/g,' ').includes(row.text)));
  const repair=selected==='interior'&&purpose.kind==='service'?place?.repair:undefined;
  const matched=selected?rows.filter(row=>matchingHints(classificationText(row.text),concreteHints(selected)).length||
    repair&&repairServices(classificationText(row.text)).some(s=>repair.services.includes(s))):[];
  const products=rows.filter(row=>row.field==='product');
  const verifiedProducts=products.length>0&&(purpose.kind==='commerce'||purpose.kind==='mixed'||data.productContext?.discovery==='public_catalog');
  const corroboratingFields=new Set(matched.map(row=>row.field==='heading'?'title':row.field));
  const specialistSupported=specialistEvidence.some(row=>row.field!=='description')||
    specialistEvidence.length>0&&corroboratingFields.size>=2;
  const explicitProvider=direct.some(row=>row.field!=='description'&&directIndustries(row.text).length>0);
  const placeSupported=!!(place?.sector&&place.sector!=='local'&&place.address&&matched.length);
  const supported=collection||specialistSupported||shop||verifiedProducts||explicitProvider||corroboratingFields.size>=2||placeSupported;
  if(!candidate||candidate==='etc'||!supported)return catalogFallback(data)??catalog??(!publication&&!shop&&!collection&&!purpose.community&&!data.productContext?.commerce?offeringFromSources(data):undefined)??{status:'review',reason:'insufficient',sourceUrl,evidence:primary.slice(0,2)};
  const actions=rows.filter(row=>row.field==='action');
  const evidence=[...new Set([...specialistEvidence,...direct,...actions,...(verifiedProducts?products:[]),...matched])].slice(0,4);
  const marketplace=purpose.kind==='commerce'&&/온라인\s*쇼핑|오픈\s*마켓|종합\s*쇼핑/.test(data.description)&&
    /전체\s*카테고리/.test(data.bodyText)&&/판매자|셀러|슈퍼딜|입점\s*신청/.test(data.description+' '+data.bodyText)&&products.length>=2&&
    !/전문\s*(?:몰|쇼핑)|반려|여성의류|의류전문/.test(data.title+' '+data.description);
  const families=marketplace?['종합 쇼핑']:purpose.kind==='commerce'?retailFamilies(providerIdentity(data),inventory,sourceUrl):[];
  const local=place&&isNonCommerce(purpose)&&(PLACE_INDUSTRIES[place.sector]===candidate||place.sector==='rental'&&candidate==='automotive')
    ?place.sector==='rental'?(candidate==='automotive'?'렌터카·차량 대여':INDUSTRY_LABELS.rental):placeSector(place.sector).label
    :undefined;
  const items=purpose.kind==='commerce'?retailItems(providerIdentity(data),inventory,sourceUrl):[];
  if(families.length&&!products.length){
    const description=primary.find(r=>r.field==='description'&&retailFamilies(r.text,[],sourceUrl).length);
    if(description&&!evidence.includes(description)&&evidence.length<4)evidence.push(description);
  }
  const retail=families[0]==='종합 쇼핑'?'종합 쇼핑몰':families.length===1?`${families[0]} 판매`:undefined;
  const label=(local&&place?.repair?.services[0])||purpose.business?.label||purpose.sector?.label||(purpose.community?'커뮤니티':retail||local||INDUSTRY_LABELS[candidate]);
  if(catalog&&candidate==='ecommerce'&&!families.length&&!purpose.business&&!purpose.sector&&!purpose.community)return catalog;
  return retailEvidence(data,{status:'matched',category:candidate,sourceUrl,label,evidence,...(items.length?{retailItems:items}:{}),...(families.length>1?{retailSpecialties:families.slice(0,8)}:{})});
}

/** A model suggestion must cite literal eligible page text, never invent a basis. */
export function groundedIndustrySuggestion(value:unknown,data:Parameters<typeof industrySources>[0]):IndustryCategory{
  if(!value||typeof value!=='object')return 'etc';
  const result=value as Record<string,unknown>,category=String(result.category||'etc').toLowerCase();
  if(!Object.hasOwn(INDUSTRY_LABELS,category)||category==='etc')return 'etc';
  const evidence=typeof result.evidence==='string'?result.evidence.replace(/\s+/g,' ').trim():'';
  if(evidence.length<4||evidence.length>200||isExcludedOffering(evidence))return 'etc';
  const sources=industrySources(data);
  const hints=concreteHints(category as IndustryCategory);
  const containsQuote=(s:string)=>s.replace(/\s+/g,' ').includes(evidence);
  const direct=directIndustries(evidence);
  const matchesClaim=direct.length===1&&direct[0]===category;
  if(!matchesClaim&&!matchingHints(classificationText(evidence),hints).length)return 'etc';
  if([...sources.names,...sources.independent].some(containsQuote))return category as IndustryCategory;
  if(!sources.meta.some(containsQuote))return 'etc';
  const supported=matchingHints([...sources.names,...sources.independent].join(' '),hints).length>0;
  return supported||matchesClaim?category as IndustryCategory:'etc';
}

export async function classifyIndustry(data:ExtractedWebsiteData):Promise<IndustryCategory>{
  const decision=data.industryDecision||reviewIndustry(data);
  return decision.status==='matched'?decision.category:'etc';
}

export function industryLabel(cat: IndustryCategory): string {
  return INDUSTRY_LABELS[cat] || "기타";
}
