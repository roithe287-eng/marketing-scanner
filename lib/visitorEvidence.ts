import {academyId,academyEvidence} from './languageAcademy';
import {visitorProfiles} from './visitorProfiles';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {isEditorialPage} from './pageRole';
import {sameSite} from './siteIdentity';
import {overviewEvidence} from './overviewEvidence';
import type {ExtractedWebsiteData} from './extractWebsite';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'h1'|'bodyText'> &
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'communityContext'|'productContext'|'productDiscovery'|'schemaTypes'|'h2'|'siteEditing'|'ctaButtons'>>;
const indirect=/시공사례|합격후기|대학입시|대학병원|대학교.{0,12}(?:병원|의료원|의학센터|산학협력단|도서관|박물관|학술정보관|미술관|평생교육원)|제작사례|협력업체|도입사례|대행사|홍보대행|채용대행|옥외광고|상담센터|포트폴리오|예약대행|여행사|주변명소|분양|인근|체험단|탐방기|솔직후기|구축사례|포털제작|솔루션전문|비교추천|university\s+hospital|admissions consulting|portfolio/i;
const irrelevant=/\b(?:article|news|blog|press|boards?|jobs?|recruit|column|clients?|portfolio|reviews?|story|magazine|product|partners?)\b/i;
const normalize=(v:string)=>v.replace(/[\s·ㆍ|｜\u200b]+/gu,'').toLowerCase();
const excluded=/채용공고|채용안내|보도자료|점검중|운영종료|영업종료|운영하지|접속차단|광고문의|바로가기모음|개인정보|관련사이트|고객사|참여기관|이용후기|수상소식|사업종료|서비스종료|채용공고|입찰공고|채용정보안내|채용을|신규채용|개인정보처리/;
const eligible=(t:string)=>t.length>=2&&t.length<=240&&!excluded.test(normalize(t))&&!/@|https?:\/\/|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/.test(t);
export function visitorDecision(d:Input):IndustryDecision|undefined{
 const url=d.finalUrl||d.url;
 if(!sameSite(d.url,url)||d.collectionNotice||d.communityContext||
   irrelevant.test(new URL(url).pathname)||isEditorialPage(d))return;
 const heading=[d.title,...d.h1.slice(0,4)].join(' ');
 const name=normalize(heading);
 if(!name||indirect.test(name)||indirect.test(heading)||/온라인몰|쇼핑몰|공식몰|쇼핑하기|스마트스토어|광고제작|의원|전문병원|온라인스토어|홈페이지제작|솔루션개발/.test(name))return;
 if(/(?:개발|제작|구축|디자인|납품)\s*(?:실적|포트폴리오|사례)|고객사\s*소개|마케팅\s*대행|(?:교육|입시)\s*컨설팅/.test(d.description))return;
 // Keep the broad 학원 exclusion for universities and generic online courses.
 if(name.includes('학원')){
   const evidence=academyEvidence(d,url);
   const rule=visitorProfiles.find(v=>v.id===academyId)!;
   return evidence?{status:'matched',label:rule.label,category:rule.category,sourceUrl:url,evidence}:undefined;
 }
 const main:IndustryEvidence[]=[];
 const add=(field:IndustryEvidence['field'],value:string)=>{
   const text=value.trim().replace(/\s+/g,' ');
   if(!eligible(text))return;
   main.push({field,text,url});
 };
 add('title',d.title);
 d.h1.slice(0,4).forEach(v=>add('heading',v));
 add('description',d.description||'');
 const rows:IndustryEvidence[]=[];
 const seen=new Set<string>();
 for(const text of (d.bodyText||'').slice(0,12000).split(/\n+|\s+[|｜]\s+/).slice(0,550)){
   const v=text.trim().replace(/\s+/g,' '),t=normalize(v);
   if(!eligible(v)||seen.has(t)||/^(?:관련사이트|패밀리사이트|유관기관|주요고객사|주변관광지)/.test(t))continue;
   seen.add(t);rows.push({field:'body',text:v,url});
 }
 if(!main.length||!rows.length)return;
 const office=main.find(r=>r.field!=='description'&&/[가-힣]{2,12}(?:시청|구청|군청|광역시|특별자치도|특별시|특별자치시|도청|시 누리집|구 홈페이지)/.test(r.text));
 const civic=rows.filter(r=>/민원|전자정부누리집|주민센터|구정소식|구청장|시정소식|군정소식|정보공개|고시공고|행정복지센터/.test(normalize(r.text)));
 if(office&&civic.length>=2&&/\.go\.kr$/i.test(new URL(url).hostname)&&!d.productContext?.commerce&&!d.productDiscovery?.commerce)
   return overviewEvidence(d)??{status:'page_type',kind:'public_service',label:'지방자치단체·민원 안내',sourceUrl:url,evidence:[office,...civic.slice(0,3)]};
 const matches:IndustryDecision[]=[];
 for(const rule of visitorProfiles){
   // Administrative services must pass the institution and service checks in overviewEvidence.
   if(rule.id===academyId||rule.id.startsWith('visit_institution_')||rule.id==='visit_civic'||rule.id==='visit_policy')continue;
   if((d.productContext?.commerce||d.productDiscovery?.commerce)&&!['visit_perform','visit_job','visit_exhibit','visit_rail','visit_university'].includes(rule.id))continue;
   if(['visit_stay','visit_park'].includes(rule.id)&&/여행사|투어|패키지여행|항공권|여행예약|호텔비교|여행상품|골프여행|여행을/.test(normalize(heading+' '+d.description)))continue;
   if(rule.id==='visit_university'&&/대학(?:교)?굿즈|기념품|학과잠바|대학서점|장바구니|학위복대여/.test(name))continue;
   if(rule.id==='visit_air'&&/항공권검색|항공권비교|저가항공권|여행예약|자유여행/.test(name))continue;
   const self=main.find(r=>rule.identity.test(r.text)||rule.identity.test(normalize(r.text)))||
    (['visit_coffee','visit_dining','visit_vehicle','visit_park','visit_course','visit_job'].includes(rule.id)&&
       !/기사|협회|병원|쇼핑몰|창업컨설팅|홍보대행|사용후기|입학|대학|시청|구청|전시회|의원|광고|밀키트|식자재|지역정보|진흥원|리뷰/.test(name)&&
       /^(?:\/[a-z]{2,5}){0,3}(?:\/(?:index|main|home)(?:\.[a-z]{2,5})?)?\/?$/i.test(new URL(url).pathname)
      ?rows.slice(0,90).find(r=>r.text.length<48&&rule.identity.test(normalize(r.text))):undefined);
   if(!self)continue;
   if(rule.id==='visit_course'&&/출판|서점|대학교재/.test(heading+d.description)&&!/교육\s*플랫폼|온라인\s*강의/.test(d.description))continue;
   if(rule.id==='visit_stay'&&/항공권|패키지여행|여행지추천/.test(normalize(d.bodyText.slice(0,1500))))continue;
   if(rule.id==='visit_air'&&self.field==='description'&&!/항공사|항공운송|공식홈페이지|airline/i.test(normalize(self.text)))continue;
   if(self.field==='description'&&/인근|제휴|과제|고객사|솔루션|컨설팅|적용사례|마케팅|영업대행|대학교\s*대상/.test(self.text))continue;
   if(rule.id==='visit_university'&&self.field==='description'&&!/(?:총장|학부|대학소개|입학처|campus)/i.test(name+normalize(d.bodyText.slice(0,3000))))continue;
   const evidence=[self];
   for(const pattern of rule.details){
     const match=rows.find(r=>(pattern.test(normalize(r.text))||pattern.test(r.text))&&
      !evidence.some(e=>normalize(e.text).includes(normalize(r.text))||normalize(r.text).includes(normalize(e.text))));
     if(match)evidence.push(match);
   }
   if(rule.id==='visit_stay'&&evidence.length<4)continue;
   if(evidence.length<3||self.field==='body'&&evidence.length!==4)continue;
   if(self.field==='body')evidence.unshift(main[0]);
   evidence.splice(4);
   if(rule.id==='visit_job'&&/자사채용|사내공고|인재채용|직원채용/.test(name))continue;
   if(rule.id==='visit_coffee'&&/치킨|버거|패스트푸드|피자|스테이크|샌드위치/.test(normalize(d.description+heading)))continue;
   matches.push({status:'matched',label:rule.label,category:rule.category,sourceUrl:url,evidence});
 }
 // Prefer an existing more specific course profile over its general alternative.
 if(matches.length===2&&matches.some(v=>v.status==='matched'&&v.label==='교육·온라인 학습')){
    const course=matches.find(v=>v.status==='matched'&&v.label==='온라인 강의·직무교육');
    if(course)return course;
 }
 if(matches.length===1)return matches[0];
}
