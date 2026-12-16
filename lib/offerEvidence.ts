import {companyFields} from './companyFields';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {industryDocuments} from './industrySourceScope';
import {isEditorialPage} from './pageRole';
import {sameSite} from './siteIdentity';
import {isSecondarySection} from './websiteIdentity';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'h1'|'bodyText'>&
 Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'communityContext'|'schemaTypes'|'businessDocuments'>>;
type Rule=readonly [string,RegExp,RegExp,RegExp];
const catalog:Rule[]=[
 ['bike',/자전거|bicycle/i,/전기자전거|산악자전거|하이브리드|어린이자전거|로드바이크|MTB/,/자전거|대리점|매장찾기|부품|액세서리|자전거등록/],
 ['instruments',/악기|피아노|musicalinstruments/i,/그랜드피아노|디지털피아노|피아노|pianos?/i,/기타|현악기|관악기|악기|guitars?|ukulele|violins?/i],
 ['print',/라벨프린터|바코드프린터|posprinter|labelprinter|mobileprinter/i,/pos프린터|라벨프린터|labelprinters?|posprinters?/i,/barcode|mobileprinters?|바코드|모바일프린터|printing/i],
 ['power',/전선|케이블제조|전력기기|전력솔루션|전력설비|전선제조|electriccables?/i,/절연전선|전력케이블|송전선|초고압|변압기|배전반|powercable/i,/배전선|통신케이블|통신용|전력|배전기기|차단기|송전|전선관|배선기구/],
 ['specialFood',/건강기능식품|건기식|기능성식품|건강식품전문/,/개별인정|기능성원료|건강기능식품|프로바이오틱스/,/OEM|ODM|제품생산|제품개발|생산시설|연구개발|품질관리/i],
 ['videoTech',/차량용블랙박스|영상보안|보안카메라|영상감시|영상장비|cctv/i,/블랙박스|네트워크카메라|IP카메라|IPCAMERA|CCTV/i,/스마트카|카메라|영상저장|녹화기|내비게이션|비디오서버|영상품질/],
 ['metal',/신동사업|동합금소재|동합금제품|신동제품/,/동합금|신동사업|신동제품/,/소재|비철금속|압연|특수금속|금속소재/],
 ['freight',/특송|택배|물류|운송서비스|logistics|shippingservice/i,/배송조회|택배조회|화물추적|운송장|배송예약|tracking/i,/운임|택배예약|예약접수|국제배송|국제특송|해외배송|서비스지역|배송비|shippingrates|shipment/i],
 ['elevator',/엘리베이터|승강기|elevator/i,/에스컬레이터|무빙워크|escalator|movingwalk/i,/승강기|엘리베이터|유지관리|유지보수|elevator|modernization/i],
 ['steel',/제철|철강|스틸|제강|steelworks|steelcompany/i,/강판|냉연|열연|후판|철근|강관|봉강|제강|철강제품|steelpipe|steelplate/i,/열연|후판|철강|공장|압연|생산공정|냉연|특수강|형강|stainless/i],

 ['autoParts',/자동차부품|자동차내장|자동차용|자동차산업|자동차곳곳|automotive|autoparts/i,/스티어링휠|도어트림|조향장치|샤시|휠사업|알루미늄휠|모터부품|차체|시트부품|차량용|자동차부품|chassis|steeringwheel|automotiveparts/i,/자동차|부품|제조|공장|모듈|양산|생산|vehicle|manufactur|production/i],
 ['tyre',/타이어|tyre|\btire/i,/타이어찾기|승용차용|승용타이어|타이어검색|passengercar|suvtires?|tirefinder/i,/겨울용|사계절|전기차|타이어가이드|타이어교체|winter|allseason|motorsport|tiresafety/i],
 ['electronic',/인쇄회로|전자부품|전자소자|전장부품|전자기기|전자소재|electroniccomponents|printedcircuit/i,/커넥터|인쇄회로|회로기판|PCB|센서|카메라모듈|connector|photodiode|전자부품/i,/연구소|제조|생산|제품소개|기술개발|제품정보|production|manufactur/i],
 ['chipgear',/반도체장비|반도체검사|전공정|반도체공정|semiconductorequipment/i,/웨이퍼|반도체검사|테스트장비|검사장비|진공펌프|wafer|handler|probe card|burnin/i,/생산|공정|장비|제조|process|equipment|inspection/i],
 ['materials',/기능성소재|공정소재|화학소재|화학제품|반도체소재|정밀화학|chemicalmaterials/i,/접착제|화학제품|산업용소재|반도체소재|폴리머|유기화학|첨가제|실리콘|polymer/i,/기술연구소|생산시설|생산공장|제조|연구분야|소재개발/],
 ['pharma',/제약|의약품|치료제|수액제|pharmaceutical/i,/전문의약품|일반의약품|신약개발|수액제|영양수액|원료의약품|의약품검색|파이프라인|임상시험|pipeline/i,/의약품|신약|공장|생산단지|생산시설|제품검색|약물감시|의약정보|약품|연구소|clinical/i],
 ['devices',/의료기기|의료장비|체성분분석|체외진단|진단장비|의료기술|medicaldevice|diagnostics/i,/체성분분석기|체성분검사|혈압계|안과용|의료기기|혈액분석|체외진단|검사장비|diagnosticequipment/i,/연구개발|제품검색|제품소개|연구소|기술지원|제품정보|manufactur|clinical/i],
 ['foodCo',/유제품|유가공|우유|육가공|닭고기|식품전문|식품기업|수산식품|건강기능식품|식품소재|foodcompany/i,/유제품|발효유|가공유|우유|닭고기|육가공|식품소재|건강기능식품|수산가공|신선육|식품제조/ ,/식품안전|영양성분|제품소개|제조공정|생산시설|품질관리|생산공장|식품연구소|브랜드소개/],
 ['agri',/배합사료|동물사료|비료|농자재|사료전문|축산사료/,/배합사료|양돈|양계|낙농|한우사료|복합비료|친환경비료|유기질비료/,/사료|비료|양돈|양계|생산공장|제품소개|영농정보/],
 ['automation',/로봇|자동화설비|산업자동화|robotics|factoryautomation/i,/산업용로봇|협동로봇|물류로봇|서비스로봇|다관절|스마트팩토리|robotarm|robotics/i,/로봇|제어기|자동화|제품소개|제품정보|생산설비|automation/i],
 ['charge',/전기차충전|전기자동차충전|충전서비스|evcharg/i,/급속충전|완속충전|충전기설치|충전소찾기|fastcharger/i,/충전요금|충전카드|충전기|충전소|chargingstation/i],
 ['paper',/제지|종이전문|papercompany/i,/백상지|인쇄용지|산업용지|복사용지|특수지|신문용지/,/제지|종이|용지|생산공정|제품소개/],
 ['network',/통신사|이동통신|통신서비스|텔레콤|telecom|유플러스/i,/이동통신|인터넷가입|통신요금|통신서비스|휴대폰|휴대전화|요금제|로밍/,/5G|모바일|인터넷|통신망|네트워크|요금제|IPTV/i],
 ['software',/클라우드|그룹웨어|업무협업|워크스페이스|협업툴|협업도구|기업용솔루션|업무플랫폼|cloudplatform|workspace/i,/그룹웨어|멀티클라우드|협업|프로젝트관리|클라우드|워크스페이스|데이터베이스|화상회의|documentmanagement/i,/기능소개|요금제|이용요금|제품소개|무료시작|도입문의|도입상담|무료체험|pricing|freetrial|enterprise/i],
 ['industryIT',/인공지능|빅데이터|ai솔루션|데이터분석|데이터플랫폼|artificialintelligence/i,/자연어처리|데이터분석|AI모델|머신러닝|생성형AI|딥러닝|AI플랫폼|데이터수집/i,/플랫폼|솔루션|알고리즘|데이터|기술소개|분석서비스|solution/i],
 ['games',/게임개발|게임회사|게임서비스|게임기업|MMORPG|gamestudio|gamecompany/i,/모바일게임|게임소개|게임목록|신작게임|PC게임|온라인게임|gameplay|ourgames|MMORPG|games/i,/게임|스튜디오|플랫폼|리니지|공식카페|모바일|game|studio|playnow/i],
 ['book',/출판사|출판그룹|전자책|도서출판|독서플랫폼|출판미디어|전자도서관|도서정보|책을만드|종합출판|오디오북|웹소설/,/도서목록|도서검색|도서소개|도서DB|신간|새로나온책|오디오북|전자책|웹소설|도서소개/,/베스트셀러|문학|작가|저자|작가DB|원고투고|도서|독서|책소개|연재|신간/],
 ['ad',/광고대행|마케팅대행|광고회사|종합광고|마케팅에이전시|퍼포먼스마케팅|advertisingagency/i,/광고대행|디지털마케팅|광고운영|미디어플래닝|광고캠페인|퍼포먼스마케팅|광고제작|브랜딩/,/광고문의|상담신청|광고주|매체소개|광고상품|광고비|캠페인|마케팅전략/],
 ['educationCo',/학습지|교육기업|교육전문기업|학습교재|교육콘텐츠|학습서비스/,/방문학습|학습지|학습교재|학습상담|교과학습|학습프로그램/,/학습|교재|수학|국어|학부모|교육과정|커리큘럼/],
 ['eventCo',/전시주최|전시기획|박람회주최|전시사업|전시회전문/,/주최전시|전시일정|전시회|박람회/,/전시주관|전시장|참가신청|전시산업|참가기업/],
 ['furnish',/오피스가구|사무가구|인테리어가구|가구전문|가구브랜드|생활가구|furniture/i,/사무가구|책상|의자|침대|수납장|소파|매트리스|업무공간/,/옷장|테이블|시리즈|매장찾기|쇼룸|카탈로그|제품소개|오피스가구|가구구성/],
 ['textile',/패션브랜드|의류브랜드|의류제조|의류전문|스포츠의류|어패럴|패션기업|apparel|fashionbrand/i,/패션|의류|봉제|어패럴|남성복|여성복|아웃도어|apparel|fashion/i,/브랜드|생산|유통|매장|시즌|brand|manufacturing|collection/i],
 ['filter',/정수기|정수필터|여과장치|필터전문|필터제조/,/정수필터|수처리|카본블록|필터|정수기/,/필터|연구소|제품소개|생산설비|기술소개|제조공정/],
 ['group',/지주회사|지주사|그룹소개|그룹홈페이지|기업집단|그룹공식|그룹의|그룹입니다|holdings|businessgroup/i,/계열사소개|그룹사소개|자회사소개|사업부문|주요계열사|계열사안내|subsidiaries|affiliates/i,/사업영역|사업분야|사업소개|계열사|지배구조|그룹연혁|businessareas|ourbusiness/i],
];
const compact=(s:string)=>s.replace(/[\s·,|｜-]/gu,'');
const secondary=/고객사|채용|모집공고|관련기사|납품처|협력사|입점사|타사제품|주변명소|고객후기|이용후기|시공사례|도입사례|제작사례|벤치마킹|파트너사|보도자료|포트폴리오|합류하였|합류했|회사에서 근무|직원 인터뷰|입사하게|직무 인터뷰|폐업|운영종료|취급하지|생산하지|판매하지|공급하지|서비스종료|개인정보|저작권|기사제보|취소정책|case studies|clients|partners|copyright|careers/i;
const excludedPath=/\/(?:news|blog|recruit|press|jobs?|article|notice|board|reviews?|clients?|partners?|portfolio|support|case)(?:[./?_-]|$)/i;
export function offeringFromSources(d:Input):IndustryDecision|undefined {
 const url=d.finalUrl||d.url;
 if(!sameSite(url,d.url)||d.collectionNotice||d.communityContext||isEditorialPage(d)||excludedPath.test(new URL(url).pathname))return;
 const header=[d.title,d.description,...d.h1.slice(0,3)].join(' ');
 if(secondary.test(header)||/대행사례|비교추천|입점문의|장바구니|진료예약|전문병원|의원|수강신청|IT프로젝트플랫폼|프리랜서매칭|공식몰|쇼핑몰/i.test(compact(header)))return;
 const rows:IndustryEvidence[]=[];
 const push=(field:IndustryEvidence['field'],value:string,source=url)=>{
   const text=value.replace(/\s+/g,' ').trim();
   if(text.length<2||text.length>240||secondary.test(text)||/@|https?:|\d{2,3}[- ]\d{3,4}[- ]\d{4}|\d{4}[.-]\d\d[.-]\d\d/.test(text))return;
   rows.push({field,url:source,text});
 };
 push('title',d.title);push('description',d.description||'');d.h1.slice(0,4).forEach(t=>push('heading',t));
 const headline=rows.slice();
 const body=d.bodyText.slice(0,12000).split(/\n+/).slice(0,450);
 let skip=false;
 for(const raw of body){
   if(raw.length<52&&/^(?:고객사|제작사례|시공사례|납품처|도입사례|제휴사|파트너사|협력사|portfolio|ourclients|채용공고|관련기사|보도자료)(?:소개|목록|바로가기)?$/i.test(compact(raw)))skip=true;
   if(/^(?:사업(?:소개|영역|분야)|제품(?:정보|소개)|주요제품|서비스소개|products?|business|ourbusiness)$/i.test(compact(raw)))skip=false;
   if(!skip)push('body',raw);
 }
 const own=rows.slice(headline.length);
 const corporate=own.some(v=>/회사소개|사업분야|사업소개|기업소개|제품소개|제품정보|연구소|제품검색|제품군|생산시설|사업부문|회사연혁|사업영역|기업정보|주요사업|주요제품|기술소개|브랜드소개|회사개요|투자정보|company|ourbusiness|products?|manufactur|aboutus/i.test(compact(v.text)));
 const docs:IndustryEvidence[]=[];
 for(const doc of industryDocuments(url,d.businessDocuments).slice(0,6)){
   if(doc.source!=='merchant_html'||doc.url===url||excludedPath.test(new URL(doc.url).pathname)||secondary.test(doc.title))continue;
   const start=rows.length;
   for(const s of doc.sections.slice(0,8)){
     if(secondary.test(s.heading)||isSecondarySection(s.heading,s.text,doc.url))continue;
     for(const x of s.text.split(/\n+|(?<=[.!?。])\s+/).slice(0,8))push('document',x,doc.url);
   }
   docs.push(...rows.slice(start));
 }
 const unique=(a:IndustryEvidence,b:IndustryEvidence)=>{
   const x=compact(a.text).toLowerCase(),y=compact(b.text).toLowerCase();
   return !x.includes(y)&&!y.includes(x);
 };
 const choices:IndustryDecision[]=[];
 for(const [key,identity,one,two] of catalog){
   const spec=companyFields.find(v=>v.key===key);
   if(!spec)continue;
   const test=(row:IndustryEvidence,pattern:RegExp)=>pattern.test(compact(row.text))||pattern.test(row.text);
   const anchor=headline.find(v=>test(v,identity))||corporate&&[...docs,...own].find(v=>test(v,identity)&&/전문기업|회사|주식회사|사업부|당사는|제품군|제조|설계|생산|공급|개발|제공|우리의|we (develop|provide|manufacture)/i.test(v.text));
   if(!anchor)continue;
   if(key==='devices'&&/금속\s*표면처리\s*전문/.test(anchor.text))continue;
   const products=rows.filter(v=>v!==anchor&&v.field!=='title'&&v.field!=='description'&&v.field!=='heading');
   const left=products.find(v=>test(v,one)&&unique(v,anchor)&&
     products.some(other=>test(other,two)&&unique(other,v)&&unique(other,anchor)));
   const right=left&&products.find(v=>test(v,two)&&unique(v,left)&&unique(v,anchor));
   if(!left||!right||![left,right].some(v=>v.field==='body'))continue;
   if(!corporate&&spec.category==='manufacturing'&&!/제조|생산|공급|공장|전문기업|전문업체|manufactur/i.test(anchor.text))continue;
   choices.push({status:'matched',category:spec.category,label:spec.label,sourceUrl:url,evidence:[anchor,left,right]});
 }
 return choices.length===1?choices[0]:undefined;
}
