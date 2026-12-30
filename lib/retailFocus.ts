import {sameSite} from './siteIdentity';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import type {OwnProductSource} from './ownProductSchema';
import type {ExtractedWebsiteData} from './extractWebsite';

const skip=/상품리뷰|고객후기|포트폴리오|판매하지|제공하지|게시판|제품문의|입점문의|제작사례|광고대행|이용후기|개인정보|@|https?:|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/i;
const catalog=/종합\s*쇼핑|오픈\s*마켓|중고\s*거래|판매자\s*입점|멀티\s*브랜드|상품\s*중개|종합몰/;
const pet=/(?:반려(?:동물|견|묘)|강아지|고양이|애견|애묘|펫푸드|펫\s*간식)/;
const rules=[
 {name:'반려동물 식품·용품',item:/덴탈\s*(?:껌|츄)|우피\s*껌|개껌|노즈워크|강아지\s*간식|동결건조\s*간식|영양\s*간식|사료|터그놀이|반려견용|반려묘용/,anchor:pet},
 {name:'생활해충 관리용품',item:/버그\s*(?:클리너|크리너)|(?:진드기|해충|바퀴벌레|빈대|초파리)\s*(?:퇴치|기피|제거|관리|케어|방제|살충)|살충제|피레트린/,anchor:/해충|진드기|벌레|살충|기피제|빈대|버그\s*[크클]리너/},
 {name:'생활·탈취용품',item:/탈취제|탈취볼|탈취\s*스프레이|냄새\s*제거제|소취제/,anchor:/탈취|소취|냄새\s*제거|악취\s*제거/},
 {name:'식품·면류',item:/쌀\s*(?:국수|소면|면)|컵\s*국수|콩\s*(?:국수|소면|면)|곤약\s*면|메밀\s*(?:국수|소바|면)|현미\s*국수|잡곡\s*면/,anchor:/쌀국수|소면|콩면|국수|밀가루\s*없|글루텐\s*프리|면류/}
];
type Input=Pick<ExtractedWebsiteData,'title'|'bodyText'|'h1'> & Partial<Pick<ExtractedWebsiteData,'description'|'productContext'|'productDiscovery'|'communityContext'>>;
export function retailFocus(data:Input,base:IndustryDecision):IndustryDecision{
 if(data.communityContext||base.status==='page_type')return base;
 if(base.status==='review'&&(base.reason!=='insufficient'||!data.productContext?.commerce))return base;
 if(base.status==='matched'&&(!['commerce','ecommerce','pet'].includes(base.category)||base.label.includes('종합 쇼핑')))return base;
 const url=base.sourceUrl, rows:IndustryEvidence[]=[];
 function add(field:IndustryEvidence['field'],value:string,source=url){
  const text=value.normalize('NFKC').replace(/\s+/g,' ').trim();
  if(!text||skip.test(text)||text.length>240||rows.some(t=>t.text===text))return;
  rows.push({field,text,url:source});
 }
 add('title',data.title);
 for(const t of data.h1.slice(0,3))add('heading',t);
 add('description',data.description||'');
 const headings=rows.slice(),headline=headings.map(row=>row.text).join(' ');
 if(catalog.test(headline)||/동물병원|방역\s*서비스|전문\s*시공|공식\s*대행|원료\s*제조|제품\s*개발|의류\s*전문|주문\s*제작|사용\s*후기/.test(headline))return base;
 const inventory:OwnProductSource[]=[...(data.productContext?.sources||[]),...(data.productDiscovery?.sources||[])];
 for(const p of inventory.slice(0,30))if(sameSite(p.url,url)&&p.url.length<4000)add('product',p.name,p.url);
 const catalogRows=rows.slice(headings.length);
 for(const line of data.bodyText.slice(0,12000).split(/\n+/).slice(0,320)){
  if(/^(고객후기|상품리뷰|추천\s*게시물|리뷰\s*모음|관련\s*게시물)/.test(line.trim()))break;
  if(line.length<=115)add('body',line);
 }
 const offers=rows.slice(headings.length),hits:IndustryDecision[]=[];
 const kitchen=catalogRows.find(e=>/수세미|주방\s*세제|행주|주방\s*청소/.test(e.text));
 const odor=headings.find(e=>/탈취제|소취제/.test(e.text));
 if(kitchen&&odor&&!headings.some(e=>/신발\s*전문|운동화\s*전문/.test(e.text)))
   return {status:'matched',category:'ecommerce',sourceUrl:url,label:'생활·주방용품 판매',retailSpecialties:['생활·주방용품'],evidence:[odor,kitchen]};

 for(const rule of rules){
  const anchor=headings.find(r=>rule.anchor.test(r.text));
  const named=catalogRows.filter(r=>rule.item.test(r.text));
  const products=offers.filter(r=>rule.item.test(r.text));
  const explicit=headings.some(r=>rule.item.test(r.text));
  const independent=new Set(named.map(t=>t.text.replace(/[\d\s.()[\]_-]/g,''))).size;
  const onPage=products.filter(t=>/가격|상품명|판매가|[0-9]\s*(?:원|ml|개|g|봉|입|팩|종)|구매/i.test(t.text));
  const bodyAnchor=offers.find(o=>rule.anchor.test(o.text));
  const clearItem=named.some(o=>/덴탈\s*(?:껌|츄)|우피\s*껌|개껌|탈취제|쌀\s*국수|콩\s*소면|피레트린|버그\s*[크클]리너/.test(o.text));
  const supported=base.status==='matched'&&base.category==='ecommerce'&&clearItem&&catalogRows.length===1&&bodyAnchor&&
    !/구매\s*사은품|증정품|함께\s*구매|테스터|사은품/.test(bodyAnchor.text)&&headings.length>0;
  if(rule.anchor===pet&&!anchor&&!bodyAnchor&&!named.some(o=>/덴탈\s*(?:껌|츄)|우피\s*껌|개껌/.test(o.text)))continue;
  // A use case or an ingredient never displaces an explicit product type.
  if(!(supported||anchor&&(named.length||explicit&&products.length||onPage.length>=2)||
       independent>=2&&named.length*2>catalogRows.length&&bodyAnchor||
       !anchor&&bodyAnchor&&named.length===1&&catalogRows.length===1&&onPage.length>=2))continue;
  if(!anchor&&/신발\s*전문|가방\s*브랜드|여성\s*의류|침구\s*전문|화원|꽃배달|건강기능식품\s*전문/.test(headline))continue;
  const evidence=Array.from(new Set([...(anchor?[anchor]:bodyAnchor?[bodyAnchor]:[]),...named,...products,...headings.slice(0,1)])).slice(0,4);
  if(evidence.length<2)continue;
  hits.push({status:'matched',category:'ecommerce',sourceUrl:url,label:rule.name+' 판매',retailSpecialties:[rule.name],evidence});
 }
 return hits.length===1?hits[0]:base;
}

