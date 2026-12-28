import {academyId} from './languageAcademy';
import {industryGuide} from './industryGuides';
import {shopOverview} from './shopOverview';
import {visitorFor} from './visitorProfiles';
import {companyFor} from './companyFields';
import {serviceFor} from './serviceProfiles';
import {pageSignal} from './pageSignals';
import {directIndustries} from './providerClaims';
import {retailFormats,retailSubscriptionAction,verifiedRetailCollection} from './retailOffer';
import {IndustryCategorySchema,INDUSTRY_LABELS} from './industryCategory';
import {bareIndustryTag,keywordList} from './industryLanguage';
import {providerIdentity,ownBusinessRole,isSecondarySection,classificationText,purposeSchemaTypes,isOtherBranch} from './websiteIdentity';
import type {LocalPlaceEvidence} from './localPlaceSchema';
import {isConsentBoilerplate} from './contentBoilerplate';
import {sameSite} from './siteIdentity';
import {z} from 'zod';
import type {ExtractedWebsiteData} from './extractWebsite';
import {NonCommerceSectorSchema,analyzeNonCommerceSector,sectorActionPattern} from './nonCommerceSectors';
import {BusinessContextSchema,analyzeBusinessContext,businessPrompt} from './businessContext';
import {firstPartyFortuneTools,fortuneStart,fortunePricing,hasFortuneOverview} from './fortuneService';
import {medicalPrompt} from './medicalAudit';
import {isEditorialPage} from './pageRole';
import {industryReviewMessage} from './industryDecisionSchema';
import {CommunityContextSchema,communityChecks} from './communityContext';

export const PurposeKindSchema=z.enum(['commerce','service','organization','education','content','public_service','mixed','unknown']);
const purposeUrl=z.string().max(4000).url().refine(value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password;}catch{return false;}});
const source=z.object({text:z.string().max(600),locator:z.union([z.string().max(1000),purposeUrl])});
export const WebsitePurposeSchema=z.object({
  version:z.literal(1),kind:PurposeKindSchema,label:z.string().max(100),sourceUrl:purposeUrl,
  capturedAt:z.string().datetime().optional(),evidence:z.array(source).max(8),
  goal:z.object({key:z.enum(['purchase','contact','booking','application','download','subscribe','start','read','unknown']),label:z.string().max(100),observed:z.boolean(),evidence:z.array(source).max(4)}),
  pricingObserved:z.boolean(),note:z.string().max(1000),
  checks:z.array(z.object({id:z.string().max(80),label:z.string().max(150),status:z.enum(['observed','review','not_applicable']),evidence:z.array(source).max(3),guide:z.string().max(1200)})).max(8),
  declaredIndustry:z.object({category:IndustryCategorySchema,evidence:source}).optional(),
  sector:NonCommerceSectorSchema.optional(),
  business:BusinessContextSchema.optional(),
  community:CommunityContextSchema.optional(),
});
export type WebsitePurpose=z.infer<typeof WebsitePurposeSchema>;
export type PurposeKind=WebsitePurpose['kind'];
type PurposeInput=Pick<ExtractedWebsiteData,'url'|'finalUrl'|'title'|'description'|'h1'|'h2'|'bodyText'> & Partial<Pick<ExtractedWebsiteData,'industryDecision'|'communityContext'|'medicalAudit'|'ogDescription'|'siteEditing'|'buttons'|'ctaButtons'|'productContext'|'productDiscovery'|'seoEvidence'|'schemaTypes'|'jsonLdSchemas'|'businessDocuments'|'diagnosticSeed'>> & {localPlaceEvidence?:LocalPlaceEvidence};

