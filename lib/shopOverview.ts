import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {sameSite} from './siteIdentity';
import {isEditorialPage} from './pageRole';
import {isExcludedOffering} from './websiteIdentity';

type ShopPage=Pick<ExtractedWebsiteData,'title'|'description'|'bodyText'|'url'|'h1'>&
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'productDiscovery'|'productContext'|'collectionNotice'|'communityContext'|'schemaTypes'>>;
type Catalogue=[string,RegExp,RegExp[]];
const collections:Catalogue[]=[
 ['식품·음료 판매',/\bgrocer(?:y|ies)\b|식료품|신선식품|식품몰|식품 전문몰/i,
  [/fresh produce|fresh fruit|fresh vegetables|신선과일|신선채소/i,/meat & seafood|fresh meat|smoked (?:ham|salmon)|한우|정육|수산물/i,
   /breads? & bakery|custom cakes|베이커리|제과제빵/i,/dairy & eggs|fresh milk|유제품|계란/i]],
 ['패션·의류 판매',/여성의류|의류|스포츠웨어|패션|lookbook|룩북|clothing|apparel|jeans|fashion|sportswear|athletic wear|sneakers|activewear/i,
  [/원피스|드레스|스커트|레깅스|dresses|skirts|leggings/i,/셔츠|니트|블라우스|shirts|tops|sweaters|hoodies|jerseys/i,/팬츠|데님|슬랙스|청바지|pants|jeans|trousers|shorts/i,/아우터|다운재킷|재킷|자켓|jackets|coats|outerwear/i,/운동화|스니커즈|신발|shoes|sneakers|footwear/i,/^(?:bags|handbags|가방)$/i]],
 ['화장품·뷰티용품 판매',/beauty|skin.friendly ingredients|skin\s*care|makeup|cosmetics|향수|화장품|스킨케어|뷰티/i,
  [/skin\s*care|toners?|토너/i,/serums?|essence|ampoule|세럼|앰플/i,/cleansers?|클렌징/i,/tinted lip|make.up|makeup|eye shadow|mascara|메이크업|립스틱/i,/hair\s*care|shampoo|헤어케어/i,/fragrance|perfume|향수/i,/repair cream|moisturi[sz]ers?|sun\s*screen|피부보습|자외선차단/i]],
 ['가구·리빙 판매',/가구|인테리어소품|가정용품|home improvement|home decor|furniture|home furnishings/i,
  [/sofas?|living room|sectionals|소파/i,/desks|dining|chairs|책상|식탁/i,/bedding|bedroom|mattresses|침실|침구/i,/lighting|outdoor furniture|조명/i,/appliances|bathroom|bath &|kitchen|주방/i,/flooring|building supplies|hardware|건축자재/i]],
 ['생활가전 판매·렌탈',/생활가전|주방가전|가전제품|가전\s*렌탈/, [/정수기|식기세척기/,/전기밥솥|밥솥|전기레인지/,/청소기|공기청정기|가습기/]],
];
const clean=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const secondary=/[<>{}]|does not (?:sell|offer)|no longer (?:available|sold)|discontinued|제작사례|협력사|대행사|시공사례|트렌드 분석|개인정보|관련기사|보도자료|서비스종료|고객후기|@|https?:|\d{3}[- ]\d{3,4}[- ]\d{4}|access denied|affiliate links|compare prices|buying guide|case studies|sponsored by|web design|advertising agency/i;