// Explicit provider descriptions take precedence over incidental footer or product words.
export function providerFocus(data:Input,base:IndustryDecision):IndustryDecision{
 if(base.status==='page_type'||base.status==='review'&&base.reason!=='insufficient'||data.communityContext)return base;
 const sourceUrl=base.sourceUrl;
 const title=[data.title,...data.h1.slice(0,2)].join(' ').replace(/\s+/g,' ').trim();
 const desc=(data.description||'').replace(/\s+/g,' ').trim();
 const intro=title+' '+desc;
 if(!title||skip.test(intro)||/뉴스|매거진|인터뷰|이용후기|대행사|구축사례|졸업작품|지원사업|공모전|보도자료|모집공고|함께하는\s*기획전|중고거래|포트폴리오/.test(intro))return base;
 const evidence:IndustryEvidence[]=[];
 for(const [field,text] of [['title',title],['description',desc]] as const){
   if(text&&!evidence.some(e=>e.text===text))evidence.push({field,text:text.slice(0,230),url:sourceUrl});
 }
 type Category=Extract<IndustryDecision,{status:'matched'}>['category'];
 const pick=(category:Category,label:string,specialty?:string):IndustryDecision=>({sourceUrl,evidence,status:'matched',category,label,...(specialty?{retailSpecialties:[specialty]}:{})});
 const additional=data.bodyText.slice(0,6500).split(/\n+/).map(t=>t.trim()).filter(t=>t&&t.length<160&&!skip.test(t)&&!/호스팅|사업자등록|대표자|통신판매업|제공자|copyright|고객후기/i.test(t));
 const add=(re:RegExp)=>{
   const t=additional.find(t=>re.test(t)&&!evidence.some(e=>e.text===t));
   if(t&&evidence.length<4)evidence.push({field:'body',text:t,url:sourceUrl});
   return !!t;
 };
 if(base.status==='matched'){
   if(base.category==='event'&&/웨딩\s*밴드|결혼\s*반지/.test(title)&&/주얼리|쥬얼리|인그레이빙|예물|웨딩\s*밴드\s*브랜드/.test(desc)&&!/예식장|촬영|홀\s*대관/.test(intro))
     return pick('ecommerce','웨딩 주얼리 판매','웨딩 주얼리');
   if(/클라우드·데이터 인프라/.test(base.label)&&base.evidence.some(e=>/호스팅\s*서비스\s*제공자/.test(e.text))){
     if(/구독\s*(서비스|공유|관리|플랫폼|모음|할인|중개)|OTT|파티\s*모집|공동\s*구독/i.test(intro)&&add(/구독|파티장|파티원|OTT|공유\s*서비스/i))return pick('it_service','온라인 구독 플랫폼');
     if(!/클라우드\s*(서버|인프라|구축)|서버\s*호스팅|데이터\s*센터/.test(intro))return {sourceUrl,status:'review',reason:'insufficient',evidence};
   }
   if(/음악·공연 콘텐츠/.test(base.label)&&/아카데미|academy|교육|학원/i.test(intro)&&add(/작곡|프로듀싱|작사|미디/)&&add(/수강|강사진|레슨|수업|커리큘럼/))
     return pick('education','음악·작곡 교육');
   return base;
 }
 if(evidence.length<2)return base;
 if(/아이스하키/.test(title)&&/아이스하키\s*(클럽|교실|팀)/.test(desc)&&!/용품|장비\s*판매/.test(intro))return pick('sports','아이스하키 클럽');
 if(/오디오툰/.test(title)&&/ASMR\s*플랫폼|오디오툰\s*플랫폼/i.test(desc))return pick('media','오디오 콘텐츠 플랫폼');
 if(/계란|달걀|유정란/.test(title)&&/정기\s*배송/.test(title)&&/계란|달걀|유정란/.test(desc)&&/멤버십|정기\s*배송/.test(desc))return pick('ecommerce','계란 정기배송','식품 정기배송');
 if(/온라인\s*스토어|공식몰/.test(title)&&/IT\s*액세서리\s*브랜드|디지털\s*액세서리\s*브랜드/i.test(desc))return pick('ecommerce','디지털 액세서리 판매','디지털 액세서리');
 if(/마스터링\s*스튜디오/.test(desc)&&add(/믹싱|마스터링|음원|녹음|mastering|mixing/i))return pick('media','음원 마스터링 스튜디오');
 return base;
}

