import {separateCharge,checkoutNotice,customerVoice,pressOrNews,isCatalogQuote,retailPrice,focusPaths,type ReadingFocus} from './reportReadingFocus';
import {sameSite} from './siteIdentity';
import {elementLocation,excerptLocation,evidenceExcerpt,type SourcePosition} from './sourceLocation';
import type {MarketingReport} from './reportSchema';
import type {PageElement} from './siteEditingSchema';
import {editingEvidence} from './siteGuidebook';
import {safeHttpUrl} from './citationMeasurement';
import {industryDocuments} from './industrySourceScope';
import {isConsentBoilerplate} from './contentBoilerplate';

const clean=(text:string)=>text.replace(/\s+/g,' ').trim();
export type SourceGroup={id:string;text:string;kinds:PageElement['kind'][];occurrences:number;sourceUrl:string;heading:string;chrome:boolean;truncated:boolean;positions?:SourcePosition[];linkIds:string[]};
export type SourceLink={id:string;url:string;labels:string[];category:'page'|'action'|'internal'|'external';occurrences:number;references?:{heading:string;text:string}[]};
export type SourceLibrary={groups:SourceGroup[];links:SourceLink[];rawCount:number;pageUrl:string;capturedAt?:string;newCapture:boolean};
/** Preserve functional queries and anchors; remove tracking and synthetic text fragments only. */
export function sourcePageUrl(value:string):string|null{
 const safe=safeHttpUrl(value);if(!safe)return null;
 const url=new URL(safe);
 if(url.hash.includes(':~:'))url.hash=url.hash.split(':~:')[0].replace(/^#$/,'');
 if(url.href.endsWith('#'))url.hash='';
 for(const key of [...url.searchParams.keys()])if(/^utm_|^(?:fbclid|gclid|msclkid)$/i.test(key))url.searchParams.delete(key);
 return url.href;
}
export function buildSourceLibrary(report:MarketingReport):SourceLibrary{
 const page=editingEvidence(report),pageUrl=sourcePageUrl(page?.finalUrl||report.url)||'',groups:SourceGroup[]=[],links:SourceLink[]=[];
 const byText=new Map<string,SourceGroup>(),byUrl=new Map<string,SourceLink>();let rawCount=0;
 function link(value:string,label:string,action=false):SourceLink|undefined {
  const url=sourcePageUrl(value);if(!url)return;
  const prior=byUrl.get(url);
  if(prior){
   prior.occurrences++;
   if(label&&!prior.labels.includes(label))prior.labels.push(label);
   if(action&&prior.category==='internal')prior.category='action';
   return prior;
  }
  const category:SourceLink['category']=url===pageUrl?'page':pageUrl&&new URL(url).origin===new URL(pageUrl).origin?(action?'action':'internal'):'external';
  const entry:SourceLink={id:`L${String(links.length+1).padStart(2,'0')}`,url,labels:label?[label]:[],category,occurrences:1};
  links.push(entry);byUrl.set(url,entry);return entry;
 }
 if(pageUrl)link(pageUrl,'분석한 페이지');
 function add(text:string,kind:PageElement['kind'],heading='',chrome=false,truncated=false,href?:string,sourceUrl=pageUrl,position?:SourcePosition){
  const value=clean(text);if(!value)return;rawCount++;
  const id=href&&sourcePageUrl(href)!==pageUrl?link(href,value,kind==='cta'&&/문의|상담|신청|예약|견적|접수|등록|contact|apply|book/i.test(value))?.id:undefined,key=value.normalize('NFKC').toLowerCase(),prior=byText.get(key);
  const spot=position??{page:sourceUrl,href:!truncated&&(kind==='text'||kind==='heading')?excerptLocation(sourceUrl,evidenceExcerpt(value)):null};
  if(prior){if(!prior.positions!.some(p=>p.page===spot.page&&p.href===spot.href&&p.selector===spot.selector))prior.positions!.push(spot);prior.occurrences++;if(!prior.kinds.includes(kind))prior.kinds.push(kind);if(id&&!prior.linkIds.includes(id))prior.linkIds.push(id);prior.chrome=prior.chrome&&chrome;prior.truncated=prior.truncated&&truncated;return;}
  const group={id:`S${String(groups.length+1).padStart(2,'0')}`,text:value,kinds:[kind],occurrences:1,sourceUrl,heading,chrome,truncated,positions:[spot],linkIds:id?[id]:[]};groups.push(group);byText.set(key,group);
 }
 const elements=page?.siteEditing?.elements||[];
 for(const e of elements)add(e.text,e.kind,e.section?.label||e.heading||'',!!e.region&&['nav','header','footer'].includes(e.region),e.truncated,e.kind==='cta'?e.href:undefined,pageUrl,{page:pageUrl,href:elementLocation(pageUrl,e),selector:e.selector});
 if(page){
  if(!elements.some(e=>e.kind==='title'))add(page.title,'title');
  if(!elements.some(e=>e.kind==='description'))add(page.description,'description');
  for(const h of [...page.h1,...page.h2])if(!byText.has(clean(h).normalize('NFKC').toLowerCase()))add(h,'heading');
  for(const section of page.siteEditing?.contentSections||[]){
   const prior=byText.get(clean(section.text).normalize('NFKC').toLowerCase());
   if(!prior){add(section.text,'text',section.heading,false,section.truncated,section.url);continue;}
   // The same captured node may appear in both inventories: enrich it without counting it twice.
   prior.chrome=false;prior.truncated=prior.truncated&&section.truncated;
   if(!prior.kinds.includes('text')){
    prior.kinds.push('text');
    if(!section.truncated)prior.positions?.push({page:pageUrl,href:excerptLocation(pageUrl,section.text)});
   }
   if(!prior.heading)prior.heading=section.heading;
   const id=section.url&&sourcePageUrl(section.url)!==pageUrl?link(section.url,section.text)?.id:undefined;
   if(id&&!prior.linkIds.includes(id))prior.linkIds.push(id);
  }
  const chrome=elements.filter(e=>['nav','header','footer'].includes(e.region||'')).map(e=>clean(e.text));
  for(const line of page.bodyText.split(/\n+/)){
   const value=clean(line);if(value.length<32||value.length>1400||chrome.some(c=>c.includes(value))||/^(?:개인정보|이용약관|copyright|사업자등록)/i.test(value)||byText.has(value.normalize('NFKC').toLowerCase()))continue;
   add(value,'text','본문 발췌');
  }
 }
 for(const page of report.sitePurpose?.community?.pages||[])link(page.url,'커뮤니티 공개 표본 · '+page.title);
 const currentDocuments=report.sitePurpose?.business?.documents||[],retainedDocuments=page?.supplementalDocuments;
 // Industry reconciliation can update the label and replace its selected documents.
 // Preserve distinct captured references, including two captures of the same URL.
 const documents=!retainedDocuments||retainedDocuments===currentDocuments?currentDocuments:
  [...new Map([...currentDocuments,...retainedDocuments].map(d=>[JSON.stringify([d.url,d.source,d.sections]),d])).values()];
 const scopedDocuments=new Set(industryDocuments(pageUrl,documents));
 for(const doc of documents){
  const primary=doc.source==='merchant_html'&&scopedDocuments.has(doc);
  const basis=doc.source==='search_excerpt'?'검색 요약 · 원문 미검증':!doc.source?'수집 방식 미기록':primary?'같은 사이트 보완 원문':'다른 페이지 참고';
  const entry=link(doc.url,`${basis} · ${doc.title}`);
  if(!entry)continue;
  for(const section of doc.sections){
   const heading=[basis,section.heading].filter(Boolean).join(' · ');
   if(primary){add(section.text,'text',heading,false,false,doc.url,entry.url);continue;}
   const text=clean(section.text);
   if(!text)continue;
   const references=entry.references??=[];
   if(!references.some(r=>r.text===text&&r.heading===heading))references.push({heading,text});
  }
 }
 if(report.productContext?.status==='observed')for(const product of report.productContext.sources)link(product.url,product.name);
 for(const observed of report.siteDiagnostics?.pages||[])link(observed.url,'기술 점검 원문 · '+(observed.title||'제목 미감지'));
 for(const evidence of [...(report.answerContentPlan?.primaryKeyword?.evidence||[]),...(report.answerContentPlan?.secondaryKeywords.flatMap(k=>k.evidence)||[]),...(report.answerContentPlan?.questions.flatMap(q=>q.evidence)||[])])if(evidence.url)link(evidence.url,evidence.text.slice(0,70));
 return {groups,links,rawCount,pageUrl,capturedAt:page?.capturedAt,newCapture:!!page?.siteEditing?.contentSections};
}
export const CONTENT_FACETS=[
 {id:'offer',label:'서비스·주제',icon:'copywriting',match:/어학연수|대학유학|조기유학|초중고유학|영어캠프|인턴십|인턴쉽|워킹홀리데이|프로그램|커리큘럼|교육|컨설팅|서비스|사업|제품|상품|제작|판매|유니폼|의류|제공|주제|자료|연구|지원사업/,question:'무엇을 제공하거나 설명하나요?',action:'서비스·주제별로 대상, 포함 범위, 상세 안내를 한 묶음으로 정리하세요.'},
 {id:'audience',label:'대상·이용 지역',icon:'firstView',match:/초중고|대학생|직장인|입문자|대상|자격|전문가|기업|학생|가족|미국|캐나다|호주|영국|뉴질랜드|아일랜드|몰타|필리핀|지역|전국|위치/,question:'누구에게, 어느 지역에 해당하나요?',action:'대상·지역별 차이를 나누고, 각각에 적용되는 조건을 연결하세요.'},
 {id:'process',label:'이용·신청 흐름',icon:'conversionFlow',match:/상담|신청|수속|접수|예약|절차|단계|진행|문의|견적|다운로드|구독/,question:'관심을 가진 다음 무엇을 하면 되나요?',action:'문의·신청 다음에 진행되는 단계와 준비사항을 같은 화면에서 안내하세요.'},
 {id:'conditions',label:'비용·일정·조건',icon:'cta',match:/비용|가격|수강료|견적|기간|일정|포함|제외|조건|할인|무료|특가|마감|\d[\d,]*\s*원/,question:'비용과 일정에는 어떤 조건이 있나요?',action:'가격·일정 표현 옆에 적용 대상, 포함·별도 항목, 확인 날짜를 붙이세요.'},
 {id:'proof',label:'사례·전문성',icon:'trust',match:/후기|사례|합격|진학|수료|경력|노하우|수상|인증|연혁|전문|실적|프로젝트|출처|작성자|저자|센터|네트워크/,question:'고객이 어떤 근거를 확인할 수 있나요?',action:'사례·후기는 대상과 시점, 전문성·수상 주장은 확인 자료를 함께 보여주세요.'},
 {id:'support',label:'혜택·후속 지원',icon:'adLanding',match:/혜택|지원|관리|보장|장학|정착|사후|케어|이벤트|세미나|설명회/,question:'이용 전후에 어떤 지원을 받나요?',action:'혜택과 지원의 범위·기간·제외 조건을 구체적으로 나누세요.'},
] as const;
export type ContentFacetId=typeof CONTENT_FACETS[number]['id'];
/** Legal/footer copy can contain words such as ‘지원’; it is not a service claim. */
export function isBoilerplateSource(group:SourceGroup){
 const text=group.text;
 return group.chrome||isConsentBoilerplate(text)||/(?:사업자\s*등록\s*번호|통신\s*판매업?\s*(?:신고|등록)(?:번호)?)\s*[:：\-]?\s*(?:제)?\d{2,}|copyright|all\s+rights?\s+reserved|terms\s*(?:&|and)\s*conditions?|privacy\s*policy|^(?:이용약관|개인정보\s*(?:처리방침|취급방침))$/i.test(text);
}
function explainSelection(focus:ReadingFocus,facet:ContentFacetId,label:string,group:SourceGroup,term:string,routeOnly:boolean){
 const cue=(group.text.includes(term)?'원문의 ':'원문 구역 제목의 ')+'‘'+term+'’';
 if(routeOnly)return cue+' 링크를 확인했습니다. 연결된 화면의 절차와 작동 여부는 직접 확인하세요.';
 if(focus==='shop'){
   const amount=group.text.match(retailPrice)?.[0];
   if(facet==='offer'&&amount&&term!==amount)return cue+' 문구와 '+amount+'이 함께 표시돼 상품과 가격을 대조할 수 있습니다.';
   if(facet==='conditions'&&amount&&separateCharge(group.text)){
     if(/배송|반품|교환|택배|운송/.test(group.text))return cue+'은 배송·교환 조건에 표시된 금액입니다. 적용 기준을 확인하세요.';
     return cue+'은 할인·적립 조건에 표시된 금액입니다. 적용 기간과 대상을 확인하세요.';
   }
   if(facet==='conditions'&&amount)return cue+'은 표시 금액입니다. 옵션과 배송비를 포함한 결제액은 주문 단계에서 확인하세요.';
   if(facet==='conditions'&&/할인|쿠폰|적립/.test(term))return cue+' 혜택을 받으려면 어떤 조건을 충족해야 하는지 확인할 문구입니다.';
   if(facet==='audience')return cue+' 표현은 상품을 고를 때 비교할 수 있는 기준입니다.';
   if(facet==='proof'&&customerVoice.test(group.heading+' '+group.text))return cue+' 표시를 바탕으로 후기에서 골랐습니다. 개별 경험으로 배송이나 가격 정책을 판단할 수는 없습니다.';
 }
 if(focus==='solution'){
   if(facet==='conditions'&&/체험/.test(term))return cue+' 문구는 체험 조건을 보여줍니다. 종료 후 요금은 별도 확인이 필요합니다.';
   if(facet==='offer')return cue+' 표현에서 어떤 업무를 지원하는지 살펴볼 수 있습니다.';
 }
 if(focus==='course'&&facet==='conditions'&&/주간|개월|시간/.test(term))return cue+' 표현에서 학습 기간을 확인할 수 있습니다. 수강료는 별도 항목입니다.';
 if(focus==='giving'&&facet==='offer')return cue+' 문구에서 재단이 다루는 주제를 살펴볼 수 있습니다. 기부금 집행 내역은 별도 확인이 필요합니다.';
 return cue+' 표현을 기준으로 ‘'+label+'’에 연결했습니다.';
}
/** Explain the mapping with literal words from the page, never assert a business claim is verified. */
export function buildContentFacets(library:SourceLibrary,focus:ReadingFocus='general'){
 // A captured menu can substantiate a route, never the terms on the destination page.
 const linked=new Set(library.links.filter(x=>x.category!=='page'&&sameSite(x.url,library.pageUrl)).map(x=>x.id));
 const route=(g:SourceGroup)=>g.chrome||g.kinds.every(k=>k==='cta');
 const pool=library.groups.filter(g=>{
   if(checkoutNotice.test(g.text)||isConsentBoilerplate(g.text))return false;
   if(route(g))return focus!=='general'&&g.kinds.includes('cta')&&!g.truncated&&g.text.length<=60&&g.linkIds.some(id=>linked.has(id));
   return !isBoilerplateSource(g)&&!g.kinds.every(k=>['image','form','cta'].includes(k));
 });
 const specific:Record<ContentFacetId,RegExp>={offer:/어학연수|대학유학|조기유학|영어캠프|인턴십|워킹홀리데이|프로그램|커리큘럼|컨설팅|서비스|제품|사업/,audience:/대상|자격|학생|대학생|직장인|가족|지역|위치/,process:/절차|단계|신청 후|접수 후|상담 후|준비 서류/,conditions:/비용|가격|수강료|기간|일정|포함|제외/,proof:/후기|사례|경력|수상|인증|실적/,support:/혜택|장학|정착|사후|현지|출국|케어/};
 return CONTENT_FACETS.map(base=>{
  const definition=focus==='general'?undefined:focusPaths[focus].fields[base.id];
  const f=definition?{...base,label:definition[0],match:definition[1],question:definition[2],action:definition[3]}:base;
  const matchWord=(g:SourceGroup)=>{
   const source=g.heading+' '+g.text;
   if(route(g)&&f.id!=='process')return '';
   const testimonial=customerVoice.test(source);
   if(f.id!=='proof'&&(testimonial||pressOrNews.test(source)))return '';
   if(focus==='giving'&&pressOrNews.test(source))return '';
   if(f.id==='offer'&&focus==='shop'&&separateCharge(g.text))return '';
   if(f.id==='offer'&&/^(?:보도자료|고객센터|개인정보|서비스 이용약관|결제 안내)/.test(g.text))return '';
   const token=g.text.match(f.match)?.[0];
   if(token==='사업'&&/인사업무|사업자등록/.test(g.text))return '';
   if(token)return token;
   if(f.id==='proof'&&testimonial&&focus!=='giving'&&focus!=='course')return g.heading.match(customerVoice)?.[0]||g.text.match(customerVoice)?.[0]||'';
   return '';
  };
  const matches=pool.map(group=>({group,word:matchWord(group)})).filter(m=>m.word);
  const score=(g:SourceGroup)=>{
    const baseline=Number(specific[f.id].test(g.text))*(definition?2:8)+Number(g.kinds.includes('text'))*2+Number(g.text.length>=60);
    if(!definition)return baseline;
    if(route(g))return -1;
    const price=focus==='shop'&&(f.id==='offer'||f.id==='conditions');
    return baseline+(price&&isCatalogQuote(g.text)?20:price&&retailPrice.test(g.text)?13:0)
       +Number(g.text.length>11&&g.text.length<=210)*4+Number(!g.truncated)*2
       +Number(f.id==='offer'&&g.kinds.includes('description'))*7
       +Number(f.id==='proof'&&customerVoice.test(g.heading))*5
       +Number(f.id==='process'&&g.linkIds.length>0)*4;
  };
  const ranked=matches.map(m=>({...m,weight:score(m.group)})).sort((a,b)=>b.weight-a.weight||b.group.text.length-a.group.text.length);
  const comparable=(text:string)=>text.normalize('NFKC').replace(/\s/g,'').toLowerCase();
  const evidence:{group:SourceGroup;word:string}[]=[];
  for(const entry of ranked){
   const value=comparable(entry.group.text);
   if(evidence.some(e=>comparable(e.group.text).includes(value)||value.includes(comparable(e.group.text))))continue;
   evidence.push(entry);if(evidence.length===3)break;
  }
  const examples=evidence.map(({group:e,word})=>{
   const term=focus==='shop'&&f.id==='conditions'?e.text.match(retailPrice)?.[0]||word:word;
   const at=Math.max(0,e.text.indexOf(term));
   const start=e.text.length>240?Math.max(0,at-70):0,end=Math.min(e.text.length,start+240);
   const why=explainSelection(focus,f.id,f.label,e,term,route(e));
   const amount=focus==='shop'&&f.id==='offer'?e.text.match(retailPrice)?.[0]:undefined;
   const highlights=amount?[term,amount]:[term];
   return {...e,term,highlights,why,routeOnly:route(e),excerpt:(start?'…':'')+e.text.slice(start,end)+(end<e.text.length?'…':''),excerpted:start>0||end<e.text.length};
  });
  return {...f,count:matches.length,evidence:examples,why:examples.length?examples[0].why:'수집한 원문에서 이 내용을 찾지 못했습니다. 실제 페이지에 있는지 먼저 확인하세요.'};
 });
}

/** Only positions on the cited document can substantiate a quotation. */
export function groupLocations(group:SourceGroup,page?:string,selector?:string){
 const key=page&&sourcePageUrl(page);
 const spots=(group.positions||[]).filter(p=>!page||sourcePageUrl(p.page)===key);
 const exact=selector&&spots.find(p=>p.selector===selector);
 if(exact&&exact.href&&!exact.href.includes(':~:text='))return [exact.href];
 return [...new Set(spots.flatMap(p=>p.href?[p.href]:[]))].filter(href=>
   !href.includes(':~:text=')||spots.filter(p=>p.href===href&&p.selector).length<=1);
}

export type EvidenceRequest={url?:string;text:string;locator?:string;visible?:boolean;metadata?:boolean;partial?:boolean;anchor?:string;term?:string;legacyBody?:boolean};
export function resolveEvidence(library:SourceLibrary|null,{url,text,locator='',visible=false,metadata=false,partial=false,anchor,term,legacyBody=false}:EvidenceRequest){
 const page=url?safeHttpUrl(url):library?.pageUrl;
 const key=page&&sourcePageUrl(page),quote=clean(text);
 const hidden=metadata||/head\s*>|^title$|meta\[|검색 요약|페이지 설명|페이지 제목|속성값|JSON-LD|robots 메타/i.test(locator);
 const literal=evidenceExcerpt(quote,partial);
 const candidates=library?.groups.filter(g=>quote&&(g.text===quote||quote.length>=12&&g.text.includes(quote)||
   literal!==quote&&literal.length>=4&&g.text.includes(literal)||term&&g.text.includes(term))&&
   (g.positions||[{page:g.sourceUrl}]).some(p=>key&&sourcePageUrl(p.page)===key))||[];
 let group=candidates.find(g=>g.text===quote)||candidates.find(g=>g.text===literal)||(candidates.length===1?candidates[0]:undefined);
 let capturedPage=page;
 // Older answer plans stored the destination of an in-paragraph link as the quotation URL.
 if(!group&&legacyBody&&library&&key&&key!==library.pageUrl&&!hidden&&quote){
   const linked=library.links.find(link=>sourcePageUrl(link.url)===key);
   const matches=linked?library.groups.filter(g=>g.sourceUrl===library.pageUrl&&g.linkIds.includes(linked.id)&&g.kinds.includes('text')&&(g.text===quote||quote.length>=12&&g.text.includes(quote))):[];
   if(matches.length===1){group=matches[0];capturedPage=library.pageUrl;}
 }
 const positions=group&&!hidden?groupLocations(group,capturedPage||undefined,locator):[];
 const href=page&&anchor&&!hidden?excerptLocation(page,'',anchor):positions.length===1?positions[0]:
   !group&&visible&&!hidden&&page?excerptLocation(page,literal):null;
 return {page:capturedPage,group,href};
}