type ShopDecision=Extract<IndustryDecision,{status:'matched'}>;
export function shopOverview(d:ShopPage):ShopDecision|undefined{
 const url=d.finalUrl||d.url;
 if(!sameSite(d.url,url)||url.length>4000||d.collectionNotice||d.communityContext||isEditorialPage(d)||
    /\/(?:blog|articles?|press|news|careers|portfolio|reviews?|search|partners|magazine|about|projects?|campaigns?)(?:[\/._?-]|$)/i.test(new URL(url).pathname))return;
 const header=[d.title,d.description,...d.h1.slice(0,3)].join(' ');
 if(secondary.test(header)||isExcludedOffering(header)||/도매|원단|제작 전문|유니폼 제작|맞춤 제작|fabric supplier|제조전문|제조사|전문병원|피부과|학원|교육과정|컨설팅|마케팅대행|공식 블로그|비교\s*추천|merchant solutions|for merchants|online courses|factory|manufactur(?:er|ing)|hotel|hospital|digital agency/i.test(header))return;
 const rows:IndustryEvidence[]=[];
 const seen=new Set<string>();
 function add(field:IndustryEvidence['field'],value:string,where=url){
   const text=value.trim().replace(/\s+/g,' '),id=clean(text);
   if(id.length<2||text.length>(field==='body'?95:210)||seen.has(id)||secondary.test(text)||isExcludedOffering(text))return;
   rows.push({field,text,url:where});seen.add(id);
 }
 add('title',d.title);add('description',d.description||'');d.h1.slice(0,3).forEach(v=>add('heading',v));
 const top=rows.slice();
 const source=[...d.productDiscovery?.sources||[],...d.productContext?.sources||[]];
 for(const item of source.slice(0,16))if(sameSite(item.url,url)&&item.url.length<=2048)add('product',item.name,item.url);
 for(const line of d.bodyText.slice(0,16000).split(/\n+/).slice(0,550)){
   if(/^(?:고객 후기|제작사례|고객사|입점 브랜드 후기|포트폴리오|our clients|customer reviews|customer stories)$/i.test(line.trim()))break;
   add('body',line);
 }
 const items=rows.slice(top.length);
 const cart=rows.find(v=>/^(?:결제하기|구매하기|장바구니(?:에 담은 수량)?|쇼핑백|쇼핑카트|주문조회|주문내역|orders and delivery|(?:grocery )?pickup & delivery|my bag|shop now|shop all|shop new arrivals|add to (?:cart|bag)|(?:shopping )?(?:cart|bag|basket)|checkout|shop online|go shop|장바구니 보기)(?:[ (0-9)]|$)/i.test(v.text));
 const shop=top.find(v=>/공식\s*(?:온라인)?(?:스토어|몰|샵)|온라인\s*쇼핑|온라인몰|쇼핑몰|\bshop\b|online store|official store|free shipping|쇼핑하세요/i.test(v.text));
 const priced=new Set(items.filter(v=>/(?:\bKRW|USD|\$)\s*[\d,.]{2,}|[\d,]{4,}\s*원/i.test(v.text)).map(v=>v.text)).size>=2;
 const inventory=new Set(items.filter(v=>v.field==='product').map(v=>v.url)).size>=2;
 if(!cart&&!inventory&&!priced)return;
 const hits:ShopDecision[]=[];
 const distinct=(a:IndustryEvidence,b:IndustryEvidence)=>!clean(a.text).includes(clean(b.text))&&!clean(b.text).includes(clean(a.text));
 const department=/종합몰|종합\s*쇼핑|department store|wholesale|open marketplace|백화점/i.test(header);
 const wide=[/^(?:식품|신선식품|food|grocery|groceries)$/i,/^(?:가구(?:\/침구\/인테리어)?|가전(?:세트)?|전자제품|furniture|home|electronics)$/i,/^(?:beauty|뷰티|화장품(?:\/향수)?|makeup)$/i,/^(?:여성패션|패션|의류|clothing|shoes|women|men|패션의류)$/i]
    .map(p=>items.find(v=>p.test(v.text))).filter((v):v is IndustryEvidence=>!!v);
 const fashionStore=/패션|의류|apparel|clothing|sportswear|fashion/i.test(header)&&
    !items.some(v=>/^shop by department$/i.test(v.text))&&
    !/department store|백화점|jewelry.{0,35}makeup|종합몰|가전제품|grocery/i.test(header);
 if(!fashionStore&&wide.length>=3&&(shop||department)&&cart)return {status:'matched',category:'ecommerce',label:'종합 쇼핑몰',sourceUrl:url,evidence:[cart,...wide.slice(0,3)]};
 if(department)return;
 for(const [label,pattern,terms]of collections){
   const identity=top.find(v=>pattern.test(v.text));
   const catalogue=inventory&&cart?top[0]:undefined;
   if(!identity&&!shop&&!catalogue)continue;
   if(label==='식품·음료 판매'&&!identity)continue;
   if(fashionStore&&!identity)continue;
   const proof:IndustryEvidence[]=[];
   for(const term of terms){
     const item=items.find(v=>term.test(v.text)&&v!==cart&&proof.every(p=>distinct(v,p)&&
       (p.field!=='product'||v.field!=='product'||p.url!==v.url)&&terms.some(t=>t.test(p.text)!==t.test(v.text))));
     if(item)proof.push(item);
   }
   // Some family clothing stores organize the whole catalog by age.
   if(!proof.length&&identity&&label==='패션·의류 판매'&&/clothing|의류/i.test(identity.text)&&
       items.some(v=>/free shipping|무료배송/i.test(v.text))){
     const age=items.find(v=>/^(?:boys|girls|baby & toddler|아동복)$/i.test(v.text));
     const adult=items.find(v=>/^(?:men|women|남성복|여성복)$/i.test(v.text));
     if(age&&adult)proof.push(age,adult);
   }
   // Short storefronts may have a single featured item. Require an explicit
   // order/delivery line in addition to a multi-category retail headline.
   if(proof.length===1&&identity&&label==='화장품·뷰티용품 판매'&&cart&&
       /makeup|메이크업/i.test(identity.text)&&/skin\s*care|스킨케어/i.test(identity.text)&&
       /fragrance|향수/i.test(identity.text)){
     const delivery=items.find(v=>/free shipping|same.day delivery|무료배송/i.test(v.text)&&v!==cart&&v!==proof[0]);
     if(delivery)proof.push(delivery);
   }
   if(proof.length<(identity?2:3))continue;
   if(!identity&&catalogue&&!shop&&new Set(proof.filter(v=>v.field==='product').map(v=>v.url)).size<2)continue;
   if(label.includes('렌탈')&&!items.some(v=>/렌탈|렌털/.test(v.text)))continue;
   const anchor=identity||shop||catalogue!;
   const purchase=[cart,shop].find((x):x is IndustryEvidence=>!!x&&x!==anchor&&distinct(x,anchor));
   if(!purchase&&!inventory&&!priced)continue;
   // Preserve evidence that payment or ordering is offered, even when the top
   // navigation contains several product lines and no structured inventory.
   if(!purchase&&!proof.some(v=>v.field==='product'||/[0-9,]+\s*원|[$]\d/.test(v.text)))continue;
   hits.push({status:'matched',category:'ecommerce',label,sourceUrl:url,evidence:[anchor,...proof.slice(0,purchase?2:3),...(purchase?[purchase]:[])]});
 }
 if(hits.length!==1)return;
 return hits[0];
}

/** A purchase flow takes priority only when the retailer identifies its own offering. */
export function retailHeadline(d:Pick<ShopPage,'title'|'description'>){
 return /식품몰|신선식품|grocer(?:y|ies)|의류|쇼핑몰|온라인몰|종합생활가전|shop online|clothing|online store|skin.friendly ingredients|skin\s*care|makeup|beauty|cosmetics|화장품|뷰티|home furnishings|furniture/i.test(d.title+' '+d.description);
}
