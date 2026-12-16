import {industryDocuments} from './industrySourceScope';
import {visitorProfiles} from './visitorProfiles';
import {companyFields} from './companyFields';
import {sameSite} from './siteIdentity';
import {isEditorialPage} from './pageRole';
import {isExcludedOffering} from './websiteIdentity';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'h1'|'bodyText'>&
  Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'communityContext'|'productContext'|'schemaTypes'|'businessDocuments'|'links'>>;
type Row=IndustryEvidence;
const profiles=[...visitorProfiles,...companyFields];
const clean=(t:string)=>t.normalize('NFKC').toLowerCase().replace(/[^\p{N}\p{L}]/gu,'');
const outside=/고객사(?:례)?|납품실적|고객후기|광고대행|제작사례|구축사례|고객인터뷰|협력업체|컨설팅사례|채용대행|투자종목|관심종목|주식분석|기업분석보고서|지주회사전환철회|계열분리|채용사이트|기업정보검색|홈페이지제작|뉴스기사|그룹웨어|고객센터대행|ourclients|customersuccess|acasestudy|agencyfor|industriesweserve|researchgroup|studygroup|tourgroup|groupbooking|hotelgroup|focusgroup|groupfitness/;
const noise=/이메일|채용공고|언론보도|공지사항|수상소식|보도자료|고객사|시공사례|납품실적|개인정보|이용약관|개인결제|사업자등록번호|지원마감|계약해지|서비스종료|영업종료|사업종료|계열분리|무관합니다|뉴스룸|copyright|cookie|privacy|pressrelease|casestud/;
const blocked=/점검중|접근제한|판매중인도메인|도메인판매|접속차단(?:됨|안내|되었|입니다|되었습니다)|준비중입니다|로봇이아닙니다|오류가발생|요청하신페이지|서비스종료|accessdenied|domainforsale|justamoment|underconstruction|accountssuspended|captcha|maintenanceinprogress|pageunavailable/;
const governance=[
 /^(?:ir|ir정보|투자정보|투자자정보|기업공시|공시정보|공시자료|전자공고|ir자료|ir자료실|ir공고|공시공고|공고공시|기업공고|주주공고|투자안내|investorrelations|stockinformation|공시)$/,
 /^(?:기업)?(?:지배구조|지배구조보고서|이사회|주주총회|주주총회정보|배당정보|경영정보|주주현황|주주구성|주주정보|주가정보|주식정보|경영공시|governance|corporategovernance)$/,
 /^(?:재무정보|재무제표|재무현황|주요재무정보|재무자료|실적발표|사업보고서|감사보고서|경영실적|연차보고서|financials|annualreport|financialinformation)$/,
 /^(?:회사소개|기업소개|기업개요|회사개요|기업정보|그룹소개|그룹개요|그룹연혁|그룹현황|그룹비전|회사연혁|경영이념|ceo인사말|기업연혁|지주사소개|aboutus|corporateprofile|aboutgroup)$/,
 /^(?:esg|esg경영|esg활동|지속가능경영|지속가능경영보고서|윤리경영|지속가능성|sustainability)$/,
];
const subsidiaries=/^(?:(?:주요|국내|해외|우리|대표|사업|글로벌)?(?:그룹사|계열사|계열회사|자회사|사업회사|관계회사|관계사|가족사|출자회사|투자회사)(?:소개|현황|정보|안내|찾기|보기|바로가기|구성|네트워크)?|관계사소개|그룹계열사|그룹사네트워크|그룹네트워크|계열사관계사(?:현황)?|그룹사별사업|affiliates|ouraffiliates|ourcompanies|portfoliocompanies|subsidiaries|groupcompanies|majorsubsidiaries|familycompanies)$/;
const divisions=/^(?:주요사업|사업소개|사업안내|사업영역|사업분야|사업부문|사업현황|사업포트폴리오|투자포트폴리오|투자영역|투자분야|사업군|그룹사업|사업부소개|우리의사업|주요사업분야|운영사업|사업개요|계열사별사업|비즈니스영역|비즈니스|사업|ourbusiness|businesses|ourbusinesses|businessarea|businessareas|businessunits|business|investments|businessdivisions|whatwedo|사업부|investmentportfolio)$/;
const ownership=/지주회사|사업지주|지주사(?:로|입니다|소개|$)|투자전문회사|기업들에투자|지주사업|순수지주|계열회사를|계열사로구성|계열사를두|개계열사|개의계열사|계열사현황|그룹의모회사|그룹의지주|holdingcompany|subsidiariesandaffiliates/;
const sectors=[
 /^(?:식품|식품제조|제조유통|식음료|외식|농식품|식품유통|수산식품|바이오식품|제당|축산|사료|식자재유통|유통|리테일|food|foods|retail|foodservice)$/,
 /^(?:교육|출판|도서|미디어사업본부|엔터테인먼트|문화|방송|콘텐츠|광고|레저|호텔|관광|리조트|education|leisure|hotels)$/,
 /^(?:이차전지소재|배터리소재|화학|정밀화학|소재|화학소재|석유화학|첨단소재|첨단재료|타이어|플라스틱|chemicals|chemical|materials)$/,
 /^(?:제약|바이오|의약품|의료|헬스케어|건강기능식품|바이오헬스케어|뷰티|화장품|healthcare|bio|pharmaceuticals)$/,
 /^(?:건설|건축|건설소재|시멘트|부동산|인프라|개발|건설부동산|건자재|건설토목|플랜트|토목|construction|infrastructure|realestate)$/,
 /^(?:에너지|에너지솔루션|친환경에너지|친환경솔루션|에너지환경|환경에너지|환경자원|순환자원|태양광|신재생에너지|전력|자원순환|전기|energy|renewableenergy)$/,
 /^(?:금융|보험|저축은행|은행|증권|금융서비스|자산운용|벤처투자|글로벌투자|금융투자|finance|financialservices)$/,
 /^(?:반도체|전자|전자부품|통신|정보통신|정보기술|it서비스|아이티|디지털|디스플레이|electronics|semiconductor|ict)$/,
 /^(?:해운|선박|산업가스물류|물류|종합물류|해운물류|항공|운송|운수|상사|무역|자동차|모빌리티|운송장비|자동차부품|transportation|automotive|logistics|trading)$/,
 /^(?:수산|어업|광물|광물리사이클링|광업|원료채굴|mining|fisheries)$/,
 /^(?:기계|산업기계|청정환경|클린룸|조선|기계금속|철강|금속|제조|산업재|중공업|기계장비|철강금속|비철금속|steel|machinery|industrial)$/,
 /^(?:의류|패션|섬유|패션의류|섬유패션|스포츠|의류제조|apparel|textiles|fashion)$/,
];


