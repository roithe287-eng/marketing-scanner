import {companyFields} from './companyFields';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {industryDocuments} from './industrySourceScope';
import {sameSite} from './siteIdentity';
import {classificationText,isExcludedOffering,isSecondarySection,ownBusinessRole} from './websiteIdentity';
import {isEditorialPage} from './pageRole';
import {keywordList} from './industryLanguage';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'h1'|'h2'|'description'|'bodyText'> &
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'productDiscovery'|'productContext'|'businessDocuments'|'communityContext'|'schemaTypes'|'jsonLdSchemas'|'siteEditing'>>;
const secondary=/고객사|협력사|관계사|계열사|계열회사|그룹사|패밀리사이트|family sites?|family companies|고객\s*사례|사례\s*소개|파트너사|사업실적|포트폴리오|납품처|입점사|관련\s*기사|추천글|사용\s*후기|리뷰|보도자료|수주\s*(?:공시|소식)|채용공고|주가정보|주식정보|저작권|copyright|press release|our clients|case stud(?:y|ies)|portfolio|testimonial|customer stories/i;
const excluded=/제공하지|하지\s*않|미취급|아닙니다|준비\s*중|종료|중단|공급\s*불가|거래처|인근|고객을\s*위한|수강|취업|의뢰인|\d{4}[.-]\d{1,2}[.-]|\d{2,3}[- ]\d{3,4}[- ]\d{4}|@|https?:|[＃#]/;
const corporate=/전문\s*기업|브랜드\s*소개|공식\s*홈페이지|업계|제조|인사말|IR센터|ABOUT|Co[.,]\s*Ltd|Our Story|Products|회사\s*안내|기업\s*홈페이지|개발\s*업체|경영\s*정보|회사\s*(?:소개|개요|정보|연혁)|기업\s*(?:소개|정보|개요|지배구조)|사업\s*(?:소개|영역|분야|개요|현황)|사업장\s*(?:안내|현황)|투자\s*정보|주주\s*정보|지속가능\s*경영|경영\s*이념|연구\s*개발|생산\s*시설|기업\s*공시|회사명|주식회사|\(주\)|㈜|about us|our business|company|corporate|business area|investor relations|\bIR\b|\bCEO\b|\bR&D\b|\bcorporation\b/i;
const catalog=/^PRODUCTS?$|^SOLUTION$|^제품$|^사업$|운행\s*정보|제품\s*이야기|제품\s*검색|제품\s*분류|회사\s*소개|주요\s*브랜드|제품\s*목록|기술\s*정보|주요\s*사업|사업\s*제휴|사업부문|제품\s*안내|사업장\s*소개|제품\s*(?:소개|정보|문의|검색|안내|특징|리스트|라인업|자료)|주요\s*제품|사업\s*(?:영역|분야|부문|소개)|사업부|연구\s*분야|기술\s*소개|생산\s*품목|사업\s*안내|제품군|주요\s*서비스|솔루션\s*소개|\b(?:products?|services|business|technology|solutions|portfolio|manufacturing|R&D)\b/i;
const own=/develops?|supplies|manufactures?|사업부|전문가용|열관리|혁신|제약|프로그램|산업|브랜드|파이프라인|전문|개발|제작|제조|생산|공급|연구|제공|납품|기업|회사|사업|선도|기술|판매|만듭|유통|솔루션|제품|제지|제약|약품|건설|텔레콤|designs?|manufacturer|provider|supplier|we (?:offer|develop)|speciali[zs]|products?|corporation|production|company|business/i;
const clean=(v:string)=>v.toLowerCase().replace(/[\s.,·&/()–-]/g,'');
const blockedPath=/\/(?:blog|news|reviews?|portfolio|cases?|jobs?|recruit|press|articles?|clients?|insights|board|notice|magazine|investors?|stock|search|cart|careers?|customer-stories|partners?)(?:[/?._-]|$)/i;
const skip=/법무법인|치과의원|의료법인|(?:요양|대학교|종합|전문)병원|세무사|학원|대학교|광고\s*대행사|협회|연합회|산업전시회|박람회|전문몰|공식몰|쇼핑몰|온라인\s*(?:스토어|몰)|IT\s*프로젝트\s*플랫폼|프리랜서\s*(?:매칭|중개)|중개\s*플랫폼|종합\s*포털|신문사|매거진|컨설팅\s*(?:전문|회사)|상장\s*기업\s*분석|(?:의원|병원)(?:$|\s|[·|])/i;
type Row=IndustryEvidence & {normalized:string;primary:boolean};
const quote=({url,field,text}:Row):IndustryEvidence=>({url,field,text});

/** A corporate catalogue is not the same thing as a shop or a client list.
 * The field comes from what is offered, never the domain or the filing category. */
export function companyDecision(d:Input):IndustryDecision|undefined{
 const url=d.finalUrl||d.url,head=[d.title,...d.h1].join(' ');
 if(!sameSite(url,d.url)||d.collectionNotice||d.communityContext||d.productContext?.commerce&&d.productContext.sources.some(s=>s.kind!=='catalog_product')||
    isEditorialPage(d)||blockedPath.test(new URL(url).pathname)||skip.test(head)||secondary.test(d.title)||isExcludedOffering(head))return;
 const role=ownBusinessRole({title:d.title,h1:d.h1});
 if(role==='education'||role==='retail'||role==='agency')return;
 const body=d.bodyText.slice(0,12000);
 if(/주문하기|배송비|장바구니.{0,12}(?:담기|주문|구매)|바로\s*구매|수강\s*신청|진료\s*(?:예약|시간)|의료진\s*소개|입점사\s*모집|\badd to cart\b/i.test(body))return;
 // A news or customer section can be followed by another real product section.
 const parts=body.split(/\n+/).slice(0,420);
 const rows:Row[]=[],seen=new Set<string>();
 function add(field:IndustryEvidence['field'],input:string,source=url){
  const text=input.trim().replace(/\s+/g,' ');
  if(/합류하였|합류했|회사에서 근무|직원 인터뷰|입사하게|직무 인터뷰|홈페이지.{0,12}(?:구축|리뉴얼)/.test(text))return;
  if(!text||text.length>240||secondary.test(text)||excluded.test(text)||isExcludedOffering(text)||
    isSecondarySection('',text,source)||keywordList(text)&&!own.test(text))return;
  const normalized=classificationText(text),key=clean(normalized);
  if(key.length<2||seen.has(key))return;
  seen.add(key);rows.push({field,text,url:source,normalized,primary:field==='title'||field==='description'||field==='heading'});
 }
 add('title',d.title);
 d.h1.slice(0,6).forEach(v=>add('heading',v));
 add('description',d.description);
 const sections=d.siteEditing?.contentSections||[];
 const ignored=sections.filter(s=>secondary.test(s.heading)||isSecondarySection(s.heading,s.text,s.url)).map(s=>s.text);
 let pause=false;
 for(const line of parts){
  if(/^(?:패밀리\s*사이트|family sites?|그룹사 바로가기|관계사 바로가기|계열사 바로가기)\s*(?:열기|보기|바로가기)?$/i.test(line.trim())&&rows.length>24)break;
  if(secondary.test(line)&&line.length<42&&!/보도자료|주가정보|채용공고|주식정보|계열사|관계사|그룹사|family|press release/i.test(line)){pause=true;continue;}
  if(pause&&line.length<38&&/^(?:제품\s*(?:소개|정보)|사업\s*(?:분야|영역|소개)|주요\s*제품|our products|products|business|our business)$/i.test(line.trim()))pause=false;
  if(pause||ignored.some(t=>t.includes(line.trim())))continue;
  for(const v of line.split(/(?<=[.!?。])\s+/).slice(0,4))add('body',v);
 }
 const context=rows.map(r=>r.text).join('\n');
 if(!corporate.test(context)&&!(own.test(d.description)&&catalog.test(context))&&
   !/\b(?:develops?|manufactures?|supplies|specializes? in)\b/i.test(d.description))return;
 for(const doc of industryDocuments(url,d.businessDocuments).slice(0,6)){
  if(doc.source!=='merchant_html'||doc.url===url||blockedPath.test(doc.url)||secondary.test(doc.title)||!sameSite(doc.url,url))continue;
  for(const s of doc.sections.slice(0,10)){
   if(secondary.test(s.heading)||isSecondarySection(s.heading,s.text,doc.url))continue;
   for(const text of s.text.split(/\n+|(?<=[.!?。])\s+/).slice(0,4))add('document',text,doc.url);
  }
 }
 const samples=rows.map(r=>({...r,source:r.normalized+'\n'+r.normalized.replace(/(?<=[가-힣0-9])\s+(?=[가-힣])/g,'')}));
 const candidates: {score:number;decision:IndustryDecision}[]=[];
 for(const spec of companyFields){
  const re=new RegExp(spec.pattern.source,'ig');
  const matches=new Map<string,Row>();
  for(const row of samples){
   re.lastIndex=0;
   let hit:RegExpExecArray|null;
   while((hit=re.exec(row.source))){
    const term=clean(hit[0]);
    if(!term||matches.has(term))continue;
    matches.set(term,row);
   }
  }
  if(!matches.size)continue;
  const unique=[...new Set(matches.values())];
  const primary=unique.find(r=>r.primary);
  const linked=unique.filter(r=>r.field==='document');
  if(new Set(linked.map(r=>r.url)).size>1||linked.length===unique.length&&!unique.some(r=>own.test(r.text)))continue;
  const pair=unique.find(r=>r!==unique[0]&&!(r.field==='document'&&unique[0].field==='document'&&r.url!==unique[0].url)&&
   !clean(r.text).includes(clean(unique[0].text))&&!clean(unique[0].text).includes(clean(r.text)));
  const assertion=unique.find(r=>own.test(r.text)&&r.text.length>=5);
  const anchor=samples.find(r=>r.field!=='document'&&catalog.test(r.text)&&!unique.includes(r))||
    (primary&&assertion?samples.find(r=>r.field!=='document'&&corporate.test(r.text)&&!unique.includes(r)):undefined);
  if(!pair&&!(matches.size>=2&&assertion&&anchor)&&!(primary&&assertion&&anchor&&primary.text.length>=6&&
    /(?:전문(?:기업|업체|회사)?|업체|사업|생산|개발|제조|솔루션|제공|유통|공급|서비스|제약|혁신|develops?|corporation|manufacturer|specialist|company)/i.test(primary.normalized)))continue;
  if(!primary&&!assertion&&!(matches.size>=2&&pair&&anchor&&unique.some(r=>r.text.length<46)))continue;
  if(!primary&&matches.size===1&&!assertion)continue;
  if(!primary&&unique.every(r=>r.field==='body'&&/(?:업무협약|\bMOU\b|수상|기자|보도자료|인증 획득|관련주|시장 진출|체결|업계 최초|관계사|계열사|주가|협약식|했다\.|발표했다|밝혔다|시황)/i.test(r.text)))continue;
  if(!primary&&unique.every(r=>/^[가-힣a-zA-Z]{2,12}(?:제약|생명과학|약품|건설|제지|스틸|산업|전자|기업|제과)$/.test(r.text)))continue;
  if(!primary&&unique.every(r=>/거래소|주가|선정|공시|계열|수주|계약체결|고객사|[0-9]{6}|기자|협약|투자유치|[“”]|공법|주식시장|시상|수상/.test(r.text)))continue;
  if(!primary&&spec.key==='data'&&unique.some(r=>/공법|시공|건설|건축/.test(r.text)))continue;
  if(!primary&&matches.size===1&&/^(?:반도체|자동차부품|전장부품|전자부품|패션|화장품|연료전지|배터리|리튬|led|로봇|의류|게임|music|software|construction|automotive|investment)$/i.test([...matches.keys()][0]))continue;
  if(!primary&&unique.every(r=>/인정범위|평가시스템|시험항목|고객|납품처|도입|응용분야|적용분야|시상|수상|수주|[0-9]{4}년/.test(r.text)))continue;
  const extra=['appliance','enterprise','landscape','healthCo','agri','videoApp','valve','chipgear','metal','mediaCast','charge','rubber','idverify'].includes(spec.key)&&primary?6:0;
  if(spec.key==='entertainment'&&/게임개발|게임서비스|게임사업|게임소개|게임\s*전문|게임을|모바일\s*게임/i.test(context))continue;
  if(spec.key==='flight'&&/항공산업용|항공용|항공우주용|우주항공용/i.test(unique.map(r=>r.text).join(' '))&&/PCB|회로기판/i.test(context))continue;
  if(spec.key==='pharma'&&/의료\s*(?:장비|기기).{0,16}(?:제조|생산)/.test(d.description)&&!/의약품.{0,12}제조/.test(d.description))continue;
  if(!primary&&spec.key==='devices'&&unique.some(r=>/금속\s*표면처리\s*전문/.test(r.text)))continue;
  if(!primary&&spec.key==='software'&&unique.some(r=>/종합\s*인쇄|학술\s*출판/.test(r.text)))continue;
  const specific=primary&&(
   spec.key==='materials'&&/케미칼\s*소재|공정\s*소재|화학\s*소재|반도체\s*소재/.test(primary.text)||
   spec.key==='electronic'&&/PCB|인쇄회로기판/i.test(primary.text)||
   spec.key==='games'&&/게임|game/i.test(primary.text)||
   spec.key==='network'&&/이동통신|유선통신/.test(primary.text)||
   spec.key==='devices'&&/의료장비|의료기기|치과용|medical device/i.test(primary.text)||
   spec.key==='pharma'&&/제약$|약품$|치료제|의약품/.test(primary.text)||
   spec.key==='chip'&&/반도체$|semiconductor/i.test(primary.text)||
   spec.key==='ad'&&/브랜드 빌더|마케팅/.test(primary.text)||
   spec.key==='sensor'&&/lidar|라이다|현미경/i.test(primary.text)
  )?4:0;
  const score=extra+specific+(primary?6:0)+(assertion?3:0)+Math.min(4,matches.size)+Math.min(3,unique.length);
  const evidence=[...new Set([unique[0],pair,assertion,...(!pair?[anchor]:[])].filter((r):r is Row=>!!r))].slice(0,4).map(quote);
  if(evidence.length<2)continue;
  candidates.push({score,decision:{status:'matched',sourceUrl:url,category:spec.category,label:spec.label,evidence}});
 }
 const best=candidates.sort((a,b)=>b.score-a.score);
 if(!best.length||best[1]&&best[0].score-best[1].score<2)return;
 return best[0].decision;
}
