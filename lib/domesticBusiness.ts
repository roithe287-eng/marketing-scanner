import type {LocalPlaceEvidence} from './localPlaceSchema';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {industryDocuments} from './industrySourceScope';
import {companyFields} from './companyFields';
import {domesticServices,standardServices} from './serviceProfiles';
import {sameSite} from './siteIdentity';
import {isEditorialPage} from './pageRole';
import {isExcludedOffering,isSecondarySection} from './websiteIdentity';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'h1'|'bodyText'> &
  Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'businessDocuments'|'communityContext'|'schemaTypes'|'productContext'|'productDiscovery'|'diagnosticSeed'>> & {localPlaceEvidence?:LocalPlaceEvidence};
type Row={k:string; top:boolean; e:IndustryEvidence};
type Result=Extract<IndustryDecision,{status:'matched'}>;
const compact=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const blockedPath=/\/(?:blog|articles?|board|news|notice|reviews?|jobs?|recruit|portfolio|cases?|press|clients?|magazine|post|archive|edu|events?|stories|login|search|faq|cart|order|detail|product\/[^/]+\/\d+)(?:[./_-]|$)/i;
const blocked=/판매중단|영업종료|접근제한|준비중입니다|도메인판매|호스팅기간|서비스종료|홈페이지점검|제공하지않|생산하지않|제조하지않|하지않습니다|하지않는|대행하지|고객후기|제작사례|협력업체|고객사례|시공사례|직무소개|입찰공고|창업비용비교|가맹점순위|프랜차이즈순위|비교견적플랫폼|가격비교사이트|견적비교|추천업체|보도자료|모집공고|부동산매물|채용공고|업체목록|업체찾기|구인구직|취업정보|기사본문|블로그|포트폴리오|수강신청|자격증시험|법률칼럼|관련기사|사용후기|서비스이용약관|개인정보처리|copyright/;
const ignore=/^(?:거래처|고객사|주요고객|주요고객사|납품처|협력사|시공사례|계열사|관계사|브랜드목록|제휴사|파트너사|도입사례|사례소개|고객후기|이용후기|고객리뷰|납품실적|포트폴리오|함께하는기업|ourclients|partners|customerreviews)$/;
const ownSection=/^(?:회사소개|기업소개|인사말|업무분야|서비스소개|주요업무|업무안내|제공서비스|업무소개|사업분야|사업영역|제조공정|자체생산|가맹절차|제품소개|제품정보|제품안내|제품검색|상품소개|대표제품|제품목록|생산설비)$/;
const boilerplate=/[<>{}@]|https?:|0\d{1,2}[- ]\d{3,4}[- ]\d{4}|사업자등록번호|통신판매업신고번호|성명\s*[＊*]|대표번호|입력하세요|20\d\d[-./]\d{1,2}[-./]\d{1,2}/;
const cred=/전문|업무|제공|상담|예약|신청|문의|견적|고객센터|서비스|운영|사무소|오시는길|소개|구성원|사업분야|생산|제조|인증|개발|제작|설계|시공|솔루션|사업영역|납품|products|company|construction/;
const businessIndex=/^(?:적용분야|회사소개|사업분야|사업영역|기업소개|제품소개|제품정보|제품안내|사업안내|제품검색|납품실적|업무분야|경영이념|회사연혁|인사말|인증현황|사업소개|조직도|aboutus|products|company)$/;
function separate(a:Row,b:Row){
  return a!==b && !a.k.includes(b.k) && !b.k.includes(a.k) &&
    (a.e.url===b.e.url||a.e.field!=='document'||b.e.field!=='document');
}

// Small-business classification is based on offerings. Never infer company size
// or certification status from the name or domain.
const suppliers:[string,RegExp,RegExp][]=[
 ['data',/데이터센터구축|데이터백업|백업솔루션|가상화솔루션|netbackup|가상화인프라|클라우드인프라/,/클라우드플랫폼|데이터센터|데이터관리|백업|서버가상화|hci기반|가상화/],
 ['network',/정보통신분야|네트워크구축|통신망구축|네트워크통합|정보통신공사/,/네트워크환경|통신장비|통합솔루션|네트워크장비|무선랜|통신망/],
 ['chip',/반도체전문기업|반도체설계|반도체소자|전력반도체|rf반도체/,/ganrf|마이크로웨이브|파운드리|팹리스|소자설계|트랜지스터|반도체설계/],
 ['handTools',/토크드라이버|토크렌치|너트런너/,/체결|토크미터|토크제어|측정범위|공구제조/],
 ['inspection',/비파괴검사|비파괴시험/,/기술시험|검사및분석|초음파|방사선투과|침투탐상|자분탐상|검사방법|시험분석|검사기술/],
 ['interiorBuild',/공간인테리어|실내건축공사|실내건축|인테리어전문|인테리어시공/,/시공|인테리어|실내건축|리모델링|건축공사|관공서|상업공간|의장공사|디자인설계/],
 ['visionSoftware',/영상분석솔루션|영상인식솔루션|지능형영상보안/,/피플카운터|영상인식|인파관리|객체인식|영상관제|지능형영상|영상분석|행동분석/],
 ['valve',/선박용밸브|산업용밸브|제어밸브|버터플라이밸브|밸브제조/,/밸브|피팅|선박엔진|유량|제어밸브|배관부품|배기가스|제어장치|압력조절/],
 ['environmentTest',/환경영향평가|환경측정대행|환경시험분석|대기측정대행/,/시험분석의뢰|측정장비|수질분석|환경분석|대기오염측정/],
 ['specialBody',/특장차|특장자동차|윙바디|내장탑차|가변축/,/가변축|윙바디|특장차제작|파워게이트|airsuspension|특장차생산/],
 ['editorialDesign',/편집디자인|출판디자인|인쇄디자인|북디자인|소식지디자인/,/리플렛|카다록|팜플렛|시각디자인|연차보고서|소식지|보고서디자인|출판|브로슈어/],
 ['designEngineering',/엔지니어링분야|종합엔지니어링|엔지니어링서비스/,/설계시공|디자인분야|시공분야|설계및시공/],
 ['agriProcessing',/농업회사법인|농산물가공식품|농산물가공전문/,/장류|농축액|가공식품|건조식품|과즙|식품제조|과채주스/],
 ['hvac',/hvac시스템|공기조화기|공조설비전문|공조기제조/,/공기조화기|항온항습기|송풍기|냉동공조|공조기|환기설비/],
 ['commercialPrint',/옵셋인쇄|오프셋인쇄|상업인쇄|종합인쇄|인쇄물제작|인쇄전문|인쇄소|프린트$/, /명함|리플릿|전단|스티커|책자|후가공|현수막|디지털인쇄|카탈로그|인쇄물/],
 ['medals',/핀뱃지|뱃지|배지제작|기념메달|기념품제작|판촉물제작/,/메달|키링|명찰|트로피|금속|기념품|기념패|기념주화/],
 ['lighting',/조명기구|조명기기|lightingdesign|led조명|산업용led|고효율led|조명전문|라이팅|lightingfixture/,/led.{0,8}등|등기구|조명|다운라이트|가로등|실내등|투광등|산업용led|쇼케이스용led|led조명|lighting|luminaire|lightingsystem/],
 ['gasSupply',/산업용가스|특수가스|의료용가스|일반가스|고압가스/,/산소|질소|가스충전|특수가스|일반가스|의료용가스|lpg|아르곤|탄산가스/],
 ['fire',/화재안전|피난유도|피난구|불연소재|소방설비|화재감지기|소화설비/,/소방|피난구|유도등|화재|비상구|불연|방재|내화|소화기/],
 ['signs',/교통표지판|도로표지판|도로교통표지판|교통안전표지|도로시설물|도로안전시설|교통안전시설/,/led|안전표지|표지판|도로시설물|도로표지|교통안전|반사지|시선유도|가로등/],
 ['audioSystem',/음향기업|음향영상|방송설비|프로오디오|방송장비|음향기기|방송음향|음향장비/,/방송솔루션|음향솔루션|방송설비|프로오디오|영상설비|스피커|앰프|마이크|회의용설비|음향시스템/],
 ['circuit',/pcbassy|pcbassembly|회로기판조립|전자부품실장|smt조립|smt공정|pcb실장|전자부품조립/,/smt|기판|제조설비|pcb|양산|생산모델|부품실장|공정소개|제조공정|생산공정/],
 ['fabrication',/판금가공|정밀판금|판금제작|금속외함|레이저절단|cnc가공|절곡가공/,/판금|금속|절곡|절단|철판|알루미늄|용접|가공|외함|정밀부품|레이저/],
 ['plantParts',/중장비.{0,12}부품|농기계.{0,12}부품|건설기계부품|상용차부품/,/중장비|농기계|상용차|가공|공정|건설기계|생산설비|주조|중장비부품|굴삭기/],
 ['sportsFloor',/인조잔디|탄성바닥재|스포츠시설바닥|체육시설바닥/,/시공|바닥재|인조잔디|우레탄|포장재|육상트랙|테니스|운동장/],
 ['siteCare',/건물유지및운영관리|빌딩종합관리|시설관리|공동주택관리|건물관리|종합관리서비스|건물종합관리|시설물관리|주택관리업|종합관리전문/,/시설경비|위생관리|경비관리|공동주택|경비|주차관리|미화|보안관리|방역|위탁관리|종합관리|아웃소싱|시설관리/],
 ['webProduction',/홈페이지제작|웹사이트제작|웹에이전시|반응형홈페이지|웹사이트구축|홈페이지구축/,/홈페이지|웹사이트|상세페이지|유지보수|쇼핑몰제작|웹디자인|반응형|호스팅|퍼블리싱/],
 ['ad',/종합광고대행|광고대행사|퍼포먼스마케팅대행|옥외광고전문|온라인광고대행/,/검색광고|마케팅|옥외광고|전광판|매체기획|광고기획|광고제작|sns광고|마케팅전략/],
 ['security',/정보보안솔루션|보안컨설팅|정보보호컨설팅|사이버보안|정보보안전문/,/isms|보안관제|정보보호|보안솔루션|정보보안|접근통제|보안관리/],
 ['saltFood',/식용소금|해양심층수|천일염|정제소금/,/소금|소금생산|미네랄|천일염|식염/],
 ['furnish',/맞춤가구|주문가구제작|가구제조|가구공장|가구제작/,/수납장|붙박이장|제작공정|주방가구|가구제작|가구생산|수납가구|도면|시공가구/],
 ['software',/기업용소프트웨어|소프트웨어개발|itsolution|si사업|시스템통합|응용소프트웨어/,/소프트웨어|솔루션|시스템구축|시스템개발|정보시스템|빅데이터|solution|데이터플랫폼|전산시스템/],
 ['construction',/종합건설|건설주식회사|건축공사|토목공사|토목건축|건설회사/,/건축|시공|토목|건설사업|건설공사|공사실적|주택사업|공사지명원|건축사업/],
];