const agencyRules=visitorProfiles.filter(v=>v.id.startsWith('visit_institution_kr_'));
const science=[
 /연구성과|연구결과|연구보고서|연구자료|발간물|학술논문|연구간행물|연구논문|기술이전|정책보고서|연구동향|정책연구|연구발간|연구실적|연구소식|기술성과|지식재산권/,
 /연구분야|연구과제|연구사업|연구개발|과제평가|사업관리|기술혁신|기술사업화|기술개발|연구활동|주요연구|사업공고|과제공고|연구주제|연구내용|연구현황|기술연구/,
 /연구센터|연구실|연구진|연구시설|연구장비|연구자|연구단|연구본부|연구부서|연구위원|연구조직|시험평가|시험분석|공동활용|장비이용|연구인력/,
 /세미나|포럼|학술대회|학술지|논문|연구교류|기술지원|기술상담|지식확산|성과확산|정책자료|지식정보/,
 /정보공개|경영공시|사업실명제|공공데이터개방|소관연구기관|국가연구개발/,
];
const resident=[
 /전자민원|민원(?:실|신청|안내|상담|처리|편람|발급|접수|서식)|무인민원|온라인민원/,
 /여권|가족관계|주민등록|인감증명|전입신고|출생신고/,
 /지방세|재산세|자동차세|세금납부|고향사랑기부/,
 /주정차|교통정보|대중교통|차량등록|건축허가|건축민원|생활폐기물|대형폐기물/,
 /주민센터|읍면동|읍면소개|행정복지센터|주민자치|기초생활|아동복지|복지서비스|복지포털|노인복지/,
 /군정소식|군정안내|구정소식|시정소식|행정정보공개|자치법규|예산결산/,
];
const libraries=[/대출|반납|예약도서|회원증/,/자료검색|통합검색|소장자료|도서검색|자료찾기/,/전자책|전자도서|신착도서|희망도서|독서문화|독서교실/,/열람실|이용시간|휴관일|자료실안내/];
const compactSector=(v:string)=>v.replace(/^(?:사업부문|사업영역|사업분야)/,'').replace(/(?:사업부문|사업분야|사업소개|사업부|사업|부문|부문소개|계열|산업군|division|divisionoverview)$/,'');
type Entry={row:Row,key:string};
function pick(entries:Entry[],patterns:RegExp[],trim=(s:string)=>s){
  const found:Entry[]=[];
  for(const pattern of patterns){
    const next=entries.find(v=>pattern.test(trim(v.key))&&found.every(a=>!v.key.includes(a.key)&&!a.key.includes(v.key)));
    if(next)found.push(next);
  }
  return found;
}
function classify(id:string,url:string,values:(Entry|undefined)[]):IndustryDecision|undefined{
  const profile=profiles.find(v=>v.id===id);
  if(!profile)return;
  const evidence:Row[]=[];
  const used=new Set<string>();
  for(const v of values){
    if(!v||used.has(v.key))continue;
    used.add(v.key);evidence.push(v.row);
    if(evidence.length===4)break;
  }
  if(evidence.length<3)return;
  return {status:'matched',category:profile.category,label:profile.label,sourceUrl:url,evidence};
}