// For a sparse shop homepage, require a real sale signal and a coherent product family.
// Match English category navigation only if multiple distinct jewellery types coexist.
export function shopFamily(data:Input & Partial<Pick<ExtractedWebsiteData,'imageAlts'|'h2'|'ogDescription'|'ogTitle'>>,base:IndustryDecision):IndustryDecision{
 if(base.status!=='review'||base.reason!=='insufficient'||data.communityContext)return base;
 const url=base.sourceUrl;
 const rows:IndustryEvidence[]=[];
 const add=(field:IndustryEvidence['field'],v:string,source=url)=>{
   const text=v.normalize('NFKC').replace(/\s+/g,' ').trim();
   if(text&&text.length<=235&&!skip.test(text)&&!(/리뷰|후기|기사|뉴스|협찬|제휴 광고|외부 사이트|협력사|구매대행|언론보도/.test(text))&&!rows.some(t=>t.text===text))rows.push({field,text,url:source});
 };
 const intro=[data.title,data.description,...data.h1].join(' ');
 if(catalog.test(intro)||/병원|의원|피부과|클리닉|도매몰|제조사례|마케팅대행|포트폴리오|취업|뉴스|잡지|대여점|인터뷰|블로그/.test(intro))return base;
 for(const p of [...data.productContext?.sources||[],...data.productDiscovery?.sources||[]])if(sameSite(p.url,url))add('product',p.name,p.url);
 for(const x of [data.title,data.description,data.ogTitle,data.ogDescription,...data.h1,...data.h2||[]])if(x)add('heading',x);
 for(const v of data.bodyText.split(/\n+/).slice(0,260)){
  if(/^(고객후기|고객리뷰|사용후기|상품리뷰|추천 게시물)/.test(v.trim()))break;
  add('body',v);
 }
 for(const x of data.imageAlts||[])add('body',x);
 const buy=rows.find(r=>/판매가|장바구니|[0-9,]{3,}원|구매하기|주문조회|결제하기|add to (bag|cart)|shopping bag|\bshop\b|\bcart\b/i.test(r.text));
 if(!buy&&!data.productDiscovery?.commerce&&!data.productContext?.commerce)return base;
 const matches:{specialty:string;proof:IndustryEvidence[]}[]=[];
 const pair=(specialty:string,a:RegExp,b:RegExp)=>{
  const p=rows.find(t=>a.test(t.text)),q=rows.find(t=>b.test(t.text));
  if(p&&q)matches.push({specialty,proof:[p,q]});
 };
 pair('주방·조리도구',/쿡웨어|프라이팬|후라이팬|플레이팅\s*(?:IH\s*)?팬|냄비/i,/인덕션|IH\s*(쿡웨어|팬)|프라이팬\s*세트|주방용품|조리용품|코팅팬/i);
 pair('화장품·보습 관리',/아토\s*크림|보습\s*크림|수분\s*크림|로션/,/보습|스킨케어|화장품|크림\s*[0-9]+\s*(?:ml|g)|피부\s*자극/i);
 const jewel=[/\brings?\b|반지/i,/\bnecklaces?\b|목걸이/i,/\bearrings?\b|귀걸이/i,/\bbracelets?\b|팔찌/i].map(rx=>rows.find(r=>rx.test(r.text))).filter((v):v is IndustryEvidence=>!!v);
 if(jewel.length>=3||jewel.length>0&&rows.some(r=>/14k|18k|스털링|실버\s*925|jewell?ery|주얼리/i.test(r.text)))matches.push({specialty:'주얼리',proof:jewel});
 if(matches.length!==1)return base;
 const {specialty,proof}=matches[0];
 const evidence=Array.from(new Set([...proof,...buy?[buy]:[],...rows.filter(r=>r.field==='product')])).slice(0,4);
 if(evidence.length<2&&proof[0].field!=='product')return base;
 return {status:'matched',category:'ecommerce',label:specialty+' 판매',retailSpecialties:[specialty],sourceUrl:url,evidence};
}