// Retail home pages often put checkout on detail pages and a bulk enquiry
// link on the home page. A catalogue can set the goal, never prove a click.
function retailCatalogueGoal(data:PurposeInput){
  if(/도매|납품\s*전문|사업자\s*전용|기업\s*전용|견적\s*전문|b2b|wholesale/iu.test([data.title,...(data.h1||[]),data.description].join(' ')))return false;
  if(verifiedRetailCollection(data))return true;
  // A confirmed shop may not expose order history in the captured navigation.
  if(data.industryDecision?.status!=='matched'||data.industryDecision.category!=='ecommerce')return false;
  const url=data.finalUrl||data.url;
  const body=data.bodyText.slice(0,12000).replace(/\s+/gu,' ');
  const offers=[...(data.productDiscovery?.sources||[]),...(data.productContext?.sources||[])].filter(item=>{
    if(item.url===url||!sameSite(item.url,url))return false;
    if(/\d[\d,]{2,}\s*원/u.test(item.name))return true;
    // Linked image ALT / title and the adjacent price may be separate nodes.
    const name=item.name.trim().replace(/\s+/gu,' ');
    const at=body.indexOf(name);
    if(name.length<3||at<0)return false;
    return /^\s*(?:(?:할인)?판매가|정상가|소비자가)?\s*[:：]?\s*(?:\d{1,2}\s*%\s*)?\d[\d,]{2,}\s*원/u.test(body.slice(at+name.length,at+name.length+48));
  });
  if(new Set(offers.map(item=>item.url)).size>=2&&new Set(offers.map(item=>item.name)).size>=2)return true;
  // Generic thumbnails need not repeat the product name. Count each discounted
  // card once, not the sale price and list price as two separate products.
  const cardText=[body,...(data.siteEditing?.elements||[]).filter(e=>
    (e.kind==='text'||e.kind==='cta')&&!['nav','header','footer'].includes(e.region||'')).map(e=>e.text)].join(' ');
  const cards=cardText.match(/\d{1,2}\s*%\s*\d[\d,]{2,}\s*원\s*(?:\d[\d,]{2,}\s*원\s*)?(?:리뷰|후기)\s*[:(]?\s*[\d,]+/gu)||[];
  const links=(data.productDiscovery?.productLinks||[]).filter(link=>link!==url&&sameSite(link,url));
  // Some mobile shops use unrecognized detail URLs. Require a cart signal
  // alongside their distinct price rows before ignoring a visible enquiry.
  const storeNavigation=new Set(links).size>=2||/장바구니|주문조회|주문내역/.test(body);
  return storeNavigation&&new Set(cards.map(row=>row.replace(/\s+|(?:리뷰|후기).*$/gu,''))).size>=2;
}

const labels:Record<PurposeKind,string>={commerce:'상품 판매형',service:'서비스·상담형',organization:'기업·기관 소개형',education:'교육·프로그램형',content:'정보·콘텐츠형',public_service:'공공·지원 안내형',mixed:'판매·비커머스 혼합형',unknown:'목적 확인 필요'};
const patterns={
  public_service:/지원사업|공공\s*서비스|행정\s*민원|복지\s*(?:서비스|사업|지원|급여|시설)|보조금|(?:정부|지자체|공공).{0,12}지원|public service/i,
  education:/교육|강의|수강|커리큘럼|학습|유학|연수|훈련|curriculum|training|course|learning/i,
  content:/칼럼|연구\s*자료|자료실|매거진|블로그|뉴스레터|기술\s*문서|사용자\s*가이드|기사|article|documentation|research|newsletter/i,
  organization:/회사\s*소개|기업\s*소개|기관\s*소개|사업\s*분야|기업\s*연혁|제조|생산|연구개발|manufactur|about us/i,
  service:/컨설팅|대행|세무|법률|설계|진료|의원|클리닉|서비스|소프트웨어|솔루션|consulting|agency|clinic|software|saas/i,
} as const;
const actionPatterns={start:fortuneStart,purchase:/장바구니|구매하기|바로\s*구매|결제하기|add to cart|buy now|checkout/i,booking:/예약|진료\s*접수|book (?:a|an)|appointment/i,application:/신청|수강|접수|지원하기|apply|enroll|register/i,download:/다운로드|자료\s*받기|안내서\s*받기|download/i,subscribe:/구독|뉴스레터\s*신청|subscribe/i,contact:/문의|상담|견적|contact|consult|demo/i} as const;
const actionLabels={start:'풀이 시작',purchase:'구매·결제',contact:'상담·문의',booking:'예약·접수',application:'신청·등록',download:'자료 다운로드',subscribe:'구독',read:'본문·자료 읽기',unknown:'다음 행동 확인'};
const sectorPlaces:Partial<Record<NonNullable<WebsitePurpose['sector']>['id'],string[]>>={medical:['medical'],legal:['legal'],rehabilitation:['legal'],insurance:['finance'],property_sales:['real_estate']};
const unrelatedAction=/(?:채용|입사|인재상|인사팀|공시|주주|투자자?|협력사|뉴스레터|제휴|신고|로그인|개인정보|문의내역|이용약관|공지사항|취소|IR문의|recruit|career|investor|shareholder|\bIR\b|\/ir[./_-])/i;
const short=(s:string,max=600)=>s.replace(/\s+/g,' ').trim().slice(0,max);
export const isNonCommerce=(p:WebsitePurpose|undefined)=>!!p&&!['commerce','mixed','unknown'].includes(p.kind);
export const showProductCollection=(p:WebsitePurpose|undefined)=>!p||!isNonCommerce(p);

// Industry certainty and a visitor's available actions are separate observations.
// Preserve a mixed purpose only for two distinct first-party transaction and inquiry paths.
function hasMixedActions(data:PurposeInput) {
  const url=data.finalUrl||data.url;
  const links=(data.siteEditing?.elements||[]).flatMap(element=>{
    if(element.kind!=='cta'||!element.href||element.href.startsWith('#')||unrelatedAction.test(element.text))return [];
    try {
      const target=new URL(element.href,url);target.hash='';
      if(!sameSite(target.href,url)||target.href===url)return [];
      return [{label:element.text.trim(),destination:target.href}];
    } catch {return [];}
  });
  return links.some(link=>/^(?:바로\s*)?(?:구매하기|결제하기|buy now|checkout)$/iu.test(link.label) &&
    links.some(other=>other.destination!==link.destination&&/^(?:상담\s*문의|견적\s*요청|상담\s*신청|견적\s*문의)(?:하기)?$/u.test(other.label)));
}

/** Submitted-page purpose candidates, not a verified business model or a performance score. */
export function analyzeWebsitePurpose(data:PurposeInput):WebsitePurpose{
  const industry=data.industryDecision;
  if(industry?.status==='review'){
    if(industry.reason==='insufficient'&&hasMixedActions(data)){
      const purpose=analyzeWebsitePurpose({...data,industryDecision:undefined});
      if(purpose.kind==='mixed'&&purpose.goal.key==='purchase'&&purpose.goal.observed&&!purpose.business&&!purpose.sector)
        return purpose;
    }
    const note=industryReviewMessage[industry.reason];
    const guide='상세 페이지에서 안내하는 내용과 방문자의 다음 행동을 확인하세요.';
    return {version:1,kind:'unknown',label:'공통 페이지 점검',sourceUrl:industry.sourceUrl,capturedAt:data.seoEvidence?.capturedAt,
      evidence:industry.evidence.map(item=>({text:item.text,locator:item.url})),
      goal:{key:'unknown',label:'다음 행동 확인',observed:false,evidence:[]},pricingObserved:false,note,
      checks:[{id:'scope',label:'자사 제공 범위',status:'review',evidence:[],guide:note},{id:'goal',label:'고객의 다음 행동',status:'review',evidence:[],guide}],
    };
  }
  if(data.communityContext){
    const c=data.communityContext,checks=communityChecks(c),goal=checks.find(check=>check.id==='goal')!;
    return WebsitePurposeSchema.parse({version:1,kind:'content',label:c.pageType==='discussion'?'커뮤니티·게시글형':'커뮤니티·정보 포털형',sourceUrl:data.finalUrl||data.url,capturedAt:data.seoEvidence?.capturedAt,evidence:c.evidence,community:c,goal:{key:'read',label:'게시글 탐색·회원 참여',observed:goal.status==='observed',evidence:goal.evidence},pricingObserved:false,checks,note:c.note});
  }
  const visitor=visitorFor(industry);
  if(visitor&&industry?.status==='matched'){
    const evidence=industry.evidence.map(e=>({text:e.text,locator:e.url}));
    const candidates=(data.siteEditing?.elements||[]).filter(e=>e.kind==='cta'&&!unrelatedAction.test([e.text,e.href].join(' ')))
      .map(e=>({text:short(e.text),locator:e.selector}));
    if(!data.siteEditing)candidates.push(...(data.ctaButtons||[]).map(text=>({text:short(text),locator:'입력 페이지의 버튼·링크'})));
    const links=candidates.filter((row,i,list)=>row.text.length<=60&&list.findIndex(x=>x.text===row.text)===i&&
      !unrelatedAction.test(row.text)&&!/조회만|마감|불가|종료|취소|확인서|매진|준비 중|내역|대행|오류|유의사항|예약 안내|접수 안내/.test(row.text));
    const primary=links.filter(r=>visitor.action.test(r.text)).slice(0,3);
    const actions=primary.length?primary:links.filter(r=>visitor.read.test(r.text)).slice(0,3);
    const goal={key:primary.length?visitor.key:'read',label:primary.length?visitor.cta:visitor.fallback+(actions.length?'':' · 경로 점검'),
      observed:actions.length>0,evidence:actions};
    return WebsitePurposeSchema.parse({version:1,kind:visitor.kind,label:visitor.label,sourceUrl:industry.sourceUrl,
      capturedAt:data.seoEvidence?.capturedAt,evidence,goal,pricingObserved:/이용료|관람료|운임표|요금표|등록금/.test(data.bodyText)||visitor.id===academyId&&/(?:수강료|교습비|강의료)\s*(?:[:：]|[0-9])/.test(data.bodyText),
      checks:[{id:'scope',label:visitor.fields[0],status:'observed',evidence:evidence.slice(0,3),guide:visitor.firstStep},
        {id:'proof',label:visitor.fields[1],status:'review',evidence:[],guide:'대상과 이용 조건이 바뀌면 관련 안내와 연결된 신청 화면을 함께 수정하세요.'},
        {id:'goal',label:goal.label,status:actions.length?'observed':'review',evidence:actions,guide:visitor.firstStep}],
      note:'방문 목적은 안내 문구를 기준으로 구분했습니다. 이용 결과는 실제 운영 기록과 대조하세요.'});
  }
  const company=companyFor(industry);
  if(company&&industry?.status==='matched'){
    const guide=industryGuide(company.key);
    const evidence=industry.evidence.map(e=>({text:e.text,locator:e.url}));
    const candidates=(data.siteEditing?.elements||[]).filter(e=>e.kind==='cta'&&
      !isSecondarySection(e.heading,e.text,e.href)&&!unrelatedAction.test([e.heading,e.text,e.href].join(' ')))
      .map(e=>({text:short(e.text),locator:e.selector}));
    if(!data.siteEditing)candidates.push(...(data.ctaButtons||[]).map(text=>({text:short(text),locator:'입력 페이지의 버튼·링크'})));
    const eligible=candidates.filter((e,i,all)=>e.text.length<=55&&!unrelatedAction.test(e.text)&&all.findIndex(x=>x.text===e.text)===i);
    const agency=company.key==='ad';
    const contact=eligible.filter(e=>agency&&/^(?:광고(?:대행)?|마케팅(?:\s*진단)?|서비스|무료|대행|캠페인)?\s*(?:상담|문의|견적)(?:\s*(?:신청|문의|하기|받기|요청))?\s*[→↗>]*$/i.test(e.text)||/제품\s*문의|구매\s*문의|사업\s*문의|도입\s*문의|기술\s*문의|영업\s*문의|견적\s*(?:요청|문의)|문의하기|contact sales|request a quote/i.test(e.text));
    const more=eligible.filter(e=>/제품\s*(?:정보|보기|검색|소개|안내|자세히)|사업\s*(?:분야|영역|소개)|주요\s*(?:제품|사업)|사업부문|서비스\s*소개|products?|our business|solutions/i.test(e.text));
    const links=(contact.length?contact:more).slice(0,4);
    const goal={key:contact.length?'contact':'read',observed:!!links.length,label:contact.length?agency?'광고 상담·문의':'제품·사업 문의':links.length?'제품·사업 정보 보기':'사업 안내 경로 점검',evidence:links};
    return WebsitePurposeSchema.parse({version:1,kind:agency&&contact.length?'service':'organization',label:company.label,sourceUrl:industry.sourceUrl,
      capturedAt:data.seoEvidence?.capturedAt,evidence,goal,pricingObserved:/단가|견적|가격표/.test(data.bodyText),
      checks:[{id:'scope',label:company.item,status:'observed',evidence:evidence.slice(0,3),guide:company.firstStep},
        {id:'proof',label:company.proof,status:'review',evidence:[],guide:guide?.proof??'제품이나 사업 설명 옆에 출처와 갱신일이 확인되는 자료를 연결하세요.'},
        {id:'goal',label:goal.label,status:links.length?'observed':'review',evidence:links.slice(0,3),guide:guide?.action??'사업별 상세 화면에서 해당 분야 자료와 담당 창구로 이동하게 하세요.'}],
      note:agency&&contact.length?'광고대행 서비스와 상담 문구를 확인했습니다. 실제 상담 연결은 별도 확인이 필요합니다.':'기업 소개와 제품 안내를 기준으로 분류했습니다. 사업별 문의와 채용·투자 문의를 구분해 확인하세요.'});
  }
  const service=serviceFor(industry);
  if(service&&industry?.status==='matched'){
    const evidence=industry.evidence.map(e=>({text:e.text,locator:e.url}));
    const links=(data.siteEditing?.elements||[]).filter(e=>e.kind==='cta'&&!isSecondarySection(e.heading,e.text,e.href)&&!unrelatedAction.test([e.text,e.heading,e.href].join(' ')));
    const contact=links.map(e=>({text:short(e.text),locator:e.selector})).concat((data.ctaButtons||[]).map(text=>({text,locator:'입력 페이지의 버튼·링크'})))
      .filter(e=>!unrelatedAction.test(e.text)&&e.text.length<=65&&!/제휴|가맹|기업상담|채용|복사|이용약관|문의내역|조회|준비\s*중|불가|개인정보|취소|고객센터/.test(e.text)&&
         /예약|문의|견적|상담\s*(?:신청|하기|받기|요청|$)|전화하기|contact/i.test(e.text))
      .filter((e,i,list)=>list.findIndex(a=>a.text===e.text)===i).slice(0,4);
    const booking=contact.some(e=>/예약/.test(e.text));
    const goal=booking?service.cta.replace(/문의$/,'예약'):service.cta;
    const observed=contact.filter(e=>booking===/예약/.test(e.text));
    const checks:WebsitePurpose['checks']=[
      {id:'scope',label:'원문에서 확인한 업무 · '+service.label,status:'observed',evidence:evidence.slice(0,3),guide:service.firstStep},
      ...['proof','price','process'].map((id,i)=>({id,label:service.fields[i+1],status:'review' as const,evidence:[],
        guide:['실제 담당 범위와 공개 사례를 대조해 설명하세요.','기본 범위와 별도 협의가 필요한 항목을 나눠 안내하세요.','고객이 준비할 사항과 담당자가 다음에 안내할 내용을 구분하세요.'][i]})),
      {id:'goal',label:'다음 행동 · '+goal,status:observed.length?'observed':'review',evidence:observed.slice(0,3),
        guide:service.firstStep+' '+service.outcome+' 여부는 실제 기록과 대조하세요.'},
    ];
    return WebsitePurposeSchema.parse({version:1,kind:'service',label:service.label,sourceUrl:industry.sourceUrl,
      capturedAt:data.seoEvidence?.capturedAt,evidence,checks,goal:{key:booking?'booking':'contact',
        label:observed.length?goal:goal+' 경로 점검',observed:!!observed.length,evidence:observed},
      pricingObserved:/비용|요금|견적|단가/.test(data.bodyText),
      note:'제공 업무를 확인한 원문과 점검할 조건을 구분했습니다. 문의 문구만으로 접수 완료나 계약 실적을 판단하지 않습니다.'});
  }
  // Use the same confirmed role for the label, checks and next step. No
  // purchase or franchise inquiry is marked observed without an actual control.
  const identified=industry?.status==='matched'?industry:undefined;
  const franchise=identified?.label==='프랜차이즈·가맹 모집'&&identified.category==='consulting';
  const directTrade=identified&&/ 제조·유통$/.test(identified.label)&&['manufacturing','ecommerce'].includes(identified.category);
  const directShop=directTrade&&identified?.category==='ecommerce';
  const trade=directTrade&&identified?.category==='manufacturing';
  const professional=identified?.category==='legal'&&identified.label==='법무법인·법률 서비스';
  const verifiedPurpose=franchise||directTrade||professional;
  const editorial=!verifiedPurpose&&isEditorialPage(data);
  // An identified shop can also offer appointments and PDF downloads.
  // Use catalog evidence to select the goal, and only real buttons to mark it observed.
  const shop=!editorial&&industry?.status==='matched'&&industry.category==='ecommerce'?shopOverview(data):undefined;
  const retail=shop&&industry?.status==='matched'&&shop.label===industry.label?shop.evidence[0]:undefined;
  const signal=verifiedPurpose||editorial?undefined:retail?{...retail,kind:'commerce' as const}:pageSignal(data);
  const business=verifiedPurpose||editorial||signal?undefined:analyzeBusinessContext(data);
  const elements=(data.siteEditing?.elements||[]).filter(e=>!['nav','header','footer'].includes(e.region||'')&&!isSecondarySection(e.section?.label||e.heading,e.text,e.href));
  const units:{text:string;locator:string}[]=[];
  const add=(text:string,locator:string)=>{const value=short(text);if(value&&!units.some(u=>u.text===value))units.push({text:value,locator});};
  add(data.title,'head > title');add(data.description||data.ogDescription||'','meta[name="description"]');
  (data.h1||[]).slice(0,4).forEach(h=>add(h,'h1'));(data.h2||[]).slice(0,8).forEach(h=>add(h,'h2'));
  const sections=data.siteEditing?.contentSections||[];
  const contextTexts=sections.filter(s=>isSecondarySection(s.heading,s.text,s.url)).map(s=>s.text);
  for(const section of sections)if(!isSecondarySection(section.heading,section.text,section.url))add(section.text,section.heading||'service-content');
  const body=elements.filter(e=>['heading','text'].includes(e.kind));
  if(body.length)body.filter(e=>!contextTexts.some(t=>t===e.text||t.includes(e.text))).slice(0,20).forEach(e=>add(e.text,e.selector));
  else if(!sections.length) (data.bodyText||'').split(/\n+/).slice(0,20).forEach(t=>add(t,'body · 수집 텍스트'));
  for(const element of elements.filter(e=>e.kind==='form'))for(const field of element.fields||[])add(field.label,field.selector+' · 입력 항목 라벨');
  const actions:{text:string;locator:string}[]=[];
  const ctaElements=elements.filter(e=>e.kind==='cta');
  if(data.siteEditing)ctaElements.forEach(e=>actions.push({text:short(e.text),locator:e.selector}));
  else for(const text of new Set([...(data.buttons||[]),...(data.ctaButtons||[])]))actions.push({text:short(text),locator:'button · a · input[type="submit"] 표본'});
  if(business?.id==='international_logistics')actions.splice(0,actions.length,...actions.filter(a=>a.text.length<=80));
  if(business?.id==='custom_apparel')for(const text of data.ctaButtons||[]){
    if(text.length<=80&&actionPatterns.contact.test(text)&&!actions.some(a=>a.text===text))actions.push({text,locator:'입력 페이지 견적·문의 링크'});
  }
  const confirmedSector=franchise?'franchise':professional?'legal':undefined;
  const verifiedRows=identified?.evidence.map(e=>({text:e.text,locator:e.url.slice(0,1000)}))||[];
  const actionSector=confirmedSector?{id:confirmedSector as 'franchise'|'legal'}:analyzeNonCommerceSector(units,[]);
  if(business?.id==='international_logistics'||business?.id==='custom_apparel')for(const e of data.siteEditing?.elements||[]){
    if(e.kind==='cta'&&e.text.length<=80&&actionPatterns.contact.test(e.text)&&!actions.some(a=>a.text===short(e.text)))actions.push({text:short(e.text),locator:e.selector});
  }
  if(actionSector)for(const e of data.siteEditing?.elements||[]){
    if(e.kind==='cta'&&['nav','header','footer'].includes(e.region||'')&&sectorActionPattern(actionSector.id).test(e.text)&&!actions.some(a=>a.text===short(e.text)))actions.push({text:short(e.text),locator:e.selector});
  }
  if(!actionSector&&!business&&!data.communityContext&&/회사\s*소개|기업\s*소개|사업\s*영역|주주\s*정보|투자\s*정보|our business|corporate/i.test(data.bodyText)){
    for(let i=actions.length-1;i>=0;i--){
      const a=actions[i];
      if(unrelatedAction.test(a.text)&&/지원하기|채용|공시|주주|입사|투자자?\s*문의|IR\s*문의|recruit|career|investor|shareholder|contact\s*ir/i.test(a.text))actions.splice(i,1);
    }
  }
  const identityUnits=units.filter(u=>!isSecondarySection(u.locator,u.text)&&!(u.locator==='meta[name="description"]'&&(keywordList(u.text)||bareIndustryTag(u.text)))).map(u=>({...u,text:classificationText(u.text)})).filter(u=>u.text);
  const originals=new Map(units.map(unit=>[unit.locator+'\n'+classificationText(unit.text),unit]));
  const original=(unit:typeof units[number])=>originals.get(unit.locator+'\n'+unit.text)||unit;
  const role=ownBusinessRole(data);
  const matched=Object.fromEntries(Object.entries(patterns).map(([key,re])=>[key,identityUnits.filter(u=>re.test(u.text))]));
  // A clear inquiry/booking page can identify a service without the literal word "서비스".
  // Never reinterpret a purchase path or a secondary body mention as a provider.
  if(!actions.some(a=>actionPatterns.purchase.test(a.text))&&actions.some(a=>actionPatterns.contact.test(a.text)||actionPatterns.booking.test(a.text))){
    const additional=identityUnits.filter(u=>['head > title','h1','meta[name="description"]'].includes(u.locator)&&/인테리어|리모델링|청소|이사\s*(?:견적|전문)|수리|복원|수선|숙박|호텔|펜션|캠핑|대관|촬영|웨딩|공인중개|부동산\s*중개|필라테스|피트니스|요가|헬스장|렌탈|렌털|세무|회계|SaaS/i.test(u.text));
    for(const unit of additional)if(!matched.service.some(u=>u.text===unit.text))matched.service.push(unit);
  }
  const articleTypes=purposeSchemaTypes(data).filter(t=>/^(?:Article|BlogPosting|NewsArticle|TechArticle|ScholarlyArticle)$/i.test(t));
  const courseTypes=purposeSchemaTypes(data).filter(t=>/^(?:Course|EducationalOccupationalProgram)$/i.test(t));
  const structuredKind=editorial?'content':signal?.kind==='public_service'?'public_service':courseTypes.length||signal?.kind==='education'?'education':undefined;
  const primaryWeight=(u:{locator:string})=>u.locator==='head > title'?16:u.locator==='h1'?12:u.locator==='meta[name="description"]'?10:0;
  const purposeScore=(key:keyof typeof patterns)=>matched[key].reduce((n,u)=>n+primaryWeight(u),0)+Math.min(6,matched[key].filter(u=>u.locator==='h2').length*2)+Math.min(3,matched[key].filter(u=>!primaryWeight(u)&&u.locator!=='h2').length);
  // A secondary training/blog section must not outrank the page's own title,
  // description and main heading. Explicit Article/Course types stay authoritative.
  const roleKind=role==='manufacturing'?'organization':role==='education'?'education':role&&role!=='retail'?'service':undefined;
  const scoredCandidate=(['public_service','content','education','organization','service'] as const)
    .filter(k=>matched[k].length>=2||(matched[k].some(u=>primaryWeight(u)>0)&&(k!=='service'||actions.some(a=>Object.entries(actionPatterns).some(([key,re])=>key!=='start'&&re.test(a.text))))))
    .sort((a,b)=>purposeScore(b)-purposeScore(a))[0];
  const editorialPrimary=scoredCandidate&&(scoredCandidate!=='education'||role!=='software')&&['content','education','public_service'].includes(scoredCandidate)&&matched[scoredCandidate].some(u=>u.locator==='head > title'||u.locator==='h1');
  const petTraining=(data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence)?.sector==='pet_care'&&role!=='education';
  const genericCandidate=structuredKind||(petTraining&&scoredCandidate==='education'?'service':editorialPrimary?scoredCandidate:roleKind||scoredCandidate);
  const supplemental=(data.businessDocuments||[]).filter(d=>d.source!=='search_excerpt'&&sameSite(d.url,data.finalUrl||data.url)&&!isOtherBranch(d.title,data.localPlaceEvidence?.branch||data.diagnosticSeed?.page.localPlaceEvidence?.branch)).flatMap(d=>d.sections.filter(s=>!isSecondarySection(s.heading,s.text,d.url)).map(s=>({text:short(s.text),locator:d.url}))).filter(u=>u.text.length>=4);
  const checkUnits=[...supplemental,...units.filter(u=>!isSecondarySection(u.locator,u.text))].filter((u,i,a)=>a.findIndex(v=>v.text===u.text)===i);
  const place=data.localPlaceEvidence||data.diagnosticSeed?.page.localPlaceEvidence;
  const rawSector=analyzeNonCommerceSector(identityUnits,actions,supplemental,confirmedSector?{id:confirmedSector,evidence:verifiedRows}:undefined);
  // Insurance and referral information describe conditions, not a new business.
  // A specific first-party place identity must agree with the specialist sector.
  const incompatibleSector=!!place&&place.sector!=='local'&&!!rawSector&&!!sectorPlaces[rawSector.id]&&!sectorPlaces[rawSector.id]!.includes(place.sector);
  const clientSector=!!role&&role!=='education'&&rawSector?.id!=='medical_consulting';
  const branchStore=!!place?.branch&&['restaurant','cafe'].includes(place.sector)&&rawSector?.id==='franchise'&&!/가맹\s*(?:모집|문의|상담|개설|계약|본부)|프랜차이즈\s*창업/.test([data.title,data.description,...(data.h1||[])].join(' '));
  const sectorCandidate=incompatibleSector||branchStore||clientSector?undefined:rawSector;
  const sectorPrimary=sectorCandidate?.evidence.reduce((n,u)=>n+primaryWeight(u),0)||0;
  const informative=genericCandidate&&['content','education','public_service'].includes(genericCandidate)&&purposeScore(genericCandidate)>=sectorPrimary;
  const competingPrimary=!sectorPrimary&&genericCandidate&&matched[genericCandidate].some(u=>primaryWeight(u)>0);
  const sector=confirmedSector?rawSector:directTrade?undefined:signal||structuredKind||competingPrimary||(informative&&!(genericCandidate==='public_service'&&sectorCandidate?.id==='startup'))?undefined:sectorCandidate;
  const purchase=actions.filter(a=>actionPatterns.purchase.test(a.text));
  const localPayment=!!place&&['restaurant','cafe','lodging','fitness','education','culture','rental','medical','veterinary','pet_care'].includes(place.sector)&&purchase.length>0&&purchase.every(a=>/결제하기|checkout/i.test(a.text))&&!data.productDiscovery?.sources.length&&!data.productDiscovery?.productLinks.length&&!data.productContext?.sources.length&&role!=='retail';
  // Select one provider claim from the submitted page. Conflicting categories need more evidence.
  const claimUnits=identityUnits.filter(u=>!u.locator.endsWith(' · 입력 항목 라벨'))
    .flatMap(unit=>directIndustries(unit.text).map(category=>({category,evidence:original(unit)})));
  const providerClaim=claimUnits.length&&claimUnits.every(c=>c.category===claimUnits[0].category)?claimUnits[0]:undefined;
  const declaredKind=providerClaim&&({manufacturing:'organization',education:'education',media:'content',ecommerce:'commerce'} as Partial<Record<string,PurposeKind>>)[providerClaim.category];
  const candidate=sector?(genericCandidate==='public_service'?'public_service':'service'):genericCandidate||(place&&(!purchase.length||localPayment)&&!data.productContext?.commerce&&!data.productDiscovery?.commerce?'service':undefined);
  const explicitStore=role==='retail'&&/쇼핑몰|공식몰|전문몰|온라인\s*(?:몰|스토어|판매)/.test(providerIdentity(data));
  const collection=verifiedPurpose?!!directShop:signal?.kind==='commerce'||!editorial&&!structuredKind&&verifiedRetailCollection(data);
  const commerce=verifiedPurpose?!!directShop:collection||!signal&&(explicitStore||purchase.length>0&&!localPayment||(!candidate&&(data.productContext?.commerce===true||data.productDiscovery?.commerce===true||
    data.productContext?.discovery==='public_catalog'&&data.productContext.sources.some(product=>sameSite(product.url,data.finalUrl||data.url)))));
  const fortuneDescription=data.description||data.ogDescription||'';
  const serviceAction=actions.some(a=>actionPatterns.booking.test(a.text)||actionPatterns.contact.test(a.text)||actionPatterns.application.test(a.text));
  const topicOnly=!candidate||candidate==='service'&&!sector&&!serviceAction;
  const fortuneOverview=!business&&topicOnly&&!providerClaim&&!role&&!commerce&&hasFortuneOverview(fortuneDescription);
  const declaredIndustry=editorial||signal?undefined:fortuneOverview?{category:'fortune' as const,evidence:{text:short(fortuneDescription),locator:data.description?'meta[name="description"]':'meta[property="og:description"]'}}:providerClaim;
  const kind:PurposeKind=confirmedSector?'service':trade?'organization':directShop?'commerce':signal?signal.kind:editorial?'content':business?.kind||(collection?'commerce':fortuneOverview?'content':commerce?(candidate&&candidate!=='content'&&role!=='retail'?'mixed':'commerce'):candidate||declaredKind||(declaredIndustry?'service':'unknown'));
  const subscriptionStore=kind==='commerce'&&retailFormats([providerIdentity(data),...(data.productDiscovery?.sources||[]).filter(p=>sameSite(p.url,data.finalUrl||data.url)).map(p=>p.name)].join('\n')).includes('정기구독');
  const preferred:Record<PurposeKind,(keyof typeof actionPatterns)[]>={commerce:subscriptionStore?['subscribe','purchase','contact']:['purchase','contact'],mixed:['purchase','contact','booking','application','download'],service:['booking','contact','application','download'],organization:['contact','download','application'],education:['application','booking','download','contact'],content:['subscribe','download'],public_service:['application','download','contact'],unknown:['contact','booking','application','download','subscribe']};
  const provider=sector?.id==='medical_consulting'&&!commerce;
  const fortuneTools=business?.id==='fortune_digital'?firstPartyFortuneTools(data.finalUrl||data.url,ctaElements):[];
  const goalPattern=business?.id==='fortune_consultation'?/예약|(?:상담|전화|카톡|카카오톡|채팅)\s*(?:문의|신청|하기)|^상담$/u:business? actionPatterns[business.goalKey]:undefined;
  const matchesGoal=(text:string,key?:keyof typeof actionPatterns)=>{
    if(sector?.id==='legal'&&key==='application'&&!/(?:방문|상담|자문|의뢰|면담|수임|예약)\s*(?:신청|접수|등록)/.test(text))return false;
    if(franchise)return key==='contact'&&!/내역|불가|마감|취소|완료|후기|예약조회/.test(text)&&/(?:창업|가맹(?:점)?|점포\s*개설)\s*(?:문의|신청|상담|접수)/.test(text);
    if(trade)return key==='contact'&&!/채용|제휴|주주|불가|취소|내역/.test(text)&&/(?:제품|대량|납품|견적|거래|구매|상담|온라인|사업|생산|제조)?\s*(?:문의|상담\s*신청|견적\s*요청)/.test(text);
    if(kind==='public_service'&&/시스템\s*고객문의|광고\s*문의|제휴\s*문의|웹진\s*신청|뉴스레터\s*신청|채용\s*지원/.test(text))return false;
    if((kind==='commerce'||kind==='mixed')&&key==='subscribe')return retailSubscriptionAction(text);
    if((kind==='commerce'||kind==='mixed')&&(key==='purchase'||!key&&business?.goalKey==='purchase')&&/불가|구매\s*후기|구매\s*가이드|구매\s*내역|장바구니\s*(?:비우기|삭제)|sold out/iu.test(text))return false;
    return (goalPattern||key&&actionPatterns[key])?.test(text)||fortuneTools.some(tool=>short(tool.text)===text);
  };
  const selectedAction=retail?(actions.some(a=>matchesGoal(a.text,'purchase'))?'purchase':undefined):signal?.kind==='education'&&actions.some(a=>/상담\s*신청|상담\s*문의/.test(a.text))&&!actions.some(a=>/수강\s*신청/.test(a.text))?'contact':business?(actions.some(a=>matchesGoal(a.text))?business.goalKey:undefined):provider?(actions.some(a=>actionPatterns.contact.test(a.text))?'contact':undefined):preferred[kind].find(k=>actions.some(a=>matchesGoal(a.text,k)));
  const catalogGoal=kind==='commerce'&&(collection||data.industryDecision?.status==='matched'&&data.industryDecision.category==='ecommerce');
  const secondaryContact=catalogGoal&&selectedAction==='contact'&&!business&&!directTrade&&retailCatalogueGoal(data);
  const action=secondaryContact?undefined:selectedAction;
  const goalKey=(franchise||trade?'contact':undefined)||business?.goalKey||(provider?'contact':action)||(catalogGoal?'purchase':undefined)||(['content','organization','education','public_service'].includes(kind)?'read':'unknown');
  const goalLabel=franchise?(action?'가맹 상담 문의':'가맹 상담 경로 점검'):trade?(action?'납품·거래 문의':'납품·거래 문의 경로 점검'):business?.goalLabel||(!action&&catalogGoal&&goalKey==='purchase'?'상품 상세·구매 경로 점검':undefined)||(fortuneOverview&&goalKey==='read'?'운세 안내 열람':actionLabels[goalKey]);
  const evidence=(signal?[{text:short(signal.text),locator:signal.url}]:business?business.evidence:structuredKind&&(articleTypes.length||courseTypes.length)?[{text:'@type: '+[...articleTypes,...courseTypes].join(', '),locator:'script[type="application/ld+json"] · @type'},...units]:sector?sector.evidence:candidate?(matched[candidate].length?matched[candidate]:place?[{text:short(place.identity),locator:'입력 페이지 업체 정보'}]:units):units).slice(0,commerce?6:8).map(original);
  if(commerce&&evidence.length<8)evidence.push(...purchase.slice(0,8-evidence.length));
  // Classification can expand abbreviated wording. Bound the final restored sources as well.
  const bounded=evidence.map(e=>({text:short(e.text),locator:e.locator.slice(0,1000)}));
  const pricingPattern=business?.industry==='fortune'?fortunePricing:business?.id==='hairpieces_wigs'
    ?/판매\s*가|소비자\s*가|상품\s*가격|옵션\s*추가금|\d[\d,]*\s*원/
    :/가격|비용|요금|견적|유료|무료|수강료|구독료|수수료|참가비|pricing|fees|\bcost\b/i;
  const pricingObserved=checkUnits.some(u=>pricingPattern.test(u.text));
  const pricingApplies=commerce||['service','education','unknown'].includes(kind)||(kind==='organization'&&pricingObserved)||(kind==='content'&&units.some(u=>/구독료|유료\s*구독/.test(u.text)))||(kind==='public_service'&&units.some(u=>/신청\s*수수료|참가비/.test(u.text)));
  const checks:WebsitePurpose['checks']=[];
  const check=(id:string,label:string,re:RegExp,guide:string,applicable=true)=>{
    const found=checkUnits.filter(u=>re.test(u.text)&&!isConsentBoilerplate(u.text)).slice(0,3);
    checks.push({id,label,status:!applicable?'not_applicable':found.length?'observed':'review',evidence:found,guide});
  };
  check('audience','대상과 제공 가치',/대상|위한|제공|해결|소개|전문|목적|\bfor\b|help|provide/i,'누구를 위한 어떤 정보·업무인지 원문과 실제 제공 범위를 대조하세요. 미감지를 실제 부재로 단정하지 않습니다.');
  if(kind==='content'){
    check('source','작성자·출처·확인 날짜',/작성|저자|출처|참고|발행|수정|업데이트|author|source|updated|published/i,'작성자·원자료·작성 또는 수정 날짜를 실제 문서와 대조하고, 확인 가능한 출처로 연결되는지 검토하세요.');
    check('answer','주제와 직접 답변',/정의|의미|방법|원리|요약|설명|기준|가이드|guide|how|definition/i,'제목의 질문에 본문이 답하는지, 적용 조건과 예외·원자료가 함께 있는지 읽고 확인하세요.');
    check('navigation','본문·관련 자료 연결',/관련|목차|다음|자료|참고|링크|문서|related|contents|reference/i,'본문 읽기와 관련 자료·출처 이동이 자연스러운지 확인하세요. 상담 폼이나 구매 버튼을 필수로 추가하지 않습니다.');
  }else if(kind==='education'){
    check('curriculum','커리큘럼과 학습 범위',/커리큘럼|학습|과정|차시|강의|curriculum|syllabus|learn/i,'교육 대상·선수 조건·학습 범위와 실제 강의 내용을 대조하세요. 성과나 수료·자격을 추측하지 않습니다.');
    check('schedule','일정·장소·준비사항',/일정|기간|온라인|장소|준비|선수|시간|schedule|online|prerequisite/i,'일정·운영 방식·준비사항이 현재 프로그램에 적용되는지 확인하세요.');
    check('application','신청과 이용 조건',/신청|수강|등록|대상|마감|enroll|apply|register/i,'신청 대상과 절차·마감·유료 여부 및 적용되는 변경 조건을 확인하고 실제 신청 경로를 테스트하세요.');
  }else if(kind==='public_service'){
    check('eligibility','지원 대상과 제외 조건',/자격|대상|제외|조건|eligibility|eligible/i,'공식 공고의 대상·제외 조건·적용 기간과 대조하세요. 지원 여부나 선정 가능성을 추정하지 않습니다.');
    check('application','신청 절차와 준비 자료',/신청|절차|서류|준비|접수|apply|document/i,'공식 접수 경로·기간·필요 자료가 현재 공고와 일치하는지 확인하세요.');
    check('source','운영 주체·공식 출처·최신성',/기관|운영|공고|출처|수정|문의|공지|official|updated/i,'운영 기관과 원공고·확인 날짜 및 문의 경로를 대조하세요.');
  }else{
    check('scope',kind==='organization'?'사업 분야와 제공 역량':'제공 범위와 제외 항목',/사업|분야|범위|제공|포함|제외|역량|기술|scope|capability|provide/i,'실제 업무·기술·제공 범위와 제외 항목을 확인하세요. 사이트가 거래를 목적으로 할 때만 상품 판매 조건을 추가로 점검합니다.');
    check('process',kind==='organization'?'실적·프로젝트·담당 주체':'이용 절차와 준비사항',/사례|프로젝트|실적|담당|절차|단계|준비|진행|process|project|team/i,'공개 가능한 실제 사례·담당 주체·진행 절차를 대조하세요. 수집하지 못한 수치나 고객 후기를 만들지 않습니다.');
    check('proof','전문성과 확인 가능한 근거',/경력|사례|프로젝트|연혁|담당|출처|기술|자격|인증|team|experience|reference/i,'업무에 맞는 담당자·이력·사례·출처를 확인하세요. 모든 사이트에 후기·별점·인증을 필수로 요구하지 않습니다.');
  }
  if(business){
    checks.splice(0,checks.length,...business.checks);
    const priceSources=business.industry==='fortune'?checkUnits:business.checks.flatMap(c=>c.evidence);
    const costEvidence=priceSources.filter(e=>pricingPattern.test(e.text))
      .sort((a,b)=>business.industry==='fortune'?Number(/\d\s*원/.test(b.text))-Number(/\d\s*원/.test(a.text)):0).slice(0,3);
    checks.push({id:'price',label:'가격·거래·이용 조건',status:costEvidence.length?'observed':'review',evidence:costEvidence,guide:'상품·서비스별 현재 금액·통화·포함·별도 비용과 취소·이용 조건을 해당 상세 및 최종 선택 화면에서 대조하세요. 검색 요약이나 다른 상품의 조건을 합쳐 가격·무료 혜택을 확정하지 않습니다.'});
  }
  else if(sector&&!commerce){checks.splice(0,checks.length,...sector.checks);}
  else check('price','가격·거래 조건 적용 범위',pricingPattern,pricingApplies&&pricingObserved?'관측한 비용 표현의 적용 대상·포함 범위·추가 협의 조건을 확인하세요.':'이 페이지에는 판매 가격을 필수로 요구하지 않습니다. 별도 유료 신청·거래가 있다면 해당 경로에서 조건을 확인하세요.',pricingApplies);
  if(franchise){
    check('store_menu','메뉴와 매장 안내',/매장\s*(?:찾기|검색|보기|안내)|메뉴\s*(?:보기|안내|소개)|주문하기|가까운\s*매장/,'메뉴와 매장을 찾는 고객이 가맹 상담을 거치지 않고 주문 또는 방문 안내로 이동할 수 있게 하세요.');
  }
  if(directTrade){
    check('supply','생산 주체와 공급 범위',/자체\s*생산|직접\s*생산|제조\s*공장|생산\s*시설|생산\s*공정|생산\s*품목|제조\s*기업|공장\s*직영/,'제품별 제조 주체와 직접 생산 범위를 표시하고 완제품 판매와 주문 제작을 구분하세요.');
    check('order_terms','소량 구매와 대량 발주 조건',/최소\s*수량|최소\s*주문|대량\s*(?:주문|구매)|납기|공급단가|사업자\s*회원/,'최소 주문 수량과 납기, 견적에 필요한 규격을 정리하고 일반 구매와 대량 주문 문의를 나누세요.');
  }
  const goalEvidence=action?actions.filter(a=>matchesGoal(a.text,action)).slice(0,4):[];
  checks.push({id:'goal',label:`다음 행동 · ${goalLabel}`,status:action?'observed':'review',evidence:goalEvidence.slice(0,3),guide:goalKey==='read'?'본문·출처·관련 자료를 실제로 읽고 이동하는 경로를 확인하세요. 버튼 개수·문의 폼 유무를 성과로 평가하지 않습니다.':`${goalLabel} 경로를 실제로 실행해 연결 대상·준비사항·완료 기준을 확인하세요. 입력 폼이나 완료 화면은 정적 HTML만으로 검증하지 않습니다.`});
  const explicitLabel=verifiedPurpose&&identified?identified.label:editorial?'정보·콘텐츠형':fortuneOverview?'사주·운세 정보 안내형':declaredIndustry&&!sector&&(!place||place.sector==='local')&&!structuredKind&&
    (!commerce||declaredIndustry.category==='ecommerce')?`${INDUSTRY_LABELS[declaredIndustry.category]} · ${labels[kind]}`:labels[kind];
  const note=fortuneOverview?'검색 설명에서 사주·운세 주제를 확인했습니다. 풀이·상담의 시작 링크와 완료 화면은 확인되지 않았습니다. 도구 페이지나 예약 안내 주소를 입력하면 해당 동선을 따로 진단할 수 있습니다.':undefined;
  return WebsitePurposeSchema.parse({version:1,kind,label:business?.label||explicitLabel,declaredIndustry,sourceUrl:data.finalUrl||data.url,capturedAt:data.seoEvidence?.capturedAt,evidence:bounded,...(sector&&!commerce&&!business?{sector}:{}),...(business?{business}:{}),goal:{key:goalKey,label:goalLabel,observed:!!action,evidence:goalEvidence},pricingObserved,checks,note:business?.note||note||'입력 페이지의 제목·본문·행동 문구로 분류한 목적 후보입니다. 사업 전체의 유형이나 실제 전환 성과를 확정하지 않습니다. 문구 관측은 내용의 정확성·최신성·실제 동작 검증과 구분하며, 미확인은 부재나 감점 사유가 아닙니다.'});
}

export function purposePrompt(data:PurposeInput){const p=analyzeWebsitePurpose(data);return JSON.stringify({kind:p.kind,label:p.label,note:p.note,goal:p.goal,evidence:p.evidence,community:p.community,sector:p.sector,business:p.business?JSON.parse(businessPrompt(p.business)):undefined,medical:medicalPrompt(data.medicalAudit),checks:p.checks.map(c=>({label:c.label,applicable:c.status!=='not_applicable',status:c.status,evidence:c.evidence.slice(0,2)})),rule:'community가 있을 때 커뮤니티는 게시판 탐색·글 열람·회원가입·질문과 댓글 참여·재방문을 주된 흐름으로 평가한다. 교육·광고·대행 의뢰는 별도 목적이다. 게시글 제목과 입점업체의 금액·주장을 운영사의 CTA·가격·서비스·실적으로 해석하지 않는다. 공개 글 표본의 근거는 원문 URL과 구분하고 홈페이지에 합산하지 않는다. 페이지 목적과 업종별 기준에 맞춰 분석한다. sector가 있으면 해당 업종의 실제 제공 범위·담당 주체·조건·상담 행동을 우선하며 각 evidence를 현재 원문으로만 취급한다. 기준 항목과 추천 질문은 업체가 제공한다고 확인된 사실이 아니다. 정보형·기업형·공공형과 비커머스 서비스에 상품 배송·재고·장바구니·후기·별점을 필수로 요구하지 않는다. 업종의 caution을 지키며 미확인 목적·수치·운영 조건은 추측하지 않는다.'});}
export function outOfPurpose(text:string,p:WebsitePurpose){
  if(!isNonCommerce(p))return false;
  const retail='(?:장바구니|재고|배송비|배송.?정책|반품.?정책|최소.?주문|구매.?버튼|결제.?버튼|상품.?가격|판매.?상품)';
  const change='(?:추가|등록|구현|설치|부재|없|누락|부족|노출|개선)';
  if(p.business?.industry==='fortune')return /장바구니|재고|배송비|실물\s*배송|반품\s*배송|출고/.test(text);
  if(p.sector?.id==='medical_consulting'&&/초진|내원\s*(?:준비|예약)|진료\s*(?:시간|과목|예약|접수)|비급여|의료진\s*(?:면허|자격|소개)/.test(text))return true;
  return new RegExp(`${retail}.{0,20}${change}|${change}.{0,12}${retail}|상품.?등록`).test(text)||(['content','public_service'].includes(p.kind)&&/후기.?부재|후기.?추가|가격표.?추가|고객.?리뷰.?추가|비용과 계약|제공 업체/.test(text));
}
