import {companyFields} from './companyFields';
import {sameSite} from './siteIdentity';
import {isEditorialPage} from './pageRole';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
type Input=Pick<ExtractedWebsiteData,'url'|'title'|'h1'|'bodyText'|'description'> &
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'schemaTypes'|'productContext'|'productDiscovery'|'collectionNotice'|'communityContext'>>;
const rules:[string,RegExp,RegExp][]=[
 ['devices',/병원용.{0,12}(?:의료기기|장비)|치과의료기기|의료기기(?:제조|개발)|의료용(?:기기|장비)|medicaldevices?|medicalequipment/i,/장비.{0,12}(?:개발|판매|제조)|임플란트|의료기기|메디컬|장비소개|의료용|의료장비/],
 ['chipgear',/semiconductorequipment|반도체(?:검사|공정|제조|생산|조립|테스트)?장비/i,/equipmentlist|equipment|장비소개|공정장비|반도체|wafer/i],
 ['textile',/애슬레저|학생복|스포츠웨어|기능성의류|의류제조|봉제의류|유니폼제조/,/의류|패션|애슬레저|학생복|교복|봉제|웨어브랜드/],
 ['environment',/폐배터리|재활용전문|이차전지재활용|리사이클링전문|폐기물처리/,/리사이클링|재활용|recycling|자원순환/i],
 ['industryIT',/languageai|artificialintelligence|인공지능.{0,8}(?:개발|데이터|플랫폼)|데이터가공|학습용데이터/i,/aidata|aisolution|데이터구축|데이터가공|데이터분석|학습데이터/i],
 ['pharma',/동물용의약품|동물백신|동물용백신|animalvaccine/i,/동물용|백신|의약품|vaccines?/i],
 ['sensor',/골프.{0,12}(?:연구|시뮬레이터)|스포츠측정기/,/론치모니터|스윙분석기|스윙센서|launchmonitor/i],
 ['industrial',/산업용고무|산업용부품|정밀부품|구동장치/,/기계부품|연마재|고무부품|금속가공/],
 ['display',/마이크로디스플레이|microdisplay/i,/microdisplay|lcos|microled|디스플레이/i],
 ['cosmetics',/화장품.{0,18}(?:전문제조|oem|odm|생산전문)/i,/화장품|cosmetics?|화장품생산|뷰티사업/i],
 ['hvac',/보일러|산업용냉동기|산업용냉각기/,/보일러|열교환기|냉각기|열매체/],
 ['machines',/건설기계|건설장비|산업기계/,/중장비|굴착기|지게차|발전기|건설기계|건설장비/],
];
const compact=(s:string)=>s.replace(/[\s·,.-]/gu,'');
const secondary=/고객사|도입사례|인근|사용후기|고객후기|체험단|기자(?!재)|채용공고|취급하지|제공하지|생산하지|개발하지|취급종료|사업종료|협력업체|마케팅대행|재고없음|포트폴리오|기사제보|제작사례|언론보도|납품처|비교추천|기업분석|개인정보/;
/** On corporate catalogues, distinguish the maker from a clinic or sports facility
 * using an independent product line, supplier context and a first-party anchor. */