const specific:[string,RegExp,RegExp][]=[
 ['labEquipment',/실험실장비|실험기기제조|실험장비전문/,/클린벤치|오토클레이브|실험기기|배지|시약|멸균기|실험장비/],
 ['agri',/축산사료|전문사료|배합사료|양돈사료|동물사료|사료전문/,/배합사료|사료생산|사료를생산|축산|양돈|양계|사료공장/],
    ['foodCo',/유가공|두부제조|식품제조|소스제조|소시지전문|식품기업|가공식품|식품$|수제소시지|식품전문/,/제조공정|식품안전|유가공|우유|치즈|축산물|두부|콩제품|생산제품|국산콩|판매제품|생산환경|곡물|쌀가루|제과|제빵|앙금|떡류|소시지|육가공|원육/],
    ['steel',/비철금속|알루미늄단조|단조정밀가공|특수합금|정밀냉연|스테인리스강판/,/단조|프레스|압연|박판|알루미늄|정밀가공|스테인리스|합금/],
 ['materials',/정밀화학|화학원료|계면활성제|강화플라스틱|복합소재|산업용수지/,/화학제품|계면활성제|화학원료|규조토|복합소재|인발성형|프리프레그|강화플라스틱/],
 ['security',/메일보안|엔드포인트보안|정보보안|보안관제|사이버보안|시스템보안|보안솔루션/,/스팸차단|메일보안|보안솔루션|정보보호|보안관제|해킹방지|랜섬웨어|악성코드|보안컨설팅|시스템보호|복구솔루션/],
 ['display',/게이밍모니터|산업용모니터|모니터전문|oled모니터/,/게이밍|모니터|디스플레이|해상도|고주사율/],
 ['optics',/머신비전조명|머신비전led/,/머신비전|카메라|렌즈|제어기|조명장치|lighting/],
 ['foodCo',/식품첨가물|식품소재|식음료제조|음료제조기업|종합식품|식품제조기업/,/식품소재|식품첨가물|식품원료|천연색소|식음료|제조공정|유제품|음료|식품제조|식품안전|haccp/],
 ['furnish',/원목가구|사무가구|조달가구|가구전문/,/주방가구|원목가구|원목주방|일반가구|사무가구|가구제품|리빙가구|가구납품|수납가구|가구전시장/],
 ['packaging',/골판지제조|골판지박스|판지제조|포장용박스|박스제조전문/,/카톤박스|골게터|골판지|칼라박스|골판지원단/],
 ['pump',/산업용펌프|수중펌프|펌프제조|펌프전문|pumps?system|펌프시스템/,/농업용|산업용|양수|수중용|수처리|펌프|펌프장/],
 ['processMachine',/사출.{0,6}주변기기|유압기계|유압프레스|공장자동화설비|산업용기계/,/프레스|유압|실린더|금형|압출|건조장치|이송장치|혼합장치|성형기/],
 ['electricParts',/전력기기|전기기기제조/,/전력기기|계측기|변압기|차단기|누전차단기|분전반/],
 ['testChamber',/항온항습기|환경시험기/,/시험기|항온항습조|온도시험|열충격|챔버/],
 ['aquaticFood',/해조류.{0,8}가공|수산물가공|가공수산물/,/다시마|미역|김자반|해조류|수산물|해초|조미김|돌김/],
 ['sensor',/산업용계측|측정기기|측정장비|정밀측정|측정의기준|측정기전문/,/계측기|변압기|측정기|측정장비|교정센터|정밀측정/],
 ['software',/그룹웨어|it인프라|클라우드|it전문파트너|itexpert/,/솔루션도입|erp|그룹웨어|클라우드|it인프라|시스템구축|전산시스템|데이터분석|데이터보호|솔루션상담|소프트웨어/],
 ['contractCare',/마스크팩.{0,6}oem|화장품.{0,7}oem|화장품위탁생산/,/화장품|마스크팩|odm|기초제품|스킨케어/],
 ['valve',/밸브전문|밸브분야|밸브제조|산업용밸브/,/밸브|유체|압력|배관/],
 ['batteryGear',/(이차|2)전지(?:제조|생산|공정)?(?:설비|장비)/,/전지설비부품|믹싱탱크|mixingtank|rollpress|전지제조설비/],
 ['packingLine',/충진기|자동포장기|포장기계|충전포장기|로타리포장기|사면포장기/,/포장기|캡핑기|라벨러|라벨기|충진기|세병기|실링기|테이핑기|자동포장/],
 ['surface',/표면처리전문|도금전문|전해도금|금속표면처리/,/양극산화|피막|전해도금|전기도금|아노다이징|표면처리서비스/],
 ['structure',/안전진단|구조안전|구조진단/,/구조검토|정밀안전|안전점검|구조설계|구조감정|법원감정|건축구조/],
 ['renewable',/태양광발전|신재생에너지|태양광설비|태양광전문/,/태양광발전|태양광시공|수소생산장치|태양광모듈|태양광설비|태양광사업/],
 ['powerBuild',/전기공사|소방시설공사|통신공사전문|네트워크.{0,10}공사전문/,/전기설계|통신공사|소방공사|전기공사업|전기시공|광케이블|정보통신공사|전산유지보수/],
 ['filter',/수처리여과|정수필터|멤브레인제조|여과필터/,/여과|정수|멤브레인|필터|수처리/],
 ['hvac',/공조기|냉난방공조|냉동공조|공기조화기/,/냉난방|항온항습|공기조화|환기장치|냉동기/],
 ['adMaterials',/전착도료|전처리제|도료전문|코팅소재/,/도료|코팅|수지|페인트|점착제|전처리제/],
 ['adMaterials',/에폭시코팅|점착제전문|산업용코팅/,/에폭시|절연코팅|점착제|수성코팅|코팅설비/],
 ['airCurtain',/에어커튼|에어커텐/,/히터형|산업용에어커|에어커튼전문|에어커튼제조/],
 ['trainingKit',/교육장비|교육용기자재|실습장비/,/실습장비|실습기기|실습키트|교육기자재/],
 ['eventAgency',/행사대행|행사기획|전시기획|전시대행/,/mice|행사운영|전시및|행사연출|전시디자인|전시회기획/],
];

