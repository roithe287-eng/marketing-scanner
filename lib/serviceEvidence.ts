import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
import {classificationText,isExcludedOffering,isOtherBranch,isSecondarySection,ownBusinessRole} from './websiteIdentity';
import {keywordList} from './industryLanguage';
import {industryDocuments} from './industrySourceScope';
import {sameSite} from './siteIdentity';
import {isEditorialPage} from './pageRole';
import {standardServices as services} from './serviceProfiles';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'h1'|'h2'|'bodyText'|'description'> &
  Partial<Pick<ExtractedWebsiteData,'finalUrl'|'businessDocuments'|'siteEditing'|'productContext'|'productDiscovery'|'collectionNotice'|'communityContext'|'diagnosticSeed'|'schemaTypes'|'jsonLdSchemas'|'ogDescription'>>;
type Row=IndustryEvidence & {clean:string};
const secondary=/고객사|시공\s*사례|납품처|포트폴리오|이용\s*후기|솔직\s*후기|고객\s*후기|협력사|추천\s*업체|파트너사|리뷰|채용공고|입점사|외주\s*모집|보도자료|이용약관|개인정보|프로젝트\s*사례|공모전|도입\s*사례|client\s*work|testimonial/i;
const excluded=/하지\s*않|아닙니다|접수\s*종료|제공\s*불가|영업\s*종료|폐업|취급하지|운영\s*중단|준비\s*중|서비스\s*종료/;
const publicPath=/\/(?:blog|news|review|portfolio|cases?|jobs?|recruit|partners?|press|articles?|board|clients?|magazine|notice)(?:\/|[.?_-]|$)/i;
const provider=/전문|제공|운영|맡습니다|직접|서비스|제작사|사무소|센터|시공|설치|번역회사/;
const compact=(s:string)=>s.replace(/[\s·ㆍ,|｜./_-]/gu,'');
const strip=({field,text,url}:Row):IndustryEvidence=>({field,text,url});

/** Resolve a provider only when a separate detail corroborates its identity.
 * Keep original snippets. Never combine specialties from two different linked pages. */
