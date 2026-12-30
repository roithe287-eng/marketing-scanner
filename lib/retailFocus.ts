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
