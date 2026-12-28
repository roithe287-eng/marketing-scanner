import {academyIdentity,hasCampusOptions} from './languageAcademy';
import {koreanRoadAddress} from './koreanRoadAddress';
import {captureRepairContext} from './homeRepair';
import {placeFromDescription} from './placeIndustry';
import {customApparelIdentity} from './customApparel';
import {ownBusinessRole,classificationText,offeringClauses,isContextOnlyEvidence,isSecondarySection} from './websiteIdentity';
import {publicBusinessSections} from './publicBusinessSections';
import * as cheerio from 'cheerio';
import {PLACE_DETECTION_ORDER,placeSector} from './localPlaceCatalog';
import type {LocalPlaceEvidence} from './localPlaceSchema';
import {captureSeasonalEvidence} from './seasonalPlaceEvidence';
import {seasonalIdentitySector} from './seasonalPlaceCatalog';
import {placeChannel} from './hospitalPlace';
import {sameSite,siteIdentity} from './siteIdentity';

const clean=(v:unknown,max=200)=>typeof v==='string'?v.replace(/\s+/gu,' ').trim().slice(0,max):'';
const provider=/광고\s*대행|마케팅|(?:병원|의료기관)\s*(?:(?:개원|경영|전문)\s*)?컨설팅|홈페이지\s*제작|웹\s*제작|솔루션|소프트웨어|뉴스|신문|매거진|블로그|협회|학회|채용|(?:업체|병원|맛집)\s*(?:비교|목록|검색\s*포털)/i;
const sensitive=/\/(?:reviews?|cases?|patients?|records?|consult|counsel|login|admin|예약|상담|환자)(?:[\/._-]|$)/i;
const localType=/^(?:LocalBusiness|Restaurant|Store|Pharmacy|BankOrCreditUnion|InsuranceAgency|FinancialService|.+Store|.+Salon|.+Restaurant|Hospital|MedicalClinic|Dentist|PhysiciansOffice|LegalService|Attorney|AccountingService|VeterinaryCare|PetSitting|CafeOrCoffeeShop|Bakery|FoodEstablishment|BarOrPub|Hotel|Motel|LodgingBusiness|Campground|BedAndBreakfast|TravelAgency|DaySpa|School|ExerciseGym|SportsActivityLocation|HealthClub|GolfCourse|AutoRepair|AutoDealer|AutoWash|AutomotiveBusiness|HomeAndConstructionBusiness|Plumber|Electrician|Locksmith|MovingCompany|GeneralContractor|RealEstateAgent|Optician|Florist|Museum|ArtGallery|MovieTheater|AmusementPark|TouristAttraction|EventVenue|AutoRental|SelfStorage|ChildCare|NursingHome|DryCleaningOrLaundry|FuneralHome)$/;
function addressText(value:unknown):string {
  if(typeof value==='string')return clean(value,300);
  if(!value||typeof value!=='object'||Array.isArray(value))return '';
  const v=value as Record<string,unknown>;
  return [...new Set(['addressRegion','addressLocality','streetAddress'].map(k=>clean(v[k],200)).filter(Boolean))].join(' ').slice(0,300);
}
// Read only a branch switcher that identifies the current branch beside its menu.
function linkedBranches($:cheerio.CheerioAPI,url:string,branch:string){
  const hosts=new Set<string>();
  if(!branch)return [];
  $('header ul,nav ul,[role="navigation"] ul').each((_,list)=>{
    const menu=$(list);
    if(menu.prev().text().trim()!==branch)return;
    menu.find('a[href]').each((_,node)=>{
      const anchor=$(node);
      if(!/^[가-힣\d ]{1,25}(?:점|지점)$/u.test(anchor.text().trim())||hosts.size>=12)return;
      try{
        const target=new URL(anchor.attr('href')!,url),site=siteIdentity(target.href);
        if(site&&!site.shared&&!sameSite(target.href,url)&&/^\/(?:index\.(?:php|html?))?$/iu.test(target.pathname))hosts.add(site.host);
      }catch{/* Ignore malformed links. */}
    });
  });
  return [...hosts];
}
/** Only bounded facts from the submitted public HTML; no Place scraping or API snippets sent to AI. */
export function captureLocalPlaceEvidence(html:string,url:string):LocalPlaceEvidence|undefined {
  const site=siteIdentity(url);if(!site||site.shared||/(?:^|\.)(?:naver\.com|naver\.me)$/.test(site.host)||sensitive.test(new URL(url).pathname))return;
  const $=cheerio.load(html);
  if($('meta[name="robots" i]').toArray().some(e=>/\b(?:noindex|none)\b/i.test($(e).attr('content')||'')))return;
  const title=clean($('head > title').first().text(),300),h1=clean($('h1').first().text(),200);
  const siteName=clean($('meta[property="og:site_name"]').attr('content'),120);
  const rawDescription=clean($('meta[name="description" i]').attr('content'),500);
  const description=isContextOnlyEvidence('',rawDescription)?'':rawDescription;
  const identity=[title,h1,siteName].filter(v=>v&&!isContextOnlyEvidence('',v)).join(' ').slice(0,500);
  const role=ownBusinessRole({title,h1:[h1],description});
  const apparel=(!role||role==='retail'||role==='manufacturing')&&customApparelIdentity(identity,description);
  if((['agency','software','manufacturing'].includes(role||'')&&!apparel)||provider.test(classificationText(identity)))return;
  const objects:Record<string,unknown>[]=[];
  const walk=(v:unknown,depth=0)=>{if(!v||typeof v!=='object'||depth>8||objects.length>=150)return;if(Array.isArray(v)){v.slice(0,40).forEach(x=>walk(x,depth+1));return;}const o=v as Record<string,unknown>;objects.push(o);Object.values(o).forEach(x=>walk(x,depth+1));};
  $('script[type="application/ld+json"]').slice(0,15).each((_,e)=>{const raw=$(e).text();if(raw.length<100000)try{walk(JSON.parse(raw));}catch{/* Invalid schema cannot establish identity. */}});
  const types=(o:Record<string,unknown>)=>(Array.isArray(o['@type'])?o['@type']:[o['@type']]).filter((v):v is string=>typeof v==='string').map(t=>t.replace(/^https?:\/\/schema.org\//,''));
  const entities=objects.filter(o=>types(o).some(t=>localType.test(t))&&(!o.url||typeof o.url==='string'&&sameSite(o.url,url)));
  const named=entities.filter(o=>clean(o.name)&&identity.replace(/\s/g,'').includes(clean(o.name).replace(/\s/g,'')));
  const samePage=(value:unknown)=>{try{const a=new URL(String(value),url),b=new URL(url);return a.origin===b.origin&&a.pathname.replace(/\/$/,'')===b.pathname.replace(/\/$/,'')&&a.search===b.search;}catch{return false;}};
  const entity=named.length===1?named[0]:entities.length===1&&(!clean(entities[0].name)||samePage(entities[0].url||entities[0]['@id']))?entities[0]:undefined;
  const ownTypes=entity?types(entity):[];
  const links:LocalPlaceEvidence['links']=[];
  $('a[href]').slice(0,500).each((_,e)=>{const a=$(e);const link=placeChannel(a.attr('href')||'',clean(a.text())+' '+clean(a.attr('aria-label')),true);if(link&&!links.some(l=>l.url===link.url)&&links.length<8)links.push(link);});
  const journeyLinks:NonNullable<LocalPlaceEvidence['journeyLinks']>=[];
  $('a[href]').slice(0,900).each((_,el)=>{
    const a=$(el);
    if(a.closest('form,[hidden],[aria-hidden="true"],.reviews,.testimonials,[data-private]').length)return;
    const label=clean(a.attr('aria-label')||a.text(),100),href=a.attr('href')?.trim();
    if(!href||href.startsWith('#'))return;
    let target:URL;
    try{target=new URL(href,url);}catch{return;}
    if(!/^https?:$/.test(target.protocol)||target.origin!==new URL(url).origin||target.username||target.password||target.href.length>2048)return;
    if(/(?:login|mypage|patient|member|personal|logout)/i.test(target.pathname)||[...target.searchParams.keys()].some(k=>!/^(?:menuCd|menuId|menuNo|mid|lang|page|dept|deptCd|category|tab)$/i.test(k)))return;
    const kind=/예약|상담.{0,4}(?:신청|문의)|문의하기/.test(label)?'booking':/진료시간|운영시간|영업시간|접수시간/.test(label)?'hours':/오시는\s*길|찾아오시는|교통안내|주차안내/.test(label)?'visit':/진료과|진료안내|서비스\s*안내|메뉴\s*안내/.test(label)?'offer':undefined;
    if(kind&&!journeyLinks.some(l=>l.kind===kind))journeyLinks.push({kind,url:target.href});
  });
  const industryText=(value:string)=>value.replace(/(?:반려동물|반려견|애견|강아지|고양이)\s*동반/gu,'');
  const semantic=classificationText(industryText([identity,clean(entity?.name),ownTypes.join(' ')].join(' ')));
  const clinical=/진료(?:시간|과목|안내|예약)?|의료진|전문의|초진|재진|내원|백내장|시력검사/i;
  const primarySections=publicBusinessSections(html,true).filter(s=>!isSecondarySection(s.heading,s.text));
  const primaryBody=primarySections.map(s=>s.text);
  const clinicalBody=clinical.test(classificationText([description,...primaryBody].join('\n')));
  const namedDept=/[가-힣A-Za-z]{1,24}(?:안과|내과)(?:의원)?(?=$|[\s|·-])/.test(title);
  const clinicalCandidate=!apparel&&(ownTypes.some(t=>placeSector('medical').types.includes(t))||clinicalBody);
  let sector=apparel?placeSector('custom_apparel'):role==='home'?placeSector('home_service'):role==='education'?placeSector('education'):role==='retail'?placeSector(placeSector('pet_store').identity.test(semantic)?'pet_store':'retail'):PLACE_DETECTION_ORDER.map(placeSector).find(s=>s.id!=='local'&&s.types.some(t=>ownTypes.includes(t)))
    ||PLACE_DETECTION_ORDER.map(placeSector).find(s=>s.identity.test(semantic));
  // Branded homepages often have only a brand in the title. Their own description may identify the offering.
  if(!sector&&namedDept&&clinicalCandidate)sector=placeSector('medical');
  if(!sector&&!provider.test(classificationText(description))){
    const candidate=placeFromDescription(description,primaryBody);
    if(candidate&&(candidate.id!=='medical'||clinicalCandidate))sector=candidate;
  }
  const seasonalSector=seasonalIdentitySector(semantic+' '+(!provider.test(classificationText(description))?classificationText(description):''));
  if((!sector||sector.id==='local')&&seasonalSector)sector=placeSector(seasonalSector);
  const pageTitle=clean(title.split(/[|｜│>–—]|\s-\s|::/u)[0].trim().replace(/\s+공식\s*(?:홈페이지|사이트)$/u,''),120);
  const storefrontBody=$('body').clone();storefrontBody.find('script,style,noscript,form,[hidden]').remove();
  const branchPage=/(?:본점|지점|[가-힣]{2,8}점)$/u.test(pageTitle)&&/영업시간|운영시간|오시는\s*길/u.test(storefrontBody.text())&&!!koreanRoadAddress(storefrontBody.text());
  if(!sector&&branchPage)sector=placeSector('local');
  if(!sector&&!links.length&&!entity&&!($('address,[itemprop="address"]').length&&/영업시간|운영시간|방문\s*(?:예약|상담)|오시는\s*길/.test($('body').text())))return;
  sector=sector||placeSector('local');
  const root=$('body').clone();root.find('script,style,noscript,form,input,textarea,[hidden],[aria-hidden="true"],.reviews,.testimonials,[data-private]').remove();
  root.find('h1,h2,h3,h4').each((_,e)=>{
    const heading=$(e);if(!isSecondarySection(clean(heading.text()),''))return;
    const section=heading.closest('section,article');
    if(section.length&&section.find('h1,h2,h3,h4').first()[0]===e)section.remove();
    else {heading.nextUntil('h1,h2,h3,h4').remove();heading.remove();}
  });
  const detailed=primaryBody;
  root.find('br').replaceWith('\n');root.find('p,li,h1,h2,h3,h4,div,section,address').append('\n');
  const lines=root.text().slice(0,30000).split(/\n+/u).map(v=>clean(v,700)).filter(Boolean);
  const text=lines.join(' ');
  const positiveText=(values:string[])=>values.flatMap(offeringClauses).map(classificationText).filter(v=>!/(?:불가|미제공|하지\s*않|취급하지|시행하지|운영하지|서비스\s*종료)/u.test(v)).join('\n');
  const positive=positiveText(lines),positiveDescription=positiveText([description]);
  const service=objects.find(o=>types(o).includes('Service')&&samePage(o.url||o['@id'])&&
    (!o.provider||o.provider===entity||typeof o.provider==='object'&&o.provider!==null&&'url' in o.provider&&sameSite(String(o.provider.url),url)));
  const structuredAddress=addressText(entity?.address);
  const markedAddress=clean(root.find('address,[itemprop="address"]').first().text(),300);
  const shortAddress=(value:string)=>value.length<=90&&!/[@|]|대표(?:자|이사)|전화|사업자|연락처|담당자|이메일|\d{2,3}-\d{3,4}-\d{4}/u.test(value)?value:'';
  const address=koreanRoadAddress(structuredAddress)||koreanRoadAddress(lines.join(' '))||koreanRoadAddress(markedAddress)||shortAddress(structuredAddress)||shortAddress(markedAddress);
  const repair=sector.id==='home_service'?captureRepairContext({headings:[h1,title],description,lines,served:service?.areaServed??entity?.areaServed,address,detailPage:new URL(url).pathname.split('/').filter(Boolean).length>0}):undefined;
  const physical=!!address||!!links.length||!!entity||/오시는\s*길|매장\s*(?:안내|찾기)|방문\s*상담|주차|찾아오시는/.test(text);
  if(!physical&&apparel)return;
  if(!physical&&/쇼핑몰|온라인\s*(?:전용|전문)|인터넷\s*쇼핑/.test(identity+' '+description))return;
  const declaredName=clean(entity?.name,120);
  let name=declaredName||siteName||pageTitle||clean(h1,120);
  // A search title may prefix the clinic name with a district. Use only a
  // single public business disclosure at this same address, never a guessed
  // shortening, a review or the name of another branch.
  if(sector.id==='medical'&&!declaredName&&koreanRoadAddress(address)&&name.includes(' ')){
    const disclosures=new Set<string>();
    root.find('footer,#footer,.footer,[role="contentinfo"]').slice(0,8).each((_,el)=>{
      const footer=$(el).text().slice(0,6000);
      for(const line of footer.split(/\n+/u)){
        const clinic=clean(line,500).match(/^([가-힣a-zA-Z0-9·]{2,48}(?:병원|의원|치과|클리닉))\s+대표(?:자|원장)?\s*[:：]/u)?.[1];
        if(clinic&&koreanRoadAddress(line)===address)disclosures.add(clinic);
      }
    });
    const [clinic]=disclosures;
    if(disclosures.size===1&&name.endsWith(' '+clinic)&&pageTitle.endsWith(' '+clinic))name=clinic;
  }
  if(!name)return;
  const legalNames=new Set<string>();
  const legalName=clean(entity?.legalName,120);
  if(legalName)legalNames.add(legalName);
  if(sector.id==='education')for(const label of text.matchAll(/학원등록번호/gu)){
    for(const match of text.slice(Math.max(0,label.index-90),label.index).matchAll(/[가-힣a-zA-Z0-9]{2,45}학원/gu))legalNames.add(match[0]);
  }
  const branch=clean((name+' '+h1).split(/\s+/u).find(v=>/^[가-힣A-Za-z0-9]+(?:본점|지점|점)$/u.test(v)&&!/(?:음식점|제과점|소매점|판매점|대리점|전문점|가맹점)$/.test(v)),80);
  const branchHosts=linkedBranches($,url,branch);
  const campusMenu=academyIdentity.test(identity)&&$('select').slice(0,40).toArray().some(node=>
    hasCampusOptions($(node).find('option').slice(0,60).toArray().map(o=>clean($(o).text(),32)))
  );
  const franchise=/프랜차이즈|가맹\s*(?:점|문의|창업)|전국\s*매장|매장\s*찾기/.test(text);
  const terms:LocalPlaceEvidence['terms']=[];
  const add=(group:LocalPlaceEvidence['terms'][number]['group'],term:string)=>{if(term&&!terms.some(t=>t.group===group&&t.term===term)&&terms.length<32)terms.push({group,term:term.slice(0,80)});};
  for(const term of sector.services)if(positive.includes(term)||positiveDescription.includes(term))add('상품·서비스',term);
  for(const term of ['주차','예약','영업시간','휴무','브레이크타임','라스트오더','포장','배달','픽업','야간','주말','반려동물 동반','휠체어'])if(positive.includes(term))add('방문·이용 조건',term);
  for(const term of ['어린이','가족','단체','직장인','초보','입문','소형견','대형견','고양이','강아지','기업'])if(positive.includes(term))add('고객·목적',term);
  if(branch)add('지역·지점',branch);
  const region=address.match(/^[가-힣]+\s+[가-힣]+(?:시|군|구)/u)?.[0];if(region)add('지역·지점',region);
  const specs:[string,string,RegExp][]=[['offer','상품·서비스 설명',new RegExp(sector.services.join('|'),'i')],['hours','운영시간 안내',/영업시간|진료시간|운영시간|휴무|브레이크타임|라스트오더/],['price','가격·비용 안내',/가격|요금|비용|비급여|진료비|금액\s*\(원\)|상담료|수강료|[\d,]+\s*원/],['visit','방문·주차 안내',/주차|오시는\s*길|찾아오시는|휠체어/],['booking','예약·문의 안내',/예약|방문\s*상담|문의|연락처/],['conditions','이용·취소 조건',/취소|환불|준비\s*(?:서류|사항|물)|이용\s*조건|포함|불포함/]];
  const signals=specs.flatMap(([key,label,re])=>{const line=[...detailed,...lines].filter(v=>re.test(v)).sort((a,b)=>Number(b.length>=15)-Number(a.length>=15)||Number(/\d/.test(b))-Number(/\d/.test(a)))[0];if(!line)return [];const at=line.search(re);const section=primarySections.find(section=>section.text===line);return [{key,label,excerpt:line.slice(Math.max(0,at-35),at+110).trim(),...(section?.anchor?{anchor:section.anchor}:{}),...(section?.mobileAnchor?{mobileAnchor:section.mobileAnchor}:{}),...(section?.anchorScope?{anchorScope:section.anchorScope}:{})}];});
  const images=root.find('img').slice(0,200).toArray();
  const seasonal=captureSeasonalEvidence({sector:sector.id,identity,description,headings:root.find('h2,h3').slice(0,20).toArray().map(e=>clean($(e).text(),160)),lines});
  return {contextVersion:2,contextReviewed:true,...(repair?{repair}:{}),...(seasonal?{seasonal}:{}),sector:sector.id,journeyLinks,name,...(legalNames.size?{legalNames:[...legalNames].slice(0,4)}:{}),identity,address,branch,franchise,...(campusMenu?{campusMenu}:{}),...(branchHosts.length?{branchHosts}:{}),links,terms,signals,media:{images:images.length,described:images.filter(e=>!!clean($(e).attr('alt'))).length,videos:Math.min(100,root.find('video,iframe[src*="youtube"],iframe[src*="vimeo"]').length)}};
}