const goods:[string,RegExp][]=[
 ['침구·온열매트',/온열매트|온수매트|전기매트|전기장판/],
 ['인쇄물·상장용품',/상장케이스|상장용지|졸업장케이스/],
 ['가방·판촉물',/에코백제작|에코백공장|맞춤가방|가방공장/],
 ['인조잔디',/인조잔디|인조잔듸/],
 ['스포츠용품',/골프장갑|골프용품|축구유니폼|축구복/],
 ['신발·수제화',/수제화|수제구두|맞춤구두|맞춤신발/],
 ['완충재·폼',/스펀지주문제작|스폰지제작|폼재단|스폰지주문제작/],
 ['가발·헤어피스',/가발도매|맞춤가발|가발공장|가발제조|수제가발/],
 ['의료기기',/의료기기|의료용장비|의료기구/],
 ['위생·청소용품',/청소용품|방역용품|위생용품/],
 ['생활가전',/소형가전|미용가전|소형전자가전|음식물처리기|음식물분쇄기|음식물건조기/],
 ['건축자재·내장재',/인테리어내장재|건축내장재|건축용몰딩|건축몰딩|인테리어몰딩/],
 ['귀금속·주얼리',/골드바|실버바|순금반지|귀금속|주얼리|쥬얼리|은도매|실버주얼리|14k금|18k금/],
 ['양말',/양말공장|양말도매|양말생산|양말제조/],
 ['커튼·블라인드',/(?<!에어)(?:블라인드|맞춤커튼|커튼공장|커튼전문|커텐제작|커튼제조|커튼블라인드|커텐공장)/],
 ['컵·포장용기',/테이크아웃컵|종이컵제작|종이컵인쇄|일회용컵|식품용기|식품포장용기|컵홀더제작|테이크아웃용기/],
 ['인쇄·광고물',/실사출력|현수막제작|배너제작|현수막인쇄/],
 ['산업용 디스플레이',/산업용모니터|산업용디스플레이/],
 ['자석·자성제품',/봉자석|산업용자석|네오디뮴|자석전문|자석응용|자석제작|고무자석/],
 ['배전반·전기함',/분전반|배전반|계량기함|배전함|분전함/],
 ['달력·인쇄물',/달력제조|달력제작|카렌다제작|탁상달력|캘린더제작|카렌다전문/],
 ['액자',/액자제작|액자전문|맞춤액자|액자몰딩|제작액자/],
 ['석재',/석재가공|간판석|석공예|대리석공장/],
 ['포장재',/에어캡|뽁뽁이|비닐포장|포장류|포장지제조|포장지제작|비닐제작|포장비닐|비닐제조|완충포장|비닐쇼핑백|택배봉투|포장재|택배박스|골판지|박스제작|단프라박스|종이박스|포장박스|패키지제작|박스전문|박스공장|포장용|비닐봉투|종이봉투|포장용기|종이상자|지퍼백|투명상자/],
 ['침구',/침구|이불|이불솜|침장|베개|차렵|매트리스커버/],
 ['커피 원두',/커피공장|커피로스팅|로스팅부터|원두커피|커피원두|스페셜티커피|원두|커피전문쇼핑몰|커피볶는집|로스터리|커피공장|로스팅커피/],
 ['반려동물용품',/고양이모래|반려동물용품|고양이용품|강아지용품|반려견용품/],
 ['배터리',/배터리|리튬이온|축전지|배터리팩/],
 ['도로 안전시설',/볼라드|바리케이드|시선유도봉|주차금지봉|안전펜스/],
 ['목재·건축자재',/방부목|합판|가공목재|건축자재|목재|다루끼|탄화목/],
 ['판촉물',/판촉물|판촉용품|홍보기념품|프로모션제품|브랜드굿즈|웰컴키트/],
 ['상패·트로피',/상패|감사패|기념패|트로피/],
 ['우산',/우산제작|우산전문|양우산|장우산|접이식우산/],
 ['모자',/모자제작|단체모자|모자전문|볼캡|스냅백/],
 ['가구',/맞춤가구|맞춤시스템가구|원목가구|가구전문|업소용가구|사무용가구|쇼파|소파|장롱|가구공장|가구제작|제작가구/],
 ['식품',/어묵|김치|축산물|식자재|식품|김치공장|양념장|치킨소스|양념소스|간고등어|고등어|도축가공|냉동식품|인절미|떡집|떡제조|시루떡|소스류|육가공|고기|생식|건강즙|견과류|소시지|치즈|떡볶이|수산물|농산물/],
 ['섬유·의류',/원피스|티셔츠|블라우스|밍크코트|모피전문|모피의류|밍크전문|봉제공장|의류제조|의류제작|단체복|단체티|의류도매|유니폼|수건|타올|타월|원단제조/],
 ['화장품',/화장품|스킨케어|메이크업|클렌징/],
 ['공기·수처리 필터',/공조필터|에어필터|필터제조|정수필터/],
];
const combinedTrade=/(?:제조|생산|가공)(?:와|과|및|부터|에서|직접)?(?:도매|판매|유통)(?:까지|전문|하는|기업|합니다|을|사|브랜드|업체|$)/;
const maker=/당일생산신선출고|제작및유통|자체제작공장|가공생산하여|제조(?:및|와)유통|제조(?:부터|에서)유통|자체직영공장|직영공장|생산납품|제조설치전문|전문로스팅(?:서비스|회사)|직접로스팅한원두|당일생산후출고|포장비닐제조|비닐제조|인쇄제조|로스팅부터|로스팅전문기업|생산(?:및|과)유통|직접(?:제조|생산|제작|가공|로스팅|만들)|자체(?:제조|제작|생산|공장|로스팅|생산시설|공정)|(?:생산|제조|가공|봉제|로스팅|제작)공장|공장(?:직영|직송|소개|에서)|제조(?:업체|기업|전문|공정|시설|생산|하고|합니다|판매|사직영)|직영생산|당일(?:제조|로스팅)|신선로스팅|매일로스팅|로스팅(?:하여|합니다|랩|공장|시설|하는|을담당|센터|생산|전문|하고|공정)|주문과동시에로스팅|생산(?:시공|합니다|하여|하고|시설|공정|설비|제조|하며|하는|가공|전문)|제조.{0,5}판매|만드는공장|자사공장|로스팅컴퍼니|직접볶|주문제작전문|제작에들어갑니다|제작및판매|제작(?:합니다|하는|해드립니다|해요|하여)|전문제조/;
const channel=/공식몰|자사몰|직영몰|온라인몰|쇼핑몰|장바구니|온라인스토어|주문하기|구매하기|주문조회|대량주문|온라인구매|주문제작|온라인숍|공식숍|바로구매|판매가\d|원두구매|온라인주문|상품목록|주문배송조회|구매후기목록|장바구니담기|주문내역조회|공식스토어|오프라인매장|^cart[0-9]*$|ordercart|매장판매/;
const supply=/도매가구매|소매가구매|공장직판|도매상품|b2b도매|생산부터판매|생산부터유통|생산판매|주문서작성|주문접수|정상접수|주문은정상|택배주문|직배송|제작및유통|직영판매|주문판매|직영매장|제조직판|자사직판|납품상담|납품가격|도매납품|제품구매|판매상품|판매문의|납품거래|주문제작합니다|공급하고|도매판매|공동구매|직접판매|도매몰|주문상담|견적주문|공장직영매장|생산납품|제품주문|주문출고|대량구매|견적및주문|대량납품|납품까지|유통합니다|공급합니다|도매전문|기업납품|납품중|납품합니다|납품계약|원두납품|카페납품|직접공급|제조.{0,8}판매|판매하는|생산.{0,10}판매|납품업체|납품부터|거래처납품|도매문의|납품문의|납품제휴|납품하고|납품생산|판매합니다|납품전문|업소용납품|공급하는|유통판매|생산유통|제작및판매|도소매|제조유통|제작납품|제조가공보존유통|제조부터유통|제조에서유통|제조생산판매|수주납품/;