export function serviceDecision(d:Input):IndustryDecision|undefined{
  const url=d.finalUrl||d.url,heading=[d.title,...d.h1].join(' ');
  if(d.collectionNotice||d.communityContext||!sameSite(url,d.url)||publicPath.test(url)||isEditorialPage(d)||
     d.productContext?.commerce||d.productDiscovery?.commerce||
     /쇼핑몰|장바구니|공식몰|광고\s*대행|홈페이지\s*제작|학원|수강\s*신청|자격증|강좌|솔루션\s*개발|교육과정|교육\s*전문|법무법인|법률사무소|동물병원|클리닉|의원|대학교|중개\s*플랫폼/.test(heading)||
     secondary.test(heading)||excluded.test(heading)||isExcludedOffering(heading))return;
  const role=ownBusinessRole({title:d.title,h1:d.h1});
  if(role&&['agency','retail','software','education'].includes(role))return;
  const rows:Row[]=[],seen=new Set<string>();
  function add(field:IndustryEvidence['field'],value:string,source=url){
    const text=value.trim();
    if(!text||text.length>240||secondary.test(text)||excluded.test(text)||isExcludedOffering(text)||
       keywordList(text)||isSecondarySection('',text,source)||/https?:\/\/|[\w.+-]+@|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/.test(text))return;
    const clean=classificationText(text),key=compact(clean);
    if(!key||seen.has(key))return;
    seen.add(key);rows.push({field,text,url:source,clean});
  }
  add('title',d.title);
  if(keywordList(d.title)&&/[|｜]/.test(d.title)){
    const prefix=d.title.split(/[|｜]/)[0].trim();
    if(/사진관/.test(prefix)&&/영상\s*스튜디오/.test(prefix))add('title',prefix.split('·')[0]);
    else add('title',prefix);
  }
  for(const text of d.h1.slice(0,6))add('heading',text);
  add('description',d.description||d.ogDescription||'');
  const blocked=(d.siteEditing?.contentSections||[]).filter(s=>secondary.test(s.heading)||isSecondarySection(s.heading,s.text,s.url));
  // Some templates omit the entire hero and short service cards from the edited
  // sections. Use the captured body, ending at reviews or third-party examples.
  const body=(d.bodyText||'').slice(0,12000);
  const intro=body.split(/(?:^|\n)\s*(?:고객사|이용\s*후기|고객\s*후기|고객\s*사례|납품처|협력사|제휴사|입점사|파트너사|포트폴리오|보도자료|추천\s*업체|관련\s*글|시공\s*사례|리뷰)\s*(?:\n|[:：])/i)[0];
  for(const line of intro.split(/\n+/).slice(0,300)){
    if(blocked.some(s=>s.text.includes(line.trim()))||line.includes('#'))continue;
    for(const clause of line.split(/(?<=[.!?。])\s+/).slice(0,5))add('body',clause);
  }
  const branch=d.diagnosticSeed?.page.localPlaceEvidence?.branch;
  for(const doc of industryDocuments(url,d.businessDocuments).slice(0,9)){
    if(doc.source!=='merchant_html'||doc.url===url||publicPath.test(doc.url)||secondary.test(doc.title)||
       isOtherBranch(doc.title,branch)||isSecondarySection(doc.title,'',doc.url))continue;
    for(const s of doc.sections.slice(0,12)){
      if(!isSecondarySection(s.heading,s.text,doc.url)&&!secondary.test(s.heading))add('document',s.text,doc.url);
    }
  }
  const matches:IndustryDecision[]=[];
  for(const s of services){
    // A retained brand heading can be short. Do not use a lone customer
    // reference, product keyword or a neighbouring business as its identity.
    if(!rows.some(r=>s.identity.test(r.clean))&&s.id!=='pet_care'&&s.id!=='counselling')continue;
    let pair:Row[]|undefined;
    if(s.id==='photo_studio'&&!/영상/.test(heading))continue;
    const identities=rows.filter(r=>s.identity.test(r.clean)&&(r.field==='title'||r.field==='heading'||provider.test(r.clean)));
    for(const first of identities){
      const detail=rows.find(r=>r!==first&&s.detail.test(r.clean)&&
        !(first.url!==url&&r.url!==first.url)&&!(first.field==='description'&&r.field==='document')&&
        !compact(first.clean).includes(compact(r.clean))&&
        (r.field!=='description'||first.field==='title'||first.field==='heading')&&
        (first.field!=='document'||s.identity.test(first.clean)&&provider.test(first.clean)));
      if(detail){pair=[first,detail];break;}
    }
    // A name in a tag cloud alone is not a business. Require the exact firm
    // identity in the submitted heading and a matching architect credit.
    if(!pair&&s.id==='architecture'&&identities[0]?.field==='title'&&/건축\s*연구소$/.test(d.title)){
      const credit='건축사사무소'+d.title.replace(/\s/g,'');
      const project=intro.match(/(?:주택|건축|사옥)설계/u)?.[0];
      if(intro.includes(credit)&&project){
        const row=(text:string):Row=>({field:'body',url,text,clean:text});
        pair=[identities[0],row(credit),row(project)];
      }
    }
    if(!pair&&s.id==='pet_care'){
      const hotel=rows.find(r=>r.field==='body'&&/^(?:강아지|애견|반려견)\s*호텔$/.test(r.clean));
      const grooming=rows.find(r=>r.field==='body'&&/^(?:강아지|애견|반려견)\s*미용$/.test(r.clean));
      const daycare=rows.find(r=>r.field==='body'&&/^데이\s*케어$/.test(r.clean));
      if(hotel&&grooming&&daycare&&/케어\s*서비스|위탁\s*관리/.test(intro))pair=[hotel,grooming,daycare];
      const care=rows.find(r=>r.field==='body'&&/반려견.{0,20}(?:하루|돌봄|케어)/.test(r.clean));
      const menu=intro.match(/유치원\s+호텔\s+미용/u)?.[0];
      if(!pair&&care&&menu&&/운영\s*시간/.test(intro)&&/센터/.test(heading))
        pair=[care,{field:'body',url,text:menu,clean:menu}];
    }
    if(!pair&&s.id==='counselling'&&/심리\s*상담\s*센터/.test(d.description)){
      // A metadata keyword list can only narrow the search; the menu must
      // independently offer consultations, testing and a booking path.
      const menu=[/상담\s*예약/,/^(?:종합)?심리검사$/,/(?:성인|가족|아동|부부)상담/]
        .map(re=>rows.find(r=>r.field==='body'&&re.test(r.clean)));
      if(menu.every((r):r is Row=>!!r))pair=menu;
    }
    if(pair)matches.push({status:'matched',category:s.category,label:s.label,sourceUrl:url,evidence:pair.map(strip)});
  }
  if(matches.length>1)return {status:'review',reason:'conflicting',sourceUrl:url,evidence:matches.flatMap(m=>m.evidence).slice(0,4)};
  return matches[0];
}