export function catalogIdentity(data:Input):IndustryDecision|undefined{
 const url=data.finalUrl||data.url;
 if(!sameSite(url,data.url)||data.collectionNotice||data.communityContext||isEditorialPage(data)||
    /\/(?:board|magazine|news|articles?|jobs?|press|cases?|client|blog|shop|review|portfolio|partner|recruit|notice)(?:[/.?#_-]|$)/i.test(url))return;
 const header=[data.title,...data.h1.slice(0,4),data.description].join(' ');
 if(secondary.test(compact(header))||/학원|쇼핑몰|공식몰|성형외과|진료안내|병원소개|피부과의원|치과의원|진료예약|의료법인|교육기관|회계법인|마케팅대행|광고대행|산업동향|의료진소개|박람회|산업전시회|미용실/.test(compact(header)))return;
 const body=data.bodyText.slice(0,10000);
 if(/진료\s*(?:시간|예약|접수)|의료진\s*소개|장바구니\s*담기|바로\s*구매|구매하기|결제하기|배송비|수강\s*신청|예약하기|내원\s*안내|add to cart|book appointment|buy now/i.test(body))return;
 const evidence:IndustryEvidence[]=[];
 const seen=new Set<string>();
 function add(field:IndustryEvidence['field'],v:string){
   const text=v.replace(/\s+/g,' ').trim(),k=compact(text);
   if(text.length<2||text.length>240||secondary.test(k)||seen.has(k)||/@|https?:\/\/|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/.test(text))return;
   seen.add(k);evidence.push({field,text,url});
 }
 add('title',data.title);data.h1.slice(0,4).forEach(t=>add('heading',t));add('description',data.description||'');
 body.split(/\n+/).slice(0,350).forEach(t=>add('body',t));
 const rows=evidence.filter(r=>r.field==='body');
 const find=(pattern:RegExp)=>rows.find(r=>pattern.test(compact(r.text)));
 const company=find(/^(?:회사소개|기업소개|기업정보|회사개요|회사연혁|기업개요|사업분야|사업소개|연구개발|투자정보|투자자정보|aboutus|company|companyprofile|corporate|investorrelations|ourbusiness|r&d)$/i);
 const catalog=find(/^(?:제품|제품소개|제품정보|제품문의|제품검색|제품분류|주요제품|사업분야|연구개발|사업영역|서비스소개|서비스안내|solutions?|products?|equipmentlist|ourproducts|business|device)$/i);
 const decide=(id:string,items:IndustryEvidence[])=>{
   const spec=companyFields.find(c=>c.key===id)!;
   const proof=Array.from(new Set(items)).slice(0,4);
   if(proof.length<2)return undefined;
   return {status:'matched' as const,category:spec.category,label:spec.label,sourceUrl:url,evidence:proof};
 };
 // Group menus can contain an entire subsidiary's product catalogue.
 // Require an explicit group identity and distinct organisational evidence.
 const self=(pattern:RegExp)=>evidence.find(r=>r.field!=='body'&&pattern.test(compact(r.text)));
 const group=self(/그룹(?:$|공식|소개|은|의|홈페이지|[|｜])|홀딩스|계열사정보|group(?:official|corporate|$|[|｜])|holdings|affiliates/i);
 if(group&&/^\/(?:[a-z]{2}\/?)?$/i.test(new URL(url).pathname)){
   const affiliates=find(/^(?:주요)?(?:계열사(?:소개|현황)?|그룹소개|그룹사|그룹사소개|affiliates|affiliatedcompanies|companies|ourcompanies|groupcompanies)$/i);
   const business=find(/^(?:사업(?:영역|분야|소개|부문)|(?:our)?business(?:areas|highlights)?|corporategovernance|회사소개|companyprofile|[a-z]+motorcompany)$/i)
     ||find(/그룹은.{0,35}[·,]|그룹공식|그룹연혁|그룹의역사/);
   if(affiliates&&business&&business!==affiliates)return decide('group',[group,affiliates,business]);
 }
 const org=self(/기업|서비스|기술|corporat/i),family=find(/^주요계열사$/);
 const divisions=rows.filter(v=>/^(?:커머스|광고|클라우드|핀테크|로보틱스|물류|식품|화학|건설|금융)$/.test(compact(v.text)));
 if(org&&family&&company&&divisions.length>=3&&find(/전체서비스|주요서비스|사업영역/))
   return decide('group',[org,family,...divisions.slice(0,2)]);
 const campaign=self(/전략&?브랜딩|마케팅대행|브랜드마케팅|브랜딩전략/);
 const agency=find(/마케팅네트워크|마케팅전문기업|광고대행사/),creative=find(/캠페인|광고제작|브랜드전략/);
 if(campaign&&agency&&creative&&creative!==agency)return decide('ad',[campaign,agency,creative]);
 const tyre=self(/타이어|tires?|tyres?/i),selection=find(/타이어찾기|타이어검색|사이즈별찾아보기|tirefinder/i);
 const vehicles=find(/승용차|차종별|차량별|passengercar/i);
 if(tyre&&selection&&vehicles&&selection!==vehicles&&!/정비소|렌탈|예약|장착점|중고|가격비교/.test(compact(header)))
   return decide('rubber',[tyre,selection,vehicles]);
 const lift=self(/엘리베이터|승강기제조|elevators?/i);
 const moving=find(/무빙워크|에스컬레이터|escalators?/i),floors=find(/저층용|고층용|대용량엘리베이터|승강기유지관리/);
 if(lift&&moving&&floors&&moving!==floors&&/제조|설치|생산/.test(header))return decide('elevator',[lift,moving,floors]);
 // Resolve product lines before broad terms such as "boiler" and "parts".
 // An isolated keyword, a client example or an unrelated menu cannot win.
 if(company||catalog){
   const source=company||catalog!;
   const pairs:[string,RegExp,RegExp,RegExp][]=[
     ['powerPlant',/발전설비|발전용보일러|발전플랜트|배열회수보일러|HRSG/i,
       /^(?:HRSG|배열회수보일러|발전용보일러)$/i,/플랜트기자재|발전플랜트|발전설비|제철설비|원자력설비/],
     ['processBoiler',/보일러|산업용열원/,/관류보일러|산업용보일러/,/진공온수보일러|무압온수보일러|증기보일러/],
     ['handTools',/(?:줄자|수공구|수평기|측정공구)(?:생산|제조|개발)/,/^(?:줄자|수평기|거리측정기)$/, /^(?:측정공구|수공구|정밀공구)$/],
     ['contractCare',/(?=.*(?:oem|odm|위탁생산))(?=.*(?:화장품|코스메틱))(?=.*(?:생활화학|세제))/i,
       /^(?:코스메틱|화장품|화장품사업|cosmetics)$/i,/^(?:생활화학|생활화학제품|생활세제|세제사업)$/],
   ];
   for(const [id,identity,left,right] of pairs){
     const title=evidence.find(v=>v.field!=='body'&&identity.test(compact(v.text)));
     const line=find(left),extra=rows.find(v=>v!==line&&right.test(compact(v.text)));
     if(title&&line&&extra)return decide(id,[title,line,extra,source]);
   }
 }
 if(company&&catalog){
   const tech=find(/융합IT컴퍼니|IT서비스전문기업|IT솔루션기업/i),auth=find(/로그인인증서비스|본인인증서비스|모바일인증서비스/);
   if(tech&&auth)return decide('software',[tech,auth,company]);
 }
 if(!catalog&&!company)return;
 const copper=find(/^신동(?:사업|제품)$/);
 const alloys=find(/동합금|비철금속|특수금속|압연제품/);
 if(copper&&alloys&&company&&catalog)return decide('metal',[copper,alloys,company,catalog]);
 const respiratory=find(/^respiratorycare$/i),monitor=find(/^patientmonitors?$/i),device=find(/^device[s]?$/i);
 if(respiratory&&monitor&&device&&catalog)return decide('devices',[catalog,device,respiratory,monitor]);
 const hits=rules.flatMap(([key,anchor,pattern])=>{
   const main=evidence.find(r=>r.field!=='body'&&anchor.test(compact(r.text)));
   if(!main)return [];
   const detail=rows.find(r=>pattern.test(compact(r.text))&&(!compact(main.text).includes(compact(r.text))||!!company&&!!catalog));
   const context=company||catalog!;
   if(!detail||detail===context||!company&&!/개발|제조|생산|기술|공급|연구|manufactur/i.test(main.text))return [];
   return [decide(key,[main,detail,context,...(catalog?[catalog]:[])])];
 });
 if(hits.length===1)return hits[0];
}

/** A fallback only for unresolved pages. Require the site's own offering plus two
 * independent details. Do not infer checkout from a brand's product list. */
export function catalogFallback(data:Input):IndustryDecision|undefined{
 const url=data.finalUrl||data.url;
 if(data.communityContext||data.collectionNotice||!sameSite(url,data.url)||isEditorialPage(data)||
   /\/(?:blog|cases?|reviews?|jobs?|news|articles?|press|board|clients?|partners?|portfolio|notice)(?:[.?/#_-]|$)/i.test(url))return;
 const headers:IndustryEvidence[]=[{url,field:'title',text:data.title.trim()},{url,field:'description',text:(data.description||'').trim()}];
 const names=compact(headers.map(e=>e.text).join(' '));
 if(!names||secondary.test(names)||/대행|제작사례|사용후기|컨설팅|디자인외주|추천순위|개발업체|협회|뉴스|기사|리뷰|개발사례|채용공고|비교사이트|전문병원|병원|의원|의료원|성형외과|피부과|부동산|학원|블로그|쇼핑몰제작/.test(names))return;
 const rows=Array.from(new Set(data.bodyText.slice(0,12000).split(/\n+/).map(t=>t.trim()).filter(t=>t.length>=2&&t.length<=120&&!secondary.test(compact(t))&&!/@|https?:|\d{2,3}[- ]\d{3,4}[- ]\d{4}/.test(t))));
 const storefront=/장바구니|바로\s*구매|판매가|구매하기|상품\s*주문|주문\s*내역/.test(data.bodyText);
 const specs:[string,string,RegExp,RegExp,RegExp][]=[
   ['cosmetics','화장품·스킨케어',/스킨케어|화장품|메디뷰티|더마솔루션|선크림|아름다움|스킨케어브랜드|코스메틱/,/클렌징|스킨케어|선케어|스킨케어루틴|앰플|세럼/,/피부고민|선크림|메이크업|에센스|아이크림|토너|보습|자외선차단|페이셜/],
   ['textile','패션·의류',/의류|패션|수영복|스포츠웨어|애슬레저|여성복|남성복|아웃도어/,/아우터|재킷|자켓|원피스|티셔츠|래쉬가드|맨투맨/,/바지|하의|팬츠|스커트|레깅스|사이즈가이드|이너웨어/],
   ['furnish','가구·리빙',/가구|침실|인테리어가구|오피스가구|공간디자인|사무공간/,/침대|책상|소파|사무용의자|책장/,/침실|거실|매트리스|서재|드레스룸|회의실|워크스테이션/],
   ['software','기업용 소프트웨어',/업무관리|업무용메신저|협업툴|전자서명|전자계약|문서관리|인사관리|hr데이터|디자인플랫폼|협업도구|프로젝트관리|기업용소프트웨어/i,/도입문의|요금제|무료체험|데모신청|도입상담|영업문의|무료시작|구독플랜/,/고객사례|도입사례|이용가이드|활용가이드|연동|서비스소개|워크플로|계약관리|문서작성|메신저|인사관리|제품소개|전자계약/],
   ['mobility','차량 공유',/카셰어링|공유차량|차량공유|차가필요할때|카쉐어링/,/차량대여|대여시간|대여요금|차종별|차량예약|차종안내/,/반납|주행요금|보험료|면허증|이용방법/],
   ['mediaCast','영상 콘텐츠',/스트리밍|드라마|다시보기|vod|동영상|영화/i,/드라마|애니메이션|다큐멘터리|예능|국내영화/,/이용권|구독하기|티비프로그램|실시간방송|무료체험|시청하기|인기시리즈/],
   ['fashionGoods','패션 잡화',/신발전문|운동화|스니커즈|패션잡화/,/신발|운동화|로퍼|스니커즈|트레킹화/,/구두|샌들|부츠|매장안내|브랜드소개/],
 ];
 const found:IndustryDecision[]=[];
 for(const [id,family,identity,one,two] of specs){
   const anchor=headers.find(h=>h.text.length<=240&&identity.test(compact(h.text)));
   if(!anchor)continue;
   const a=rows.find(t=>one.test(compact(t))&&!compact(anchor.text).includes(compact(t)));
   const b=rows.find(t=>t!==a&&two.test(compact(t))&&!compact(anchor.text).includes(compact(t))&&!compact(a||'').includes(compact(t)));
   if(!a||!b)continue;
   const field=companyFields.find(s=>s.key===id)!;
   const shop=storefront&&['cosmetics','textile','furnish','fashionGoods'].includes(id);
   const evidence:IndustryEvidence[]=[anchor,{field:'body',text:a,url},{field:'body',text:b,url}];
   if(shop){
    const action=rows.find(t=>/장바구니|바로\s*구매|판매가|구매하기|상품\s*주문|주문\s*내역/.test(t));
    if(!action)continue;
    evidence.push({field:'body',text:action,url});
   }
   found.push({status:'matched',sourceUrl:url,category:shop?'ecommerce':field.category,label:shop?family+' 판매':field.label,evidence});
 }
 if(found.length===1)return found[0];
}