export function domesticBusiness(input:Input):Result|undefined{
  const url=input.finalUrl||input.url;
  if(input.collectionNotice||input.communityContext||!sameSite(input.url,url))return;
  let path:URL;
  try{path=new URL(url);}catch{return;}
  if(path.username||path.password||blockedPath.test(path.pathname)||/\.(?:go|ac|re)\.kr$/.test(path.hostname)||
    [...path.searchParams.keys()].some(k=>/^(?:idx|query|search|article|post|board|product|item|story|wr_id|id|no|goods|news|mode|category)/i.test(k)))return;
  const h=[input.title,...input.h1.slice(0,4),input.description].join(' ');
  const headline=compact(h),body=input.bodyText.slice(0,18000);
  const types=input.schemaTypes||[];
  const portal=/가맹거래사|양도양수|프랜차이즈비교|창업정보포털|상권분석|가맹비교|창업랭킹|매물중개|상권정보|브랜드별창업|모든브랜드|브랜드순위|매칭플랫폼|중개플랫폼|전문가찾기|입찰정보|구인정보포털|정보공개서조회|입점신청|판매자센터|추천순위|문서공유/;
  const root=/^\/(?:index\.(?:php|html?|do|asp))?$/.test(path.pathname);
  // A reference to completed installations in a catalogue description isn't
  // itself an example page. Retain the original path and section exclusions.
  const context=compact(input.title+' '+input.description);
  const brandWithTraining=root&&/프랜차이즈|가맹모집/.test(headline)&&
    /창업문의|가맹문의/.test(compact(body))&&/개설비용|창업비용/.test(compact(body))&&/매장찾기|전국매장/.test(compact(body));
  const makerCatalogue=root&&!/시공사례|고객사례/.test(compact(input.title))&&
    /자체공장|직접생산|직영공장/.test(compact(body))&&/구매하시면|구매하기|주문제작/.test(compact(body));
  // IP portfolio management is itself a patent service. Keep excluding project galleries.
  const patentFirm=root&&/특허법률사무소|특허법인|특허사무소/.test(compact(input.title))&&
    /출원|지식재산권|특허심판/.test(compact(input.description));
  const claimText=(value:string)=>patentFirm?value.replace(/(?:ip|특허|지식재산권?)포트폴리오/g,''):value;
  if(!/[가-힣]/.test(h+body.slice(0,2000))||blocked.test(claimText(makerCatalogue?context.replace(/시공사례/g,''):context))||portal.test(headline)||isExcludedOffering(input.title+' '+input.description)||
    /대학원|아카데미|전문학원|자격시험|출판서적|자격증강의|시험대비|학원강의|신문사|교육과정|합격수기|대학교홈페이지|공공포털|고객사소개|사용사례|시공실적모음/.test(brandWithTraining?headline.replace(/아카데미/g,''):headline))return;
  const ownTrade=types.includes('Plumber')&&/배관|누수|하수구/.test(headline);
  if(isEditorialPage(input)&&!(root&&(types.includes('Organization')||ownTrade)&&types.includes('WebSite')&&
     !types.some(t=>/NewsArticle|BlogPosting|Course|Report/.test(t))&&!/기사|칼럼|블로그|가이드|하는법(?!무법인|률사무소)|비교|뉴스|후기/.test(headline)))return;
  const rows:Row[]=[],seen=new Set<string>();
  function add(field:IndustryEvidence['field'],raw:string,source=url){
    const text=raw.trim().replace(/\s+/g,' '),k=compact(text);
    if(k.length<2||text.length>230||seen.has(k)||boilerplate.test(text)||blocked.test(field==='description'?claimText(k):k)||isExcludedOffering(text)||
      isSecondarySection('',text,source)||/별도법인|별도회사|제휴법인|파트너소개|고객사인|고객인|납품처|고객사목록|파트너사|협력업체|제휴사|실적사례|방문후기|채용정보|대행업체모집|취급하지|하지않|제조안함|외주생산|위탁생산만|생산중단|전량수입|판매만합니다|직접만들지|보안취약점정책|정보주체|정책안내|제품을사용하는|상장예정|실적발표|공인증서|공인인증서|수상소식|수여식|기자전문|기자간담회|도입사례|협약체결|고객을위한|고객사례|는기업의|종목코드|브랜드비교/.test(k))return;
    seen.add(k);rows.push({e:{text,url:source,field},k,top:field==='title'||field==='description'||field==='heading'});
  }
  add('title',input.title);input.h1.slice(0,5).forEach(v=>add('heading',v));// Keep verbatim sentences when a long description exceeds the evidence limit.
  if(input.description.length>230){
    for(const sentence of input.description.split(/(?<=[.!?。])\s+/).slice(0,5))add('description',sentence);
  }else add('description',input.description);
  let skip=false;
  for(const v of body.split(/\n+/).slice(0,560)){
    const k=compact(v);
    if(ignore.test(k)){skip=true;continue;}
    if(/^(?:메뉴소개|매장찾기|매장안내|창업절차|창업안내|가맹문의|가맹점개설|제작문의|대량주문|무료견적받기|견적문의|상담신청|서비스안내|스튜디오소개|제작안내|주문서작성|주문방법|주문접수|orderguide|결제하기)$/.test(k)||ownSection.test(k)||/^(?:회사개요|제조설비|생산품목|공장소개|사업소개|사업안내|제품목록|products)$/.test(k))skip=false;
    // Only named service categories can be used from a studio portfolio menu.
    if(skip&&/가족사진|증명사진|사진관|사진스튜디오/.test(headline)&&
      /^(?:프로필사진|증명여권사진|증명사진|가족사진|여권사진)$/.test(k))add('body',v);
    if(skip&&/디자인/.test(headline)&&/^(?:북|편집|출판|리플렛팜플렛|신문소식지|브로슈어)디자인$/.test(k))add('body',v);
    if(!skip)for(const line of v.split(/(?<=[.!?。])\s+/).slice(0,4))add('body',line);
  }
  const home=rows.slice();
  // Some mobile shops have an empty head. Only a first-party manufacturing
  // statement plus a separate ordering channel can replace a missing heading.
  const intro=home.find(r=>/자체공장|직접생산|자체생산/.test(r.k)&&/제작|제조|생산|가공/.test(r.k)&&/브랜드|당사|저희|직영|배송/.test(r.k));
  const headless=!home.some(r=>r.top);
  if(home.length<2||headless&&(!root||!intro||headline||!home.some(r=>r!==intro&&channel.test(r.k))))return;
  for(const doc of industryDocuments(url,input.businessDocuments).slice(0,6)){
    if(doc.url===url||doc.source!=='merchant_html'||blockedPath.test(doc.url)||blocked.test(compact(doc.title)))continue;
    for(const section of doc.sections.slice(0,9)){
      if(isSecondarySection(section.heading,section.text,doc.url)||ignore.test(compact(section.heading)))continue;
      for(const text of section.text.split(/\n+|(?<=[.!?。])\s+/).slice(0,4))add('document',text,doc.url);
    }
  }
  const find=(re:RegExp,scope=home)=>scope.find(r=>re.test(r.k));
  const title=home.find(r=>r.top)??intro!;
  const top=(re:RegExp)=>home.find(r=>r.top&&re.test(r.k));
  function result(category:Result['category'],label:string,...clues:(Row|undefined)[]):Result|undefined{
    const proof=[...new Set(clues.filter((r):r is Row=>!!r))].slice(0,4);
    if(proof.length<2||!proof.some(r=>r.e.url===url)||new Set(proof.filter(r=>r.e.field==='document').map(r=>r.e.url)).size>1)return;
    return {status:'matched',category,label,sourceUrl:url,evidence:proof.map(r=>r.e)};
  }
  const shop=!!(input.productContext?.commerce||input.productDiscovery?.commerce||find(/장바구니|바로구매|주문조회|상품목록|구매하기|판매가\d+/));
  const sharedSpace=top(/공유오피스|비상주사무실/)&&find(/회의실|우편물관리|독립실/);
  const offer=!(sharedSpace&&/파트너서비스|업체연결/.test(headline))&&top(/온라인광고|광고대행|마케팅대행|홈페이지제작|웹에이전시|영업관리솔루션|업무관리시스템|고객관리프로그램|예약관리솔루션|병원전산|전문직대상|전문가비교|사무소전용|사무소를위한|사무소홈페이지|변호사를위한|세무사를위한/);
  const inquiry=/가맹(?:점)?(?:문의|상담|창업|절차|개설|신청|모집|안내|비용|사업|점주)|창업(?:가맹|비용|문의|안내|상담|절차|신청|개설|지원|가이드)|개설(?:절차|비용|문의)|franchise/;
  const operation=/스토어찾기|매장(?:찾기|검색|안내|소개|정보|위치|보기|수|현황)|전국매장|지점찾기|매장명|브랜드스토리|가맹본부|개설안내|storelist|메뉴소개|메뉴안내|브랜드소개|가맹점|매장안내|storelocation|메뉴보기|메뉴정보|대표메뉴|프랜차이즈/;
  const placeBranch=(input.localPlaceEvidence||input.diagnosticSeed?.page.localPlaceEvidence)?.branch;
  const joinAction=find(/^(?:프랜차이즈)?(?:가맹점?|창업)(?:문의|상담|신청)(?:신청|하기)?$/);
  const brandRecruitment=joinAction&&find(/창업비용|개설비용|가맹비|가맹절차/)&&find(/창업절차|가맹점찾기|가맹계약|개설절차|로열티|가맹비용/);
  const branch=(placeBranch&&!/^(체인점|전문점|가맹점|직영점|아이스크림할인점|무인할인점)$/.test(placeBranch))||/(?:지점|본점|역점|[가-힣]{2,}점)(?:\s|$|\s*[|｜])/.test(input.title)&&/예약|영업시간|매장주소/.test(h);
  if(!headless&&!offer&&!branch&&!/심리상담|심리치료|상담센터|원두납품|납품합니다|사무실납품|식자재전문|납품업체|용소스|원재료공급|프랜차이즈oem|가맹점용|프랜차이즈본사용/.test(headline)&&!portal.test(compact(body.slice(0,900)).replace(/상권분석/g,brandRecruitment?'':'상권분석'))&&!/거래사|창업컨설팅|법률|마케팅(?:대행|전문|회사|업체|교육|서비스|솔루션)|심사|가맹금반환|커뮤니티|창업플랫폼/.test(headline)){
    const join=find(inquiry),network=home.find(r=>r!==join&&operation.test(r.k));
    const support=home.find(r=>r!==join&&r!==network&&/가맹|창업|점포개설|개설비|로열티|점주|본사지원|프랜차이즈|franchise/.test(r.k));
    const menu=find(/아이스크림|호프집|맥주|포차|쌀국수|토스트|마라탕|닭강정|아이스크림전문|핫도그|메뉴|외식브랜드|돈가스|중식당|샤브|찌개|탕전문|족발|삼겹|보쌈|국수|짬뽕|막창|한식전문|포케|샐러드|백숙|고로케|돈카츠|고깃집|커피|치킨|피자|국밥|분식|떡볶이|음료|커피점|외식|돈까스|브랜드스토리|신메뉴|디저트|햄버거|베이커리|카페|주점|식당|식사|삼겹살|버거|김밥|도시락/);
    const explicit=top(/가맹(?:점)?(?:문의|창업|모집|개설)|프랜차이즈|창업비용/);
    const branchOffer=top(/피자|햄버거|버거|치킨|커피|떡볶이|카페|전문점/)&&find(/소자본|창업비|점주/) && /가맹(?:점)?(?:문의|모집|개설)/.test(compact(body.slice(0,5000)))&&find(/매장찾기|매장검색/);
    const branded=top(/쌀국수|돈까스|돈카츠|갈비찜|마라탕|포차|닭강정|토스트|피자|커피|카페|치킨|외식|국밥|아이스크림|고깃집|메뉴|떡볶이|분식|도시락|족발|김밥|맥주|가맹본부|프랜차이즈/);
    if(brandRecruitment&&branded&&menu&&!/컨설턴트|대행사|비교플랫폼|브랜드추천|웹에이전시|다수브랜드|광고회사|교육기관|마케팅대행|컨설팅사/.test(headline))
      return result('consulting','프랜차이즈·가맹 모집',branded,joinAction,brandRecruitment,find(/가맹비|개설비용|창업비용/));
    if(join&&network&&menu&&(explicit||support||branchOffer||(!shop&&/가맹(?:점)?(?:문의|개설|신청|모집)|창업문의/.test(join.k)&&
       home.some(r=>r!==network&&/매장찾기|매장안내|전국매장|매장검색|브랜드소개/.test(r.k)))))
      return result('consulting','프랜차이즈·가맹 모집',join,network,support,menu);
  }

  // Some website builders include a dormant cart in the footer of service sites.
  const visitService=top(/에어컨청소|세탁기청소|서핑샵|서핑스쿨|본식스냅|가족사진|사진관/)&&
    find(/강습예약|웨딩스냅|weddingsnap|촬영예약|견적문의|방문예약|상담신청/)&&!top(/전문몰|쇼핑몰|장비판매|용품판매|쇼핑플랫폼|모음집/);
  const officeSite=top(/건축사사무소/)&&find(/건축설계|설계감리|건축감리/)&&!find(/장바구니|구매하기/)||find(/노무법인|법무법인|회계법인|세무법인|특허법인/)&&find(/업무분야|주요업무/)&&find(/구성원|전문가소개/)&&!find(/구매하기|판매가[0-9]|즉시구매|상품목록/);
  if(!headless&&!offer&&(!shop||visitService||officeSite||sharedSpace||(!find(/장바구니|구매하기|바로구매/)&&top(/세무법인|특허법인|노무법인|법무법인|세무사|변리사|법률사무소|사진관|법무사사무소/)))&&!/전문가추천|홍보대행|전문가매칭|자격증|관련뉴스|판매점|대리점|전문쇼핑몰|시공자재|장비판매|프랜차이즈컨설팅|직영교육|교육원(?!교수|출신|강사|경력)|프로그램판매|중개사이트|견적비교/.test(headline)){
    const leakRepair=top(/누수|배관공사/)&&find(/누수탐지전문|누수공사전문|누수검사전문/)&&
      !top(/탐지기판매|부품공급|탐지장비|탐지기제조/);
    if(ownTrade||leakRepair){
      const plumbing=top(/배관|하수구|누수/);
      const job=home.find(r=>r!==plumbing&&/출장|누수탐지|누수공사|배관수리|배관공사|누수배관|하수구/.test(r.k));
      if(plumbing&&job)return result('interior','배관·누수 탐지 및 수리',plumbing,job);
    }
    const airService=top(/에어컨|세탁기/);
    const cleaningProcess=find(/에어컨크리닝|에어컨청소|세탁기청소|에어컨세척/);
    const appointment=find(/견적문의|출장예약|청소비용|예약하기/);
    if(airService&&cleaningProcess&&appointment&&!/에어컨설치|기기판매|렌탈|전문몰|부품|클리너판매/.test(headline)&&
      find(/세탁기청소|크리닝절차|청소가격|청소시간|분해세척/))
      return result('interior','에어컨·가전 세척',airService,cleaningProcess,appointment);
    const photo=top(/가족사진|본식스냅|웨딩스냅|사진관|포토스튜디오/);
    const shot=home.find(r=>r!==photo&&/프로필사진|가족사진|증명사진|본식스냅|웨딩스냅|weddingsnap|여권사진/.test(r.k));
    if(photo&&shot&&/스튜디오|사진관|스냅/.test(headline)&&!/업체비교|예약플랫폼|웨딩박람회|드레스대여|카메라판매/.test(headline))
      return result('event','사진·영상 촬영 스튜디오',photo,shot,find(/예약|촬영/));
    const surf=top(/서핑|서프스쿨|서프샵|서퍼|서프$/);
    const lesson=find(/강습예약|서핑강습|강습커리큘럼|입문강습|강습신청|서핑레슨|체험강습|강습안내/);
    if(surf&&lesson&&surf!==lesson&&find(/강습|렌탈|온라인예약/)&&!/서핑보드판매|쇼핑몰|여행사/.test(headline))
      return result('sports','서핑 강습·체험',surf,lesson,find(/렌탈|온라인예약/));
    const cleaning=find(/청소기업|청소전문업체|전문청소업체/);
    const tasks=find(/입주청소|이사청소|사무실청소/);
    if(cleaning&&tasks&&tasks!==cleaning&&find(/청소서비스|청소견적|온라인문의/)&&!/청소용품|청소기판매|비교|중개/.test(headline))
      return result('interior','입주·건물 청소',cleaning,tasks,find(/온라인문의|상담/));
    const choices:Result[]=[];
    for(const profile of domesticServices){
      const id=top(profile.identity)??home.find(r=>profile.identity.test(r.k)&&
        /법인|사무소|사무실|노무사|변리사|세무사|회계사|관세사|법무사|전문업체|청소전문/.test(r.k));
      if(!id)continue;
      if(!id.top&&top(/노무법인|세무법인|세무회계|세무사|회계법인|특허법인|법무사사무소/) && !top(profile.identity))continue;
      if(!id.top&&(id.k.length>50||/바로가기|링크모음|사이트이동|홈페이지가기/.test(id.k)))continue;
      if(profile.id==='customs_firm'&&!id.top&&!/관세법인|관세사사무소/.test(id.k))continue;
      if(/솔루션|관리프로그램|관리시스템|클라우드|고객관리|전산시스템|세무자동화|플랫폼/.test(headline)&&!id.top)continue;
      if(!id.top&&(!home.some(r=>/구성원|전문가소개|대표인사|서비스소개|대표소개|사무소소개|업무분야|주요업무|상담신청|업무소개/.test(r.k))||
        /학원|법인설립대행|정보포털|공공기관|솔루션|종합관리|플랫폼/.test(headline)))continue;
      if(/법무법인|법률사무소/.test(compact(input.title))&&!/특허법률사무소/.test(compact(input.title)))continue;
      if(profile.id==='registry_office'&&/변호사/.test(headline))continue;
      if(profile.id==='appliance_care'&&top(/종합청소|건물청소|입주청소전문/))continue;
      if(profile.id==='cleaning_service'&&!top(/종합청소|건물청소|입주청소전문/)&&/에어컨(?:완전)?(?:분해)?청소|세탁기청소|포장이사|이삿짐|시설관리|종합관리|청소기판매|청소용품/.test(headline))continue;
      if(profile.id==='moving_service'&&/해외이사|국제이사/.test(headline)){
        const name=compact(input.title);
        if(!/포장이사|가정이사|사무실이사/.test(name)||/해외이사|국제이사|귀국이사/.test(name)||
          !/기업이전|사무실이사|가정이사|보관이사/.test(headline))continue;
      }
      const detail=rows.find(r=>separate(id,r)&&profile.detail.test(r.k)&&!portal.test(r.k));
      const office=home.find(r=>r!==id&&r!==detail&&/상담|견적|문의|사무소|구성원|업무분야|주요업무|방문예약|오시는길|영업시간/.test(r.k));
      if(!detail&&!(office&&id.top&&profile.detail.test(id.k)&&id.k.length>=10))continue;
      const decision=result(profile.category,profile.label,id,detail,office);
      if(decision)choices.push(decision);
    }
    if(choices.length===1)return choices[0];
    if(choices.length>1)return;
    const lawyer=top(/법무법인|법률사무소|전문변호사|변호사사무소/);
    const debtPractice=/회생|파산|채무조정/;
    const broadPractice=root&&/법무법인|법률사무소/.test(compact(input.title))&&!debtPractice.test(compact(input.title))&&
      new Set(headline.match(/민사|형사|이혼|상속|기업법무|행정소송|부동산/g)).size>=3;
    if(lawyer&&(!debtPractice.test(headline)||broadPractice)&&!/전문변리사|특허법률사무소|무료법률구조/.test(headline)){
      const matter=home.find(r=>separate(lawyer,r)&&/법률상담|변호사소개|법률서비스|민사|형사|이혼|상속|부동산소송|기업법무|소송|구성원소개|법률자문/.test(r.k));
      if(matter)return result('legal','법무법인·법률 서비스',lawyer,matter,find(/상담신청|업무분야|변호사소개/));
    }
    const local:[string,RegExp,RegExp][]=[
      ['architecture',/건축사사무소|건축설계사무소/,/건축설계|건축감리|설계감리|건축프로젝트|감리업무/],
      ['photo_studio',/사진관|사진스튜디오|가족사진전문|가족사진촬영|증명사진전문/,/가족사진|프로필사진|증명사진|우정사진|리마인드웨딩|사진촬영|촬영예약|촬영사진/],
      ['counselling',/심리상담센터|상담심리센터|가족상담센터|심리치료센터|심리상담소/,/가족상담|청소년상담|부부상담|심리검사|개인상담|놀이치료|아동상담|성인상담/],
      ['shared_office',/공유오피스|비상주(?:사무실|오피스)|소호사무실/,/독립실|비상주|회의실|임대료|사업자등록|사무실임대|입주문의|지점안내|공유오피스|좌석/],
      ['video_production',/영상제작사|홍보영상제작|영상제작전문/,/기업홍보|홍보영상|홍보물|포트폴리오|제작과정|영상제작|영상견적|촬영편집|영상콘텐츠/],
    ];
    for(const [key,identity,detail]of local){
      if(key==='architecture'&&/학원|시험대비|자격증/.test(headline))continue;
      if(key==='photo_studio'&&/사진영상|영상스튜디오|비디오|영상제작/.test(headline))continue;
      const brand=top(identity),profile=standardServices.find(s=>s.id===key);
      if(!brand||!profile)continue;
      const line=home.find(r=>separate(brand,r)&&detail.test(r.k));
      if(line)return result(profile.category,profile.label,brand,line,find(/예약|문의|상담신청/));
    }
    const rent=top(/렌터카|렌트카/);
    if(rent&&!/비교사이트|플랫폼|가격비교전문|차량판매|리스중개|자동차매매/.test(headline)){
      const detail=home.find(r=>separate(rent,r)&&/렌트이용료|대여반납|렌트요금|대여요금|차량예약|차량검색|실시간예약|대여시간|대여일|대여조건|인수일|반납일|대여약관|예약확인|차량선택/.test(r.k));
      if(detail)return result('automotive','렌터카·차량 대여',rent,detail,find(/이용안내|차량|셔틀/));
    }
  }

  // A machining specialist may also list a safety product for electric vehicles.
  // Only a stated forging process and a separate process description establish this trade.
  const forgingEquipment=/단조기계|단조기판매|프레스판매|단조설비/.test(compact(input.title));
  const forge=top(/알루미늄단조|금속단조|단조정밀가공|열간단조|냉간단조/);
  if(forge&&!offer&&!shop&&/단조/.test(compact(input.title))&&!forgingEquipment){
    const process=home.find(r=>separate(forge,r)&&/단조/.test(r.k)&&/정밀가공|cnc가공|cnc정밀가공|절삭가공/.test(r.k));
    if(process&&find(/생산공정|생산설비|직접생산|자체생산/))
      return result('manufacturing','철강·금속 가공',forge,process,find(/생산공정|생산설비|직접생산|자체생산/));
  }

  // A shopping cart alone proves only a channel. Keep production and sales
  // as separate, quotable facts, bound to the same product family.
  // A price is a sales signal only inside a recognised shop with multiple prices.
  const prices=shop?home.filter(r=>/^\d{3,9}원$/.test(r.k)):[];
  const retail=find(channel)||(makerCatalogue?find(/구매하시면/):undefined)||(prices.length>1?prices[0]:undefined);
  const wholesale=find(supply)||find(combinedTrade);
  // Reject assets, directories and outsourced products even when the text
  // contains both the client industry and manufacturing vocabulary.
  const equipment=top(/(?:중개|연결)(?:플랫폼|서비스)|제조공정관리|유통관리솔루션|생산관리시스템|위탁생산중개|제조사와소비자|공장을연결|제조사연결|제조사중개|제조사모음|제조사를위한|공장중개|로스터기|로스팅기계|로스팅설비|산업용에어커튼|에어커튼전문|전문제조설비|포장기계|공장자동화|장비제조|제조유통(?:업무|관리|시스템|솔루션)|제조유통.{0,8}(?:erp|소프트웨어|솔루션)/);
  const externalOnly=/생산은외주|제조는외주|자체생산하지않|제조는위탁|(?:외부|협력)공장(?:에서|에|이)(?:만|전량)?(?:생산|제조|위탁)|공장직영(?:이아니|이아닙|아님)|(?:자체|자사|생산|제조)?공장(?:이|은|을)?(?:없|보유하지않|없이)|(?:전량|모두)(?:외주|위탁|수입)|(?:위탁|외주)(?:제조|생산)만|직접(?:제조|생산|제작)(?:은|을)?(?:하지않|하지못|하지는않|안함|하지않음)/.test(compact(h+' '+body));
  const productionAllowed=(r:Row)=>(maker.test(r.k)||combinedTrade.test(r.k))&&!/제조유통(?:관리|업무|솔루션|시스템|플랫폼)|제조업체(?:를|의|와|대상)|제조사를위한|제조공장대상|생산설비판매/.test(r.k)&&!/^\[|소비자가|품절|한정수량/.test(r.e.text)&&!/(제조사|제조원|판매자)[:：]|제작후기|주문제작상품|협력공장|입점업체|고객님|구매후기/.test(r.e.text);
  // A maker's explicit statement outranks a generic reference to a plant.
  const production=!externalOnly&&(home.find(r=>/자체공장|직접생산|자체생산|직영공장|공장직영/.test(r.k)&&productionAllowed(r))||
    home.find(productionAllowed));
  const ownRoast=top(/원두납품|로스팅원두/)&&find(/로스팅공장|로스팅시설|로스팅실/)&&find(/원두구매|원두납품/);
  if(!equipment&&production&&(retail||wholesale)&&!(/직수입/.test(headline)&&!/자체공장/.test(production.k))&&!offer&&!/장비설계|자동화솔루션|데이터플랫폼|경영솔루션|수출대행|제조기업을위한|위탁생산|화장품제조전문|odm전문|솔루션전문|소프트웨어개발/.test(headline)&&(!/oem전문/.test(headline)||ownRoast)&&!(/플랫폼/.test(headline)&&!ownRoast&&!top(/제조전문업체|자체공장/))&&!/중개|자재상가|상품비교|생산자모음|국내최대오픈마켓|전국농가|주문중개|해외직구|직수입(?!자체공장|제작)|총판|공장매매|원단도매중개|전문몰모음/.test(headline)){
    const channelRow=(retail&&retail!==production?retail:undefined)||home.find(r=>r!==production&&channel.test(r.k))||home.find(r=>r!==production&&(supply.test(r.k)||combinedTrade.test(r.k)));
    const detail=channelRow||home.find(r=>r!==production&&/제품소개|생산공정|생산시설|제조공정|주문|배송|상품목록|납품|제조|판매|공장소개|생산품목|생산제형|제품정보/.test(r.k));
    // Packaging mentioned as an ancillary service cannot replace the goods being supplied.
    const primary=goods.find(([,re])=>re.test(compact(input.title)));
    const product=primary||goods.find(([,re])=>top(re))||goods.find(([,re])=>re.test(production.k))||
      goods.find(([,re])=>home.filter(r=>re.test(r.k)&&!r.top).length>=2);
    if(product&&detail){
      const [family,re]=product;
      const productRow=top(re)||(re.test(production.k)?production:find(re));
      // Product titles can describe an individual seller or a custom order.
      if(family==='섬유·의류'&&!/직영생산|직접생산|자체공장|자체생산|봉제공장|의류제조|제조부터유통|공장직영|직영공장/.test(production.k))return;
      if(productRow&&(productRow.top||productRow.k.length<90)&&(productRow.top||re.test(production.k)||re.test(detail.k)&&/생산공정|제조설비/.test(production.k)||/공장직영|자체생산|자체공장|직접생산|제품제조|제작공장|제조공장|로스팅/.test(production.k))){
        const realCheckout=find(/장바구니담기|판매가\d|상품목록|주문조회|바로구매|구매하기|결제하기|온라인구매|원두구매|소매가구매/);
        const b2b=!!wholesale&&!realCheckout&&!prices.length&&/도매|납품|공급|기업용|거래처/.test(headline);
        const purchase=!b2b&&!!retail&&(shop||!!find(/자사몰|공식몰|직영몰|^cart[0-9]*$|장바구니|판매가\d|상품목록|쇼핑몰|주문조회|스토어|원두구매|주문하기|구매하기/));
        const out=result(purchase?'ecommerce':'manufacturing',family+' 제조·유통',production,detail,productRow,title);
        if(out)return purchase?{...out,retailItems:[family]}:out;
      }
    }
  }
  if(headless)return;
  if(!offer&&!/고객사례|채용|뉴스|비교|협회|학원|대리점모집/.test(headline)){
    const installation=top(/정보통신공사업체|정보통신공사업등록/);
    const support=home.find(r=>r!==installation&&/전산유지보수|네트워크유지보수|통신설비유지관리/.test(r.k));
    if(installation&&support)return result('business_services','정보통신 공사·전산 유지보수',installation,support);
    const monitors=top(/게이밍모니터|사무용모니터|oled모니터/);
    const series=home.find(r=>r!==monitors&&/울트라uhd|고주사율|ips|oled|게이밍모니터/.test(r.k)&&/모니터|디스플레이/.test(r.k));
    if(monitors&&series&&find(/정품등록|as접수|고객지원|제품등록/)&&!top(/리뷰|대리점|비교|렌탈|조립컴퓨터/))
      return result('manufacturing','디스플레이·조명',monitors,series,find(/정품등록|as접수|고객지원|제품등록/));
    const dairy=find(/beveragemanufacturer|식음료제조기업/);
    const milk=home.find(r=>r!==dairy&&/우유|발효유|두유/.test(r.k)&&/음료|유제품/.test(r.k));
    if(dairy&&milk&&find(/생산공장|자체공장|공장에서/))return result('manufacturing','식품·음료 제품',dairy,milk,find(/생산공장|자체공장|공장에서/));
  }
  // A catalogue can carry the process in its product menu instead of its title.
  // Require distinct equipment families and a company section on the same page.
  if(!offer&&!shop&&find(businessIndex)&&!/대리점|렌탈|중개|플랫폼|중고|판매대행|쇼핑몰/.test(headline)){
    const rotary=find(/로타리포장기|로터리포장기|자동포장기/);
    const liquid=home.find(r=>r!==rotary&&/사면포장기|액상포장기|충진기|용기포장기/.test(r.k));
    if(rotary&&liquid)return result('manufacturing','포장기계·충진 설비',rotary,liquid,find(businessIndex));
    const sun=find(/태양광발전사업|태양광발전설비|태양광설치/);
    const build=home.find(r=>r!==sun&&/발전소시공|태양광발전|태양광설치|태양광시공|태양광구조물/.test(r.k));
    if(sun&&build&&top(/태양광|에너지|신재생/))return result('manufacturing','태양광·신재생에너지 설비',sun,build,title);
  }
  if(/병원(?:전문)?컨설팅|개원컨설팅|메디컬컨설팅/.test(headline))return;
  if(/협회|조합법인/.test(compact(input.title))&&!/홈페이지제작|웹에이전시/.test(compact(input.title)))return;
  // Require a primary claim and a separate matching process or offering.
  // A customer industry or an affiliate listing alone is insufficient.
  if(!offer&&!/가맹본부|쇼핑몰|공식몰|학원|판매대행|고객사|대리점|채용|비교|중개|컨설팅플랫폼|기업집단|지주사/.test(headline)&&
    (find(businessIndex)||top(cred)||top(/주식회사|기계공업|전문기업|제조업체|교정센터|펌프|엔지니어링|조달가구|원목가구|유가공|식품$|식품주식회사/))){
    const hits=new Map<string,Result>();
    for(const [key,claim,technical] of specific){
      if(key==='steel'&&forgingEquipment)continue;
      const primary=top(claim);
      if(!primary||/(?:업체|기업|제조사|공장|전문가)(?:를위한|대상|를대상으로)|고객사|장비중개|취업|교육과정|채용/.test(primary.k))continue;
      if(key==='foodCo'&&/식품기계|식품가공기|식품포장|식품용기|식품검사|식품연구원|식품산업협회|교육|지원센터/.test(headline))continue;
      if(key==='surface'&&/전착도료|전처리제|도금약품/.test(headline))continue;
      if(key==='powerBuild'&&/자재유통|기자재|자재전문|전기자재|공사자재/.test(headline))continue;
      if(key==='software'&&(!root||!find(businessIndex)||/법률|법무법인|구독|요금제|무료체험|saas|의료|클리닉/.test(headline)))continue;
      if(key==='software'&&/보안관제|엔드포인트보안|보안솔루션|정보보안|측정기|교육장비|제조설비|쇼핑몰|태양광|의료기기|채용|의료영상|반도체|보안전문|가상화|백업솔루션/.test(headline))continue;
      const process=home.find(r=>r!==primary&&technical.test(r.k)&&!portal.test(r.k)&&
        !/고객사|솔루션도입사례|발주처|납품처|취업|용역공고|업체소개|비교추천/.test(r.k)&&r.k!==primary.k);
      const profile=companyFields.find(c=>c.key===key);
      if(!process||!profile)continue;
      const match=result(profile.category,profile.label,primary,process,find(businessIndex));
      if(match)hits.set(key,match);
    }
    if(hits.size===1)return hits.values().next().value;
  }
  const businessCatalog=find(/방송설비|프로오디오/)&&find(/전관방송|영상설비|회의용설비/)&&!find(/장바구니|구매하기|판매가[0-9]/);
  if(shop&&!businessCatalog&&!top(/지능형영상보안|반도체전문기업|토크드라이버|너트런너|ai영상분석|(?:인쇄|제작)전문|인쇄소|배지제작|컴퓨터기판|산업용가스/)||/쇼핑몰(?!제작|구축|개발|홈페이지|웹디자인|유지보수|사이트제작)|고객사소개|기업집단|그룹공식|지주회사|그룹홈페이지|대리점|조합법인|교육전문|중개서비스|판매대행|산업동향|채용플랫폼/.test(headline))return;
  const publication=top(/디자인|인쇄|출판/)&&find(/편집디자인|시각디자인|북디자인|소식지디자인/)&&find(/리플렛|브로슈어|보고서|소식지/);
  const operating=find(businessIndex)||top(cred)||publication||top(/실내건축공사|체결공구|밸브|제조업체/);
  if(!operating)return;
  const matches:{score:number;out:Result}[]=[];
  for(const [key,industry,technical]of suppliers){
    if(key==='steel'&&forgingEquipment)continue;
    const product=top(industry)||find(industry);
    if(!product||(!product.top&&!(key==='editorialDesign'&&publication)&&(!find(businessIndex)||product.k.length>74)))continue;
    if(['interiorBuild','inspection','visionSoftware','valve','chip','handTools','data'].includes(key)&&!product.top)continue;
    if(key==='interiorBuild'&&!top(/실내건축|전문업체|전문기업|건설사|건설업|주식회사|법인|등록업체|면허/))continue;
    if(key==='interiorBuild'&&/이사|홈케어|청소대행|인테리어소품|온라인몰|가구전문/.test(headline))continue;
    if(!product.top&&/센서|전방카메라|인식기술|비전시스템|감지하고|교통표지판인식|객체인식|인식하는/.test(product.k))continue;
    if(key==='construction'&&top(/실내건축공사|인테리어전문/)&&!top(/토목|종합건설/))continue;
    if(key==='network'&&top(/지능형영상보안|영상분석솔루션/))continue;
    if(key==='network'&&!top(/네트웍스|네트워크|정보통신|통신장비|통신서비스/))continue;
    if(key==='security'&&!product.top&&!/보안솔루션|보안관제|정보보호컨설팅/.test(product.k))continue;
    if(offer&&!['ad','webProduction'].includes(key))continue;
    if(key==='webProduction'&&/파트너서비스|연결합니다|중개합니다/.test(product.k))continue;
    const fact=rows.find(r=>separate(product,r)&&technical.test(r.k)&&!portal.test(r.k))||
      (['chip','handTools','valve','interiorBuild'].includes(key)&&product.top&&technical.test(product.k)?home.find(r=>separate(product,r)&&
        /제품소개|제조공정|시공실적|사업분야|서비스소개|제품정보|설계시공/.test(r.k)):undefined);
    if(!fact)continue;
    const profile=companyFields.find(p=>p.key===key);
    if(!profile)continue;
    const out=result(profile.category,profile.label,product,fact,operating,title);
    if(out)matches.push({score:Number(product.top)*6+Number(fact.top)*2+
      Math.min(4,home.filter(r=>industry.test(r.k)).length),out});
  }
  matches.sort((a,b)=>b.score-a.score);
  if(matches.length===1||matches.length>1&&matches[0].score>=matches[1].score+3)return matches[0].out;
  return;
}