/** Use the submitted overview itself. Never infer a portfolio from a hostname,
 * a product detail, a press item, an affiliate footer or a customer directory. */
export function organizationEvidence(data:Input):IndustryDecision|undefined{
  const url=data.finalUrl||data.url;
  if(data.collectionNotice||data.communityContext||url.length>4000||!sameSite(data.url,url)||isEditorialPage(data))return;
  const u=new URL(url);
  const path=u.pathname.replace(/;jsessionid=[a-z0-9._-]+$/i,'')
    .replace(/\/main\/view\/?$/i,'/main');
  if(!/^https?:$/.test(u.protocol)||u.username||u.password)return;
  if(!/^(?:\/[\w-]{1,32}){0,3}\/(?:[a-z0-9_-]{0,30}(?:main|index|home|portal|intro|default)[\w-]*(?:\.[\w-]{1,12})?)?$/i.test(path)&&
     !/^\/(?:ko|kr|kor|en|eng|ko-kr|group|holdings|company|about|main|home|web|www\/\d{1,6})$/i.test(path))return;
  if(/\/(?:news|blog|post|jobs?|press|career|clients?|portfolio|board|products?|article|search|view|detail|community|investor|reports?|partners?|projects?|recruit)(?:[./_-]|$)/i.test(path)||
     [...u.searchParams.keys()].some(k=>!/^(?:utm_\w+|lang|locale|gclid|fbclid|siteId|siteCd|menuNo|menuCd|mId)$/i.test(k)))return;
  const headings=[data.title,...data.h1.slice(0,4)],intro=headings.concat(data.description||'').join(' ');
  const scope=clean(intro);
  if(!scope||/접속차단/.test(scope)||outside.test(scope)||blocked.test(scope+clean(data.bodyText.slice(0,230)))||isExcludedOffering(intro)||
    /쇼핑몰/.test(scope)&&!/지주회사/.test(scope)||
    /온라인쇼핑몰|공식몰|카드신청|구매후기|전문병원|치과의원|예약대행|여행사|학원추천|개발대행|용역실적|브랜딩사례|리서치보고서|비교사이트|종목추천|투자자문|채용공고/.test(scope))return;
  const head:Entry[]=[],body:Entry[]=[],seen=new Set<string>();
  function add(field:Row['field'],value:string){
    const text=value.trim().replace(/\s+/g,' '),key=clean(text);
    if(key.length<2||text.length>220||seen.has(key)||noise.test(key)||outside.test(key)||isExcludedOffering(text)||
       /[<>{}@]|https?:|0\d{1,2}[- ]\d{3,4}[- ]\d{4}/i.test(text))return;
    seen.add(key);
    (field==='body'?body:head).push({row:{field,text,url},key});
  }
  add('title',data.title);data.h1.slice(0,4).forEach(s=>add('heading',s));add('description',data.description||'');
  if(!head.length)return;
  let unsafe=false;
  for(const line of data.bodyText.slice(0,14000).split(/\n+/).slice(0,550)){
    const k=clean(line);
    if(/^(?:주요)?(?:고객사|거래처|시공사례|납품실적|참여사|협력사|파트너사|관련기관|유관기관|관련사이트|패밀리사이트|familysite|ourclients|partners|clients|testimonials|casestudies|ourcustomers)$/.test(k))unsafe=true;
    if(/^(?:회사소개|기업소개|그룹소개|그룹사소개|주요사업|사업영역|사업분야|사업부문|주요업무|주요서비스|주요계열사|연구성과|민원안내|기업지원|시설안내|우리의사업|ourbusinesses)$/.test(k))unsafe=false;
    if(!unsafe)add('body',line);
  }
  if(body.length<2)return;
  const named=(re:RegExp)=>head.find(v=>v.row.field!=='description'&&re.test(v.key));
  const koreanHost=/\.kr$/i.test(u.hostname);
  const domestic=koreanHost||/[가-힣]/.test(intro+data.bodyText.slice(0,3500));
  if(!domestic)return;
  const official=/\.(?:or|re|go|ac)\.kr$/i.test(u.hostname);
  const publicRole=official||!!named(/시설관리공단|항만공사|도시개발공사|문화재단|산업진흥원/)||!!body.find(v=>/경영공시|정보공개|공공데이터|청렴신고|사업실명제/.test(v.key));
  const sale=data.productContext?.commerce||body.some(v=>/^(?:장바구니|결제하기|구매하기|바로구매|shoppingcart|addtocart)$/.test(v.key));
  if(sale)return;
  if(publicRole){
    // A start-up application gateway is more specific than the agency that runs it.
    if(/창업진흥원/.test(scope)&&/startup바로가기/.test(scope))return;
    const agency=agencyRules.filter(p=>named(p.identity));
    if(agency.length===1){
      const p=agency[0],details=pick(body,p.details);
      if(details.length>=2)return classify(p.id,url,[named(p.identity),...details]);
    }
    const institute=named(/연구원|연구소|연구회|기술기획평가원|산업기술기획평가원|기술평가원|과학기술원|안전기술원|기술연구본부|세라믹기술원/);
    if(institute&&!/컨설팅|상담센터|병원|부동산|의원|투자자문|대학원대학교|대학교|학원|연구원채용/.test(scope)){
      const details=pick(body,science);
      if(details.length>=2&&details.some(v=>science.slice(0,3).some(r=>r.test(v.key))))
        return classify('visit_institution_research',url,[institute,...details]);
    }
    const office=named(/[가-힣]{2,10}(?:특별자치시|광역시|시청|군청|구청|도청|시대표|군대표|구대표|시누리집|군누리집|구누리집|군$|시$|구$)/);
    if(office&&/\.go\.kr$/i.test(u.hostname)&&!/관광|문화관|관광지|교육청|도서관|의회|보건소/.test(scope)){
      const services=pick(body,resident);
      if(services.length>=3)return classify('visit_civic',url,[office,...services]);
    }
    const library=named(/도서관|학술정보원/);
    if(library&&pick(body,libraries).length>=2)return classify('visit_library',url,[library,...pick(body,libraries)]);
  }
  if(/\.(?:go|re|ac)\.kr$/i.test(u.hostname)||/공식딜러|딜러|공식대리점|총판|가맹점모집/.test(scope)||/(?:그룹|홀딩스)(?:의)?(?:계열사|자회사|소속)|계열사인|subsidiaryof|amemberof|partofthe|affiliateof|지주회사아님|지주회사가아|지주회사를대상|지주회사전환예정/.test(scope))return;
  const holding=named(/홀딩스|홀딩즈|금융지주|지주회사|금융그룹|holdings|financialgroup/);
  const group=named(/그룹|group(?:home|official|introduction)?$|그룹홈페이지|그룹소개/);
  const identity=head.find(v=>/공식그룹|그룹공식|그룹의공식|그룹홈페이지|기업집단|그룹에대한|지주사(?:입니다|로|소개|$)|투자전문회사|기업들에투자|계열사정보|계열사.{0,18}경영현황|그룹입니다|그룹은|그룹사소개|지주회사|지주사업|금융지주|사업지주|홀딩스|개의계열사|계열회사를/.test(v.key));
  const family=body.find(v=>subsidiaries.test(v.key)&&!v.key.endsWith('바로가기'));
  const stake=body.find(v=>(ownership.test(v.key)||/^자회사.{1,18}(?:운영|사업|개발|생산|지분|보유)$/.test(v.key))&&v.key.length<90&&!/예정|추진|전환검토/.test(v.key));
  const index=body.find(v=>divisions.test(v.key));
  const finance=pick(body,governance),market=pick(body,sectors,compactSector);
  const reporting=finance.filter(v=>governance.slice(0,3).some(r=>r.test(v.key)));
  const title=holding||group||identity||head[0];
  const groupResult=(...rows:(Entry|undefined)[])=>classify('corp_group',url,[title,...rows]);
  const anchor=holding||group||identity;
  const namedFirm=body.find(v=>/^(?:주식회사)?[가-힣a-z0-9]{1,18}(?:그룹|홀딩스|지주회사|금융그룹|금융지주|그룹소개|그룹사소개|그룹현황|holdings)$/.test(v.key));
  // A holding mandate must be self-described on the same site. An investor
  // news item, a list of partners or a bare Holdings name is insufficient.
  if(holding){
    for(const doc of industryDocuments(url,data.businessDocuments)){
      if(doc.source!=='merchant_html'||doc.url===url||!sameSite(url,doc.url))continue;
      const about=new URL(doc.url);
      if(!/\/(?:about(?:-us)?|company|introduction|overview|corporate|profile|intro)(?:[./_-]|$)/i.test(about.pathname)||
        /news|press|jobs|board|report|notice|investor|portfolio|client|story/i.test(about.pathname)||about.search)continue;
      const mission=body.find(v=>v.key.length>16&&/브랜드|사업|산업|경영|투자|기업|그룹/.test(v.key));
      if(!mission)continue;
      for(const section of doc.sections){
        const sentence=section.text.split(/(?<=[.!?。])\s+/u).find(t=>{
          const k=clean(t);
          return t.length<=220 && !noise.test(k)&&!outside.test(k)&&!isExcludedOffering(t)&&
            !/준비|예정|추진|검토|아니|아닙|해제|종료|분석|연혁|[@<>]|https?:/.test(k+t)&&
            /(?:당사|우리회사는|당기업|본회사).{0,55}지주회사로서.{0,75}(?:경영|투자|성장|사업|총괄|관리)/.test(k);
        });
        if(sentence)return groupResult(mission,{key:clean(sentence),row:{field:'document',url:doc.url,text:sentence}});
      }
    }
  }
  if(identity&&/그룹공식|공식그룹|그룹의공식/.test(identity.key)){
    const brands=new Set<string>();
    for(const href of (data.links||[]).slice(0,160)){
      try{
        const link=new URL(href,url);
        if(link.origin===u.origin&&/^\/(?:[a-z-]{2,6}\/){0,3}brands?\/[a-z0-9_-]+(?:\.html?)?\/?$/i.test(link.pathname))
          brands.add(link.pathname.toLowerCase().replace(/(?:\.html?)?\/?$/i,''));
      }catch{/* Ignore invalid navigation links. */}
    }
    const mandate=body.find(v=>/^(?:그룹소개|지속가능경영|그룹경영|그룹연혁|지속가능경영보고서)$/.test(v.key));
    const operating=body.find(v=>/솔루션을제공|브랜드를운영|사업을영위|브랜드를전개|사업을전개/.test(v.key));
    if(brands.size>=3&&mandate&&operating)return groupResult(identity,mandate,operating);
  }
  const strategy=body.find(v=>/^(?:투자철학|투자전략|투자포트폴리오|포트폴리오사|투자사|기업가치제고|중장기전략|그룹경영|계열사별|사업구조|사업부문소개|미션비전|그룹비전|운영원칙|사업전략|경영전략|주요투자회사|포트폴리오기업|ourportfolio|ourinvestments)$/.test(v.key));
  const portfolio=body.find(v=>/브랜드포트폴리오|다양한분야에서투자와사업|사업포트폴리오를구성|계열사를통해|다양한사업을영위/.test(v.key));
  const brands=body.find(v=>/^(?:brands|ourbrands|보유브랜드|브랜드소개)$|다양한브랜드가|브랜드를운영/.test(v.key));
  if(holding&&portfolio&&brands)return groupResult(portfolio,brands);
  if(portfolio&&index&&reporting.length>=2&&/다양한분야에서투자와사업|다양한사업을영위/.test(portfolio.key))
    return groupResult(portfolio,index,...reporting);
  // Cross-check descriptive claims against the actual business directory or filings.
  if(holding&&identity&&identity!==holding&&stake&&market.length>=2)
    return groupResult(identity,stake,...market);
  if(identity&&family&&reporting.length)return groupResult(family,...reporting);
  if(identity&&index&&reporting.length)return groupResult(index,...reporting);
  const units=body.filter(v=>/^[가-힣a-z0-9]{2,16}(?:사업부문|사업본부|사업부|부문|사업군|사업영역|division)$/.test(v.key)&&
    !/^(?:주요|우리|당사|전략|회사|전체|그룹|신규|기존|사업|해외|국내|신사업|기타|사업소개|연구|지원|재무|경영|판매|영업|마케팅|생산|인사|기술|구매)/.test(v.key));
  const separate=units.find(v=>compactSector(v.key)!==compactSector(units[0].key));
  if(separate&&(reporting.length||index||namedFirm||family))return groupResult(units[0],separate,index||family||namedFirm||reporting[0]);
  if(holding&&reporting.length&&finance.length>=2)return groupResult(family||stake||index,...finance);
  if(anchor&&(family||stake)&&(index||finance.length||market.length))return groupResult(family,stake,index,...market,...finance);
  if(anchor&&index&&market.length>=2)return groupResult(index,...market);
  if(holding&&index&&finance.length)return groupResult(index,...finance);
  if(group&&index&&reporting.length)return groupResult(index,...reporting);
  if((family||stake)&&reporting.length&&(namedFirm||index||stake&&family))return groupResult(family,stake,namedFirm,index,...reporting);
  if((group||namedFirm||family)&&market.length>=2&&(index||family||stake))
    return groupResult(family||stake||namedFirm,index,...market);
  if(anchor&&finance.length>=2&&(index||strategy||namedFirm||holding&&reporting.length))return groupResult(index||strategy||namedFirm,...finance);
  if((identity||stake)&&(reporting.length||index||strategy)&&finance.length>=1)
    return groupResult(stake,index,strategy,...finance);
  if(namedFirm&&family&&finance.length)return groupResult(namedFirm,family,...finance);
  if(index&&market.length>=2&&reporting.length)return groupResult(index,...market);
}
