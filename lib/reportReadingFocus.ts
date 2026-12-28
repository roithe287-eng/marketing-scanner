import type {MarketingReport} from './reportSchema';
import type {SourceGroup,SourceLibrary,ContentFacetId} from './reportContent';
import {editingEvidence} from './siteGuidebook';
import {sameSite} from './siteIdentity';
import {websiteDisplay} from './websiteDisplay';

/** Display only. An observed brand, title or recorded verdict is never rewritten. */
export function reportSiteLabel(report:MarketingReport) {
 const page=editingEvidence(report),supplied=report.meta?.siteName?.trim();
 const fallback=supplied||report.meta?.domain||report.url.replace(/^https?:\/\//,'').replace(/\/$/,'');
 if(!page||!sameSite(page.finalUrl,report.url)||page.metadataTruncated?.title)return fallback;
 const title=page.title?.replace(/\s+/g,' ').trim()||'';
 const address=new URL(page.finalUrl);
 const host=address.hostname.replace(/^www\./,'');
 const parts=title.split(/\s*[|｜»]\s*|\s+[-–—:]\s+/).map(x=>x.trim()).filter(Boolean);
 // A page title can contain search keywords as well as the name of the business.
 const domainName=websiteDisplay(address,title).name;
 if(domainName&&(!supplied||supplied===title||supplied===host||websiteDisplay(address,supplied).name===domainName))return domainName;
 const description=page.description||'';
 const identity=(word:string)=>word.length>=2&&word.length<=28&&/[가-힣a-z]/i.test(word)&&
   !/^(?:공식|대표|메인|홈페이지|쇼핑몰|회사소개|공식몰|공식 홈페이지|HOME|MAIN|index|welcome|로그인|메인화면|페이지 없음|오류|access denied|not found|오시는 길|고객센터|새 페이지|공지사항|상세페이지|사이트맵)$/i.test(word)&&
   !/솔루션$|서비스$|관리 시스템$|하세요|입니다|[!?<>/]|https?:|404|403|error/i.test(word);
 // A navigation label or a promotional tagline can precede the actual page name.
 const navigation=/^(?:메인(?:화면)?|홈(?:페이지)?|main|home|index)$/i;
 if(navigation.test(fallback)){
   const candidates=parts.filter(identity);
   return candidates.length===1?candidates[0]:host;
 }
 if(fallback.length>26&&/[#?!。]|[.]\s*$/.test(fallback)&&identity(title)&&title.length<=18&&parts.length===1)return title;
 const named=parts.find(p=>identity(p)&&description.includes(p)&&
   (p===report.answerContentPlan?.primaryKeyword?.term||p===report.llmCitationTest?.brandName||
   (p.length<=14&&['는','은','의','에서','가','와','를','으로'].some(suffix=>description.includes(p+suffix)))));
 const generic=!supplied||fallback.replace(/^www\./,'')===host||fallback.toLowerCase()===host.split('.')[0]||/(?:솔루션|관리 시스템|서비스|주식회사 소개|전문 플랫폼)$/.test(fallback);
 if(generic&&named)return named;
 if(generic&&parts.length===1&&identity(title)&&title.length<=22&&title.split(' ').length<=3&&
    (!supplied||fallback.includes('.')||/[가-힣]/.test(title)))return title;
 return fallback;
}

export type ReadingFocus='shop'|'giving'|'course'|'solution'|'general';
export const retailPrice=/(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{3,7})\s*원(?![가-힣])/;
const merchandise=/판매가|상품명|장바구니|구매하기|상품상세|제조일|색상|옵션|용량|중량|세트|사이즈|배송비|할인가|소비자가|\d+\s*(?:ml|kg|g|개입|매입)\b/i;
export const checkoutNotice=/본\s*결제\s*창|결제\s*진행\s*중에|에스크로\s*서비스|결제\s*창을\s*닫|결제\s*완료\s*후\s*자동으로|결제대행업체|창을 닫지/;
export const pressOrNews=/보도\s*자료|언론\s*보도|언론에 비친|뉴스룸|기사\s*보기|언론사|공지\s*사항|보도기사|(?:뉴스|신문)\s*기자/;
export const customerVoice=/상품\s*후기|구매\s*후기|사용\s*후기|고객\s*(?:후기|사례|리뷰|의견)|이용\s*후기|수강\s*후기|리뷰\s*게시판|고객사\s*인터뷰|review\b|생각합니다[.!]?(\s|$)|구입했|구매했|써보니|사용해\s*보니|만족합니|맘에\s*들|[★⭐]{2,}|(?:정기\s*배송\s*)?\d+\s*회차\s*[가-힣][*＊]+[가-힣]?님|[가-힣][*＊]+[가-힣]님(?:\s|$)/i;
const joinText=(g:SourceGroup)=>g.heading+' '+g.text;
const ancillaryCharge=/(?:배송|운송|반품|교환|택배)\s*(?:비(?:용)?|료|요금)|(?:구매|주문)\s*시\s*무료|무료\s*배송|할인(?!가)|적립|쿠폰|포인트|남은\s*시간|이상\s*(?:구매|주문)/;
export const separateCharge=(s:string)=>ancillaryCharge.test(s)&&!/(?:판매가|할인가|정상가|소비자가|상품\s*가격)\s*[:：]?\s*\d/.test(s);
export const isCatalogQuote=(s:string)=>retailPrice.test(s)&&merchandise.test(s)&&!separateCharge(s);
export const givingAction=/정기\s*(?:기부|후원)|일시\s*(?:기부|후원)|(?:기부|후원|모금)\s*(?:하기|신청|참여|안내|방법|금액|분야|종류|내역)|기부자|나눔\s*참여|기부금\s*영수증/;
const givingStep=/(?:기부|후원|모금)\s*(?:하기|하러|신청|참여|안내|방법|시작|절차|바로가기|하실|하시면|하려면)|(?:정기|일시|일회)\s*(?:기부|후원)(?!자|금|자님)|나눔\s*참여/;
const deliveryPolicy=/출고|(?<!정기\s?)배송(?!지\s*입력)|정기\s*배송\s*(?:일정|주기|변경|해지|취소|비용|안내|주문|시작일)|반품|교환|환불|수거|도착\s*예정|발송일/;

/** Tailor the reading order without authorizing an industry-specific score or comparison. */
export function readingFocus(report:MarketingReport,library:SourceLibrary):ReadingFocus {
 const purpose=report.sitePurpose,decision=report.industryDecision;
 if(decision?.status==='review'&&decision.reason!=='insufficient')return 'general';
 if(purpose?.kind==='commerce'||purpose?.kind==='mixed'&&['purchase','subscribe'].includes(purpose.goal.key))return 'shop';
 if(purpose?.kind==='education')return 'course';
 const page=editingEvidence(report);
 if(!page||!sameSite(page.finalUrl,report.url))return 'general';
 const title=[page.title,page.description,...page.h1].join(' ');
 const own=library.groups.filter(g=>!g.chrome&&!checkoutNotice.test(g.text)&&!customerVoice.test(joinText(g))&&!pressOrNews.test(joinText(g)));
 if(/재단|비영리|공익법인|후원단체|모금회|기부단체/.test(title)&&
   (own.some(g=>givingAction.test(g.text))||library.links.some(l=>sameSite(l.url,page.finalUrl)&&l.labels.some(x=>givingAction.test(x)))||
    own.filter(g=>/기부|후원|모금/.test(g.text)).length>=2))return 'giving';
 if(/인력관리|업무\s*자동화|솔루션|SaaS|그룹웨어|근태관리|협업\s*툴/i.test(title)&&
    /솔루션|도입\s*문의|기업용|기업\s*고객|B2B|SaaS/i.test(title+' '+(page.bodyText||'').slice(0,4000)))return 'solution';
 if(decision?.status==='review'||purpose?.kind==='unknown'||!purpose){
   const rows=own.filter(g=>isCatalogQuote(g.text));
   const amounts=new Set(rows.map(g=>g.text.match(retailPrice)?.[0]));
   if(rows.length>=2&&amounts.size>=2&&(/장바구니|바로\s*구매|상품\s*상세|구매하기|제조일|판매가/.test(rows.map(g=>g.text).join(' ')+' '+(page.bodyText||''))||
     library.links.filter(l=>sameSite(l.url,page.finalUrl)&&/\/product\/|\/goods\/|product_no=|goodsNo=/.test(l.url)).length>=2))return 'shop';
 }
 return 'general';
}

type Field=readonly [label:string,match:RegExp,question:string,action:string];
type FocusPath={title:string;stages:readonly [string,string,string];fields:Record<ContentFacetId,Field>};
export const focusPaths:Record<Exclude<ReadingFocus,'general'>,FocusPath>={
 shop:{title:'상품과 구매 조건',stages:['상품 비교','옵션과 결제','배송과 교환'],fields:{
  offer:['상품·구성',/상품명|판매가|상품|제품|원두|싱글\s*오리진|제조일|옵션|세트|구성품|용량|규격|사이즈|색상|[1-9]\d{0,2}(?:,\d{3})+\s*원/,'이 가격으로 어떤 상품을 받나요?','상품명 옆에 용량·수량과 기본 구성을 표시하고, 옵션에 따라 달라지는 구성은 따로 보여주세요.'],
  audience:['선택 기준',/대상|연령|(?:에게|분께|용으로)\s*추천|사용법|용도|사이즈|타입|선택\s*(?:기준|방법|가이드|할 수|하세요)|민감|맞는|가이드|로스팅|(?:중\s*)?(?:강|약)\s*배전|중\s*배전|[AB][3456]\s*(?:규격|크기)|\d+\s*[x×*]\s*\d+\s*(?:mm|cm)/i,'어떤 상품이 나에게 맞나요?','비슷한 상품을 한 화면에 놓고 용도, 크기, 사용 대상처럼 선택을 가르는 조건을 비교하세요.'],
  process:['주문·결제',/장바구니|구매하기|바로\s*구매|주문하기|정기\s*배송\s*(?:신청|구독|하기|시작|등록|주문|결제)|선물하기|주문\s*방법|결제\s*수단|간편\s*결제|옵션\s*선택|주문\s*완료/,'옵션을 고른 뒤 어디서 주문하나요?','선택한 옵션과 최종 금액을 구매 버튼 옆에 모으고, 결제 직전까지 같은 옵션이 유지되는지 확인하세요.'],
  conditions:['가격·혜택',/판매가|가격|할인가|소비자가|쿠폰|적립금|할인|무료\s*배송|\d[\d,]*\s*원/,'실제로 결제할 금액은 얼마인가요?','기본 판매가에 옵션 추가금과 배송비를 더한 금액을 표시하고 할인 적용 조건을 곁에 두세요.'],
  proof:['상품 후기',/상품\s*후기|사용\s*후기|리뷰|구매\s*후기|써보니|구매했|사용해\s*보니|만족합니|구입했|포토후기|review/i,'어떤 상품·옵션을 쓴 후기인가요?','후기에 구매 상품명과 옵션, 작성 시점을 연결하세요. 다른 구성의 후기는 구분해서 보여주세요.'],
  support:['배송·교환',deliveryPolicy,'언제 받고 어떻게 교환하나요?','발송 기준과 배송비를 주문 전에 보여주고 교환 기한, 반품 비용, 접수 경로를 연결하세요.'],
 }},
 giving:{title:'기부와 참여 안내',stages:['지원 사업','기부 참여','사용 내역'],fields:{
  offer:['사업·취지',/지원\s*사업|지원\s*분야|공익|나눔|모금|캠페인|기금|지원하는|기부금/,'기부금이 어떤 사업에 쓰이나요?','사업 소개에 지원 대상과 기금 사용처를 적고 해당 사업의 참여 안내로 연결하세요.'],
  audience:['지원 대상',/지원\s*대상|신청\s*자격|지원\s*자격|선정\s*기준|모집\s*대상|지원받|수혜|대상자/,'누가 지원을 신청할 수 있나요?','지원을 신청하는 사람과 기부에 참여하는 사람의 조건과 절차를 각각 안내하세요.'],
  process:['기부 참여',givingStep,'기부에 참여하려면 어디서 시작하나요?','참여 방식별로 신청 경로를 나누고, 신청 후 확인 방법을 함께 안내하세요.'],
  conditions:['금액·주기',/기부\s*금액|후원\s*금액|결제일|출금일|월\s*\d|정기\s*(?:후원|기부)|일시\s*(?:후원|기부)|기부\s*주기/,'얼마를 어떤 주기로 기부하나요?','일시·정기 참여 방식이 있다면 금액, 출금일과 변경 방법을 신청 전에 안내하세요.'],
  proof:['사용 내역',/사업\s*보고|연차\s*보고|공시|투명성|재정|기부금\s*(?:사용|집행)|사업\s*성과|지원\s*결과/,'기부금 사용 내역은 어디서 확인하나요?','사업별 결과와 해당 연도 결산·공시 자료를 연결해 기부금의 쓰임을 확인할 수 있게 하세요.'],
  support:['영수증·문의',/기부금\s*영수증|연말정산|기부\s*문의|후원\s*문의|기부\s*상담|기부자\s*서비스|정보\s*변경/,'신청 후 영수증과 문의는 어디서 처리하나요?','영수증 발급, 정보 변경, 참여 문의의 경로를 구분해 두세요.'],
 }},
 course:{title:'교육 과정과 신청 안내',stages:['수강 대상','과정 비교','신청과 일정'],fields:{
  offer:['교육 과정',/교육\s*과정|과정|교육|학습|커리큘럼|프로그램|강의|실습|코스/,'무엇을 배우고 어떤 결과물을 만드나요?','과정별 학습 내용과 실습 결과물을 한 쌍으로 보여주고 상세 커리큘럼을 연결하세요.'],
  audience:['수강 대상',/수강\s*대상|대상|입문|비전공|초급|초보|비개발자|중급|재직자|선수\s*지식|지원\s*자격|기업\s*교육|개인\s*학습/,'내 수준에 맞는 과정은 무엇인가요?','수강 대상과 시작 전에 필요한 경험을 나누고 수준별 과정으로 연결하세요.'],
  process:['모집·신청',/모집|접수|신청|지원하기|수강\s*신청|상담|등록\s*방법|지원\s*방법|선발/,'어떻게 신청하고 선발 결과를 확인하나요?','모집 일정 옆에 신청 방법과 선발 절차를 표시하고 모집이 끝났다면 다음 공지 경로를 연결하세요.'],
  conditions:['일정·비용',/일정|수강료|수업료|교육비|교육\s*기간|개강|\d+\s*(?:주간|개월|시간)|무료|유료/,'교육 시간과 비용을 비교할 수 있나요?','과정별 일정·수강료와 추가 부담 항목을 같은 기준으로 보여주세요.'],
  proof:['수료 사례',/수료생|졸업생|수강\s*후기|수료\s*(?:후|사례|작품|프로젝트|포트폴리오)|(?:수강생|교육생|학생)\s*(?:팀|작품|프로젝트|포트폴리오|후기)|프로젝트\s*(?:발표|사례|전시)|최종\s*발표/,'먼저 수료한 사람은 무엇을 만들었나요?','후기와 프로젝트에 과정명, 참여 기수와 작업 범위를 표시하세요.'],
  support:['학습 지원',/멘토|피드백|코칭|질의응답|장학|튜터|상담|학습\s*지원|커뮤니티/,'학습 중 어떤 도움을 받을 수 있나요?','질문 방식과 피드백 범위, 수료 후 이용할 수 있는 자료를 구분해 주세요.'],
 }},
 solution:{title:'기업 서비스 도입 안내',stages:['기능 확인','도입 조건','상담과 연동'],fields:{
  offer:['주요 기능',/솔루션|업무\s*자동화|근태\s*관리|근무\s*일정|출퇴근|전자\s*결재|급여\s*정산|기능|인력\s*관리|협업/,'어떤 업무를 줄여주나요?','담당자의 반복 업무를 먼저 적고 그 업무를 처리하는 기능과 실제 사용 예시를 연결하세요.'],
  audience:['도입 대상',/인사\s*담당|직원|기업|사업장|팀장|관리자|구성원|업종별|인원|규모별|사업체/,'어떤 팀과 사업장에 맞나요?','조직의 규모와 근무 방식에 따라 달라지는 기능을 구분해 주세요.'],
  process:['도입·문의',/도입\s*문의|도입\s*절차|데모|상담\s*신청|문의하기|무료\s*체험|시작하기|체험하기|시연/,'체험과 도입 상담은 어떻게 다른가요?','바로 체험하는 경로와 상담이 필요한 경우를 구분하고 각 단계의 준비 사항을 안내하세요.'],
  conditions:['요금·조건',/요금|견적|이용료|도입\s*비용|구독\s*비용|라이선스|사용료|(?:계약|결제|체험|약정|이용)\s*기간|무료\s*체험|플랜|최소\s*인원|가격|과금|구독료/,'조직 규모에 따라 비용이 어떻게 달라지나요?','과금 단위와 기본 제공 기능을 나누고 별도 견적이 필요한 항목을 표시하세요.'],
  proof:['도입 사례',/도입\s*사례|고객사|고객\s*인터뷰|활용\s*사례|고객\s*사례|사용\s*후기|생각합니다|편리했습니다/,'비슷한 업무에 적용한 사례가 있나요?','사례별로 기존 업무, 적용 기능, 확인된 변화를 나누고 해당 사례 원문을 연결하세요.'],
  support:['연동·지원',/연동|고객\s*지원|도움말|기술\s*지원|고객센터|온보딩|업데이트|가이드|매뉴얼|API/,'기존 시스템과 함께 쓸 수 있나요?','지원하는 연동 범위와 추가 설정, 도입 이후의 지원 창구를 함께 안내하세요.'],
 }},
};
