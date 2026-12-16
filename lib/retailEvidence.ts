import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
import {sameSite} from './siteIdentity';

type Input=Pick<ExtractedWebsiteData,'title'|'description'|'bodyText'> &
 Partial<Pick<ExtractedWebsiteData,'productContext'|'productDiscovery'|'communityContext'>>;
type Matched=Extract<IndustryDecision,{status:'matched'}>;
const families:[string,RegExp,RegExp[]][]=[
 ['꽃·원예용품 판매',/꽃을 위한|플로랄폼|화훼자재|꽃자재|원예용품/, [/플로랄폼|절화수명연장제/,/플라워푸드|그로우폼|리뉴얼폼|프리저브드플라워/]],
 ['식품·음료 판매',/정육|고기\s*배송|소고기|닭가슴살|삼계탕|치킨너겟/, [/소고기|소갈비살|닭가슴살/,/돼지고기|양고기|닭고기|삼계탕|치킨|닭다리/]],
 ['패션·의류 판매',/여성의류|의류\s*쇼핑몰|レディースファッション|여성복/, [/원피스|ワンピース|스커트/,/슬랙스|アウター|スカート|청바지|블라우스/]],
 ['화장품·뷰티용품 판매',/화장품|스킨케어|뷰티\s*제품|cosmetics|korean beauty|skin\s*types?|skincare/i,
  [/세럼|토너|글로스|립\s*오일|\b(?:toners?|serums?|cleanser|ampoule|boosting mist)\b/i,
   /블러쉬|아이\s*펜슬|립앤치크|아이래쉬|로션|선크림|립스틱|\b(?:cream|sunscreen|sun essence|retinal|moisturizer|cushion|lip treatment|lip fill|peptide)\b/i,
   /립틴트|립\s*오일|판테놀|속눈썹|레티날|피디알엔|hyaluronic acid|niacinamide|pdrn|retinol/i]],
];
const key=(s:string)=>s.replace(/[\s·|_-]/gu,'').toLowerCase();
const exclude=/고객후기|상품리뷰|고객사|포트폴리오|판매종료|판매하지|제공하지|게시판|입점문의|제작사례|광고대행|상품문의|개인정보|@|https?:|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/i;

/** Refine only a confirmed storefront. A single inventory line or a popular
 * menu on a marketplace cannot make it a specialist shop. */
export function retailEvidence(d:Input,decision:Matched):Matched{
 if(d.communityContext||decision.category!=='ecommerce'||!['이커머스','온라인 상품 판매'].includes(decision.label))return decision;
 const url=decision.sourceUrl,rows:IndustryEvidence[]=[];
 function add(field:IndustryEvidence['field'],value:string,source=url){
   const text=value.trim().replace(/\s+/g,' ');
   if(text.length<2||text.length>180||exclude.test(text)||rows.some(v=>key(v.text)===key(text)))return;
   rows.push({field,text,url:source});
 }
 add('title',d.title);add('description',d.description||'');
 const headline=rows.slice();
 for(const p of [...d.productDiscovery?.sources||[],...d.productContext?.sources||[]].slice(0,30)){
   if(sameSite(p.url,url)&&p.url.length<=4000)add('product',p.name,p.url);
 }
 let reviews=false;
 for(const line of d.bodyText.slice(0,11000).split(/\n+/).slice(0,350)){
   if(/^(?:상품리뷰|고객후기|다른 고객이|입점문의)/.test(line.trim()))reviews=true;
   if(/^(?:전체상품|카테고리|제품소개|모든 상품|shop all)$/i.test(line.trim()))reviews=false;
   if(reviews)continue;
   if(line.length<=90)add('body',line);
 }
 const offers=rows.slice(headline.length);
 const distinct=(x:IndustryEvidence,y:IndustryEvidence)=>!key(x.text).includes(key(y.text))&&!key(y.text).includes(key(x.text));
 const findings:Matched[]=[];
 for(const [label,identity,terms] of families){
   const anchor=headline.find(v=>identity.test(v.text));
   const hits:IndustryEvidence[]=[];
   for(const term of terms){
     const matches=offers.filter(v=>term.test(v.text));
     // Prefer a specific item over a bundle naming multiple product types.
     const specificity=(v:IndustryEvidence)=>terms.filter(t=>t.test(v.text)).length;
     const hit=matches.sort((a,b)=>specificity(a)-specificity(b)).find(v=>
       hits.every(other=>terms.some(t=>t.test(other.text)!==t.test(v.text))&&distinct(other,v))&&
       (v.field!=='product'||hits.every(other=>other.field!=='product'||other.url!==v.url)));
     if(hit)hits.push(hit);
   }
   if(hits.length<2)continue;
   if(!anchor&&hits.filter(v=>v.field==='product').length<2)continue;
   if(!anchor&&!hits.every(v=>v.field==='product')&&hits.length<3)continue;
   const evidence=[...(anchor?[anchor]:[]),...hits];
   findings.push({...decision,label,evidence});
 }
 const broad=/종합\s*쇼핑|오픈\s*마켓|온라인\s*백화점|종합몰/.test(d.title+' '+d.description)||
   /전체\s*카테고리|TV쇼핑|가전\/디지털/.test(d.bodyText)&&/가구|대형가전/.test(d.bodyText)&&/식품|정육/.test(d.bodyText)&&/원피스|여성의류/.test(d.bodyText);
 if(findings.length===1&&!broad)return findings[0];
 if(decision.evidence.length===1){
   const support=headline.find(v=>/쇼핑몰|온라인몰|공식몰|온라인\s*스토어|online store|online shop/i.test(v.text)&&distinct(v,decision.evidence[0]));
   const sample=offers.find(v=>v.field==='product'&&v.text.length>=6&&distinct(v,decision.evidence[0])&&v.url!==decision.evidence[0].url&&
     !/banner|배너|이벤트|더보기|바로가기|상품명$|상품이미지|view more|shop now/i.test(v.text));
   const extra=support||sample;
   if(extra)return {...decision,evidence:[...decision.evidence,extra]};
 }
 return decision;
}
