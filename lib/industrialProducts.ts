import {companyFields} from './companyFields';
import type {ExtractedWebsiteData} from './extractWebsite';
import type {IndustryDecision,IndustryEvidence} from './industryDecisionSchema';
import {industryDocuments} from './industrySourceScope';
import {isEditorialPage} from './pageRole';
import {sameSite} from './siteIdentity';
import {clinicPlaceIdentity} from './hospitalPlace';
import {classificationText,isExcludedOffering,isSecondarySection,ownBusinessRole} from './websiteIdentity';

type Input=Pick<ExtractedWebsiteData,'url'|'title'|'description'|'bodyText'|'h1'|'h2'> &
  Partial<Pick<ExtractedWebsiteData,'finalUrl'|'collectionNotice'|'communityContext'|'productContext'|'businessDocuments'|'schemaTypes'|'diagnosticSeed'>>;
type Signal={key:string,evidence:IndustryEvidence,primary:boolean};
type Family=[string,RegExp,RegExp];

// First column describes the supplier's deliverable. Second column corroborates
// its use or production process. A customer industry by itself is not a product.
const families:Family[]=[
 ['industrial',/산업용모터|팬모터|냉장고용모터|팬모타|모터제조|감속기제조|bl(?:dc|cd)motors?|gearedmotor|gearmotor|산업용감속기|동력전달장치/,/모터|타이머|실내기|송풍기|motor|냉장고|에어컨|전동기|전자레인지|부품|제조|구동/],
 ['batteryGear',/(?:이차전지|2차전지|배터리|전극|battery).{0,12}(?:믹싱|혼합|제조장비|생산설비|조립장비|검사장비|생산장비|공정장비|조립설비|활성화장비|mixing|equipment)|slurrymixing|전극공정장비|전지믹서/,/배터리|전지|믹서|교반|슬러리|믹싱|전극|장비|설비|mixer|mixing|battery/],
 ['batteryMat',/양극활물질|음극활물질|양극재|음극재|전해질소재|전지용동박|전지박|이차전지소재|2차전지소재|이차전지용분리막|cathodematerial|anodematerial|batteryfoil/,/리튬|전구체|전해액|활물질|전지|분리막|배터리|양극|음극|소재|동박|배터리박|ncm|cathode|anode|lithium|battery/],
 ['chipPart',/반도체.{0,16}부품제조|정밀부품가공|반도체.{0,9}부품가공|반도체부품|반도체세정코팅|반도체.{0,8}정밀세정|반도체.{0,5}소재부품|정밀세정|probecard|프로브카드|cvdsic|siliconcarbide|siccomponent|siliconparts|siliconcomponent|반도체(?:제조)?(?:장비|공정)?용?(?:소모성)?(?:부품|소모품).{0,8}(?:정밀세정|세정|코팅|재생)|반도체공정(?:용)?(?:실리콘|세라믹|흑연)부품|챔버부품|sicring|siliconring|siliconelectrode|focusring|부품정밀세정/,/표면처리|정밀가공|부품제조|실리콘|프로브|전자소재|소재부품|제조|가공|특수가공|반도체|세정|증착|코팅|그래파이트|silicon|parts|semiconductor|graphite|component|ceramic|wafer|mems|probe|반도체|증착|공정부품|식각|코팅|세정|실리콘|파츠|쿼츠|반도체장비|부품|etch|electrode|ceramic|silicon|cleaning|coating|semiconductor|quartz/],
 ['chipTest',/반도체testsolution|반도체testing|반도체test전문|^packaging$|laminatepackage|leadframepackage|flipchippkg|soctest$|waferlevelpackage|cistest$|후공정서비스|패키징서비스|반도체패키징|반도체후공정전문|반도체테스트서비스|반도체테스트전문|osat|semiconductorpackaging|waferbumping|패키징및테스트/,/테스트|패키징|fabless|semiconductor|testservice|testoverview|packagedevelopment|package|flipchip|dditest|soctest|cistest|leadframe|powerictest|반도체|웨이퍼|테스트|후공정|패키지|bumping|wafertest|assembly|packaging|semiconductor|finaltest|flipchip/],
 ['chipgear',/반도체디스플레이장비|디스플레이장비전문|반도체디스플레이제조장비|반도체자동광학검사|반도체검사|디스플레이검사|디스플레이제조|검사장비사업|펠리클|반도체장비제조|디스플레이장비제조|약액중앙공급장치|검사장비분야|반도체테스트장비|테스터장비|검사및수리|검사및측정장비|memorytester|ssdtester|soctester|burnintester|testhandler|oledsystem|sputteringsystem|plasmacleaning|waferhandler|waferchiphandler|pellicle|^ccss$|(?:반도체|디스플레이|oled|lcd|웨이퍼|기판|패널).{0,15}(?:검사기|검사장비|검사설비|증착|식각장비|공정장비|제조장비|테스트장비|제조설비|생산장비|검사시스템|용장비|세정장비|이송장비|진공장비|장비부품|메탈마스크)|반도체장비|반도체제조용|디스플레이장비|건식식각기|유기증착기|웨이퍼검사|반도체테스터|번인소터|metalmask|dryetcher|burninsorter|semiconductorequipment|waferinspection|displayequipment|oleddeposition/,/display|장비전문|장치|장비|화학약품|검사|수리|설비|설계|테스터|반도체|전자소재|필름|증착|프레임|handler|tester|burnin|aoi|ccss|oled|pellicle|tcu|검사기|반도체|디스플레이|웨이퍼|기판|검사|레이저|본딩|박막|증착|플라즈마|장비|장치|공정|패널|식각|세정|evaporation|wafer|display|tester|semiconductor|oled|lcd|vacuum|inspection|equipment/],
 ['chip',/motionasic|모션제어전용칩|비전반도체|visionsemiconductor|automotivesemiconductor|반도체팹리스|모션제어칩|시스템온칩|edgeaichip|반도체솔루션|motioncontrolchip|팹리스|시스템반도체|전력반도체|반도체소자|메모리반도체|비메모리반도체|반도체설계|통신칩|제어칩|반도체칩|차량용반도체|구동칩|드라이버ic|구동ic|이미지센서칩|fabless|displaydriveric|touchcontroller|ssdcontroller|integratedcircuit|semiconductordesign|analogic|dram|powersemiconductor|lpddr|microcontroller/,/모션|motion|제어모듈|임베디드|반도체|제어기|모션제어|automotive|vision|semiconductor|chip|processor|system|반도체|센서|회로|다이오드|트랜지스터|저전력|메모리|컨트롤러|칩|웨이퍼|아날로그|칩셋|통합칩|설계|semiconductor|memory|flash|nand|soc|driveric|asic|poweric|mosfet|controller|chipset|chipdesign|embedded|ddr|dram|fabless|ssd/],
 ['electronic',/pcb.{0,10}(?:기판|실장|부품)|실장부품|전자부품제조|모바일디스플레이부품|실장전문|인쇄회로기판|flexibleprintedcircuit|smtassy|메모리사업|인쇄회로기판전문|모바일용부품|페라이트코어|자성부품|기판제조|전자회로|메모리모듈|연성회로기판|인쇄회로(?:기)?판|인쇄배선판|회로기판|전자부품|휴대폰부품|스마트폰부품|모바일부품|메모리모듈|카메라모듈|수동소자|칩인덕터|칩저항|전장용부품|printedcircuitboard|flexiblepcb|fpcb|pcbassembly|pcba|memorymodule|electroniccomponents|cameramodule|multilayerpcb|^pcb$/, /기판|회로|패키지|전자|부품|실장|모듈|연성|소자|적층|콘덴서|배선|커넥터|휴대폰|휴대전화|스마트폰|전장|pcb|module|smt|substrate|board|component|connector|memory|electronic/],
 ['materials',/퍼스널케어소재|계면활성제|반도체재료사업|디스플레이재료사업|합성diamond|공구용소재|초고경도공구소재|인조다이아몬드|이산화티타늄생산|전자재료|전자케미컬|프로세스케미컬|화인케미컬|산업용가스|반도체용특수가스|특수가스|정밀화학소재|공업용다이아몬드|합성다이아몬드|산업용다이아몬드|촉매원료|탈질촉매|scr촉매|이산화티타늄|decofilm|raregas|industrialdiamond|functionalfilm|specialtygas|반도체소재|반도체재료|전자재료|디스플레이소재|전자소재|반도체용화학|전자화학|정밀화학|기능성필름|보호필름|전자파차폐|합성수지|고분자소재|기능성소재|산업용소재|화학소재|화학제품|페인트|분체도료|이산화티타늄|첨가제|공업용도료|편광필름|화장품원료|바이오소재|oled소재|광학필름|포토레지스트|electronicmaterials|functionalfilm|specialtychemicals|polymeradditives|photoresist|processchemicals|semiconductormaterials|chemicalproducts/,/원료|제형|재료사업|화학|퍼스널케어|다이아몬드|공구소재|소재기업|합성|다이아|grit|산화티타늄|촉매|반도체|특수가스|희귀가스|보호필름|재료|혼합가스|공업용|산업용|다이아몬드|raregas|mixturegas|puregas|deco|film|converting|diamond|catalyst|반도체|첨단소재|도료|도장|촉매|수지|필름|고분자|화학|합성|폴리머|코팅|가공|테이프|시약|현상액|디스플레이|화합물|원료|안료|수성|절연|산화|기능성|용제|실리콘|플라스틱|소재|oled|lcd|film|polymer|chemical|material|coating|resin|adhesive|paint/],
 ['steel',/인발강관|정밀강관|인발파이프|인발튜브|냉간인발|냉간압연|인발제조|precisionsteeltube|colddrawntube|공구강|금형강|압연강재|냉간압조|스틸제품|특수강|스테인리스|스테인레스|열연강판|냉연강판|강관제조|철강재|선재가공|철근생산|후판제조|철강제품|철강전문|stainlesssteel|specialsteel|coldrolledsteel|steelpipe/,/파이프|강관|인발|소성가공|열처리|자동차부품|철강|선재|튜브|조관|tube|공구강|금형강|철강재|고속도강|합금공구강|철강|봉강|탄소강|단조|합금강|열연|냉연|강판|열처리|도금|절단|압연|강관|형강|스테인|합금|steel|alloy|plate|wire|coil/],
 ['autoParts',/파워트레인|드라이브트레인|클러치키트|자동차엔진|샤시부품|엔진부품|자동차초경량|foamhrest|seatframe|automotiveseats|자동차엔진|자동차산업의미래|자동차시트|샤시부품|자동차초경량화|시트프레임|변속기부품|구동계부품|clutch|dualclutch|flywheel|automotiveseat|seatframe|자동차(?:용)?(?:신품)?부품|차량용부품|자동차전장|브레이크패드|자동차램프|자동차조명|섀시부품|구동부품|자동차시트|피스톤링|자동차전동화|차량용램프|자동차내장재|조향장치|자동차공조|automotiveparts|autoparts|automotivecomponents|automotivelighting|brakepads|clutchdisc|powertrain|chassisparts|pistonring/,/엔진파트|클러치|오토모티브|ev부품|엔진부품|경량화부품|^seat$|시트|헤드레스트|hrest|샤시|자동차|알루미늄|오토모티브|변속기|전기차|auto|seat|모빌리티|하이브리드|전동화|차체|시트|변속|공조|전장|조향|엔진|헤드램프|제동|차량|베어링|서스펜션|자동차|전기차|기어|구동|모터|마찰재|냉각|알루미늄|브레이크|automotive|chassis|engine|powertrain|clutch|brake|vehicle|flywheel|lighting|drivetrain/],
 ['marine',/조선특수소재|조선기자재|선박서비스|선박용엔진|해양구조물|선박관련|선박부품|선박수리|선박생애주기|marinesolutions|선박용|조선기자재|선박기자재|선박엔진|선박개조|조선해양|선박유지보수|선박관리|marineengine|shipbuilding|marinesolution|shiprepair/,/조선|선박|엔진|해양|선박용|자원|특수소재|에너지|철강|해운|선박|조선|해양|해운|크레인|엔진|선박부품|선박관리|선체|기자재|추진|조선소|marine|offshore|vessel|propulsion|ship/],
 ['flight',/항공우주|항공기부품|항공기구조물|인공위성|위성시스템|항공기정비|aerospace|aircraftparts|satellitesystem|satelliteimagery/,/위성|항공|우주|발사체|지상국|항공기|비행|구조물|aircraft|spacecraft|satellite|aviation|airframe|aerospace/],
 ['power',/철구조사업|철탑제조|steeltower|solarmonitoringsystem|전력설비|신재생에너지설비|전력인프라|스마트미터|ami솔루션|송전탑|철탑사업|철구조물사업|smartmetering|cloudami|windpower|renewablepower|송전철탑|변압기|배전반|송배전|전력변환장치|태양광모듈|태양전지|풍력발전|스마트그리드|지능형검침|전력기기|태양광발전|계량인프라|windtower|windturbine|photovoltaic|solarmodule|solarcell|smartmeter|powertransformer|powerconversion/,/에너지사업|플랜트사업|powerplant|renewableenergy|풍력사업|ami|전력|태양광|발전|철탑|에너지|전기|smartgrid|renewable|energy|metering|tower|전력|전기기기|변전|전선|송전|배전|차단기|전원|변압|변환|태양광|전지|모듈|발전|신재생|검침|에너지|풍력|인버터|수배전|power|inverter|solar|module|renewable|energy|wind/],
 ['homeTech',/스마트홈|가정자동화|비디오폰|도어폰|월패드|비디오인터폰|홈네트워크기기|홈기기제조|wallpad|videophone|smarthomeiot/,/공동현관|도어락|인터폰|홈네트워크|월패드|홈iot|비디오폰|출입통제|홈기기제조|스마트홈|doorphone|videophone|interphone|intercom|wallpad|smarthome/],
 ['fire',/스프링클러|소화설비|소방기기|소방설비|소방제품|화재감지기|자동소화장치|sprinkler|fireprotection|firefighting/,/소방|소화|방재|감지기|경보|화재|밸브|살수|fire|sprinkler|valve/],
 ['build',/가설재|거푸집|알루미늄폼|시스템동바리|알루미늄창호|알폼|알루미늄창호|알미늄창호|창호사업|창호제품|거푸집시스템|데크플레이트|단열재|창호전문|건축자재|건축용패널|건축내장재|건축외장재|건축자재전문|deckplate|buildingmaterials/,/가설|알루미늄|알미늄|건설|거푸집|파이프|시공|단열|내화|시공|외장재|시멘트|바닥재|슬래브|철골|구조재|창호|건축|데크|construction|panel|building/],
 ['enterprise',/배관및공조|건축기계설비|공조닥트|덕트제조|플랜트설비|공조덕트|배관공사|설비전문건설|기계설비공사|공조설비공사|건축설비|클린룸시공|설비공사|플랜트시공|기계설비전문|mechanicalconstruction/,/플랜트|건설|공조|설비|닥트|덕트|기계|사업분야|전문공사|공사|기계설비|배관|공조|소방|시공|건축|플랜트|클린룸|설비|engineering|construction/],
 ['construction',/토목전문건설|토목전문기업|토목전문공사|토공사업|건설$|토목건축공사|주택건설|시공실적|주택분양|토목분야|토목공사|건축공사|종합건설|건설산업|토목사업|주택사업|토목건축|토목건설|civilengineering|generalconstruction/,/해외공사|공사실적|진행중인공사|완료공사|시공|토목|건축|주택|시공실적|시공능력|분양정보|공사현장|건축|토목|시공|건설|주택|아파트|플랜트|정비사업|교량|터널|도로|건축물|주거|construction|housing|infrastructure/],
 ['automation',/웨어러블로봇|보행보조로봇|재활로봇|로봇시스템|웨어러블로보틱스|roboticsdivision|wearablerobot|산업용로봇|협동로봇|갠트리로봇|로봇솔루션|검사자동화|스마트팩토리|공장자동화|스마트공장|로봇자동화|물류자동화|비전검사|스마트제조|설비자동화|machinevision|smartfactory|automationequipment|industrialrobot|factoryautomation/,/로보틱스|웨어러블|로봇|자동화|robotics|rehabilitation|스마트팩토리|자동화|로봇|비전|제조|생산관리|조립|검사|무인|물류|공정|제어|생산설비|산업용|모션|robot|machinevision|smartfactory|automation|mes솔루션|manufacturing/],
 ['sensor',/3d검사계측|3dspiaoi|주사전자현미경|scanningelectronmicroscop|전자현미경제조|force.{0,7}torque|fttechnology|radarsensor|sensor.{0,12}intelligentcontrol|ftsensor|이미징레이다|이미징레이더|레이더센서|레이더디텍터|토크센서|힘센서|토크측정|산업용센서|온도센서|압력센서|정밀측정기|계측기전문|radardetector|imagingradar|torquesensor|forcesensor|lidarsensor|measuringsystem/,/3dspi|3daoi|정밀검사|검사계측|xray|microscop|manufacturer|전자현미경|scanning|sensor|sensors|force|robot|fttechnology|torque|precision|센서|센싱|레이더|레이다|측정|계측|감지|검출|토크|정밀|계측기|radar|sensor|sensing|torque|measurement/],
 ['machines',/잉크젯프린터|잉크젯프린팅|ehdprinting|inkjetprint|industrialprinter|ehdcoating|산업기계|산업용잉크젯|건설기계|유압브레이커|특장장비|유압기기|공작기계|건설중장비|유압장비|hydraulicbreaker|machinetools|constructionmachinery|industrialmachinery/,/inkjet|printing|printer|coating|printhead|manufacturing|산업용|정밀|프린터|프린팅|중장비|어태치먼트|부품|플랜트|설비|기계|유압|크레인|지게차|굴착기|장치|자동화|excavator|attachment|equipment|machinery|hydraulic/],
 ['medAI',/의료ai소프트웨어|의료영상ai|ai의료영상|영상판독보조|aimedicalimaging|medicalimagingsolution|영상진단보조|의료영상분석|의료인공지능|의료ai|인공지능진단|ai영상진단|ai의료|진단보조소프트웨어|의료영상솔루션|medicalimagingai|medicalai|aidrivenmedical|aipoweredmedical|aihealthcare|aibasedmedical/,/인공지능|의료|질환|폐결절|폐기종|임상|의료기기|영상진단|의료진|ct기반|환자|영상분석|의료영상|clinical|영상분석|의료영상|판독|진단|영상의학|의료|인공지능|방사선|인허가|의료기기|imaging|radiology|diagnosis|detection|medical|clinical/],
 ['healthIT',/의료정보플랫폼|전자의무기록|의료정보시스템|병원정보시스템|약국플랫폼|약국통합|의료정보솔루션|의료it|hospitalinformationsystem|healthcareit|electronichealthrecord/,/의료정보|병원|의료|진료정보|환자관리|약국|처방|약사|시스템구축|솔루션|플랫폼|클라우드|hospital|emr|ehr|healthcare/],
 ['dentalGear',/치과임플란트|치과용임플란트|치과의료기기|덴탈임플란트|덴탈솔루션|치과용|치과재료|치과장비|치과기자재|치과기기|dentalimplant|dentalmaterial|dentaldevice|dentalequipment/,/임플란트|수술등|치과|치과용|의료기기|치과재료|implant|dental|임플란트|의료기기|수술키트|교정장치|구강스캐너|픽스처|디지털덴티스트리|implant|abutment|surgicalkit|dental|fixture/],
 ['devices',/피부미용레이저|의료용레이저|피부과용레이저|spinalimplant|orthopedicimplant|medtechcorp|monopolarrfdevice|고주파의료기기|혈관색전|지혈시스템|hemostasis|embolizationdevice|의료용스텐트|고분자치료재|의료용치료재|내시경용|암정밀의료|액체생검|암진단|정밀진단|혈액기반진단|비침습진단|고강도집속초음파|미용의료기기|지혈재|색전치료|hemostasissystem|embolicagents|ultrasounddevice|medicalaesthetics|aestheticdevice|liquidbiopsy|medicalequipment|의료기기|의료장비|의료용기기|의료용장비|의료영상기기|의료용레이저|인공관절|인공고관절|정형외과용|스텐트|의료용품|진단기기|의료기구|체외진단|진단키트|체외충격파|자동심장충격기|조직수복용|생체신호|창상피복재|창상치료|상처치료제|환자감시장치|혈당측정기|골밀도|생체전극|분자진단|진단시약|자기장치료기|검사장비전문|medicaldevices?|medicalequipment|diagnostic(s|system|kit)|patientmonitor|fetalmonitor|orthopedic|woundcare|cellcounter|invitrodiagnos|medicalaesthetic|xraygrid|laserdevice|cellimaging|laboratoryinstrument/,/aesthetic|medical|dermatology|spine|trauma|sportsmedicine|medicaldevice|생체재료|히알루론산|필러|aesthetics|clinical|medical|technology|치료재|내시경|임상|검진|임상서비스|검사|환자|실험|치료|혈관|내시경|고분자|생체|진단|장비|바이오|상용화|clinical|hemostasis|embolic|endoscop|technology|dermatolog|researchanddevelopment|의료|진단|측정기|레이저|치료기|의료용|의약외품|수술|창상|드레싱|상처|생체|혈액|절개|충격기|병원용|임신|배란|테스트기|시약|골밀도|환자|정형외과|센서|마취|검사|바이오|진단|medical|aesthetic|analy[sz]er|diagnos|imaging|cellcount|biotech|laboratory|device|healthcare|clinical|laser|surgical|orthopedic|medicalsystem|monitoring|rapidtest|immunoassay|reagent|instrument|wound/],
 ['research',/임상개발서비스|임상시험수탁|의약품위탁연구|약물평가|임상시험대행|croservices?|clinicaldevelopment|ai.{0,16}신약개발|인공지능.{0,12}(?:의약개발|치료제발굴)|슈퍼컴퓨팅.{0,18}신약|임상시험수탁|임상시험대행|임상시험서비스|비임상시험|신약개발플랫폼|ai신약|인공지능신약|신약개발서비스|약효평가|바이오연구서비스|연구용시약|세포배양플랫폼|contractresearch|drugdiscoveryplatform|clinicalresearchorganization|^cro$|cro서비스|임상cro|세포분석서비스/,/임상|임상시험|의약|바이오|신약|연구|cro|clinical|research|development|drug|전임상|임상|신약|연구개발|연구센터|세포|효능평가|인공지능|의약품|시험|연구소|독성|약물|질환|임상시험|drugdiscovery|clinical|therapeutic|research|cro|platform|oncology|pipeline/],
 ['pharma',/재생치료제|재생의약품|재생의료|오가노이드치료제|regenerativemedicine|항암세포치료제|항암면역세포치료|신약연구개발|희귀질환치료제|치료제개발|면역세포치료|항암신약|유전자치료제|항암세포치료|제약(?:회사|기업|산업|주식회사|$)|제약바이오|약품주식회사|약품$|일반의약품|전문의약품|의약품(?:제조|개발|검색|생산|정보)|원료의약품|신약개발|항암제|항체치료제|세포치료제|항체의약품|항암치료제|면역항암|바이오의약품|동물용의약품|개량신약|합성신약|혁신신약|세포유전자치료|방사성의약품|백신개발|면역치료제|치료제개발|제약전문|pharmaceutical|drugdevelopment|drugdiscovery|immunotherapy|celltherapy|cartcell|antibodydrug|therapeutics|biopharma|noveltherap|biologics|pharmaco/,/재생의학|줄기세포|치료|organoid|regenerative|항암|바이오|치료|연구개발|면역|세포|제약|의약품|제약|약품|의약|파이프라인|치료제|신약|혁신신약|임상시험|세포치료|항체|면역항암|연구개발|바이오|제제|생산시설|제품정보|제품검색|의약품|연구소|임상|신물질|항암|단백질|항생제|약물|pipeline|clinical|cancer|oncology|therap|disease|biotech|antibod|pharma|medicine|drug|treatment|biologics/],
 ['healthCo',/의약품.{0,8}(?:유통|물류|도매)|전문의약품온라인|의약품유통|의약품도매|의약품공급|의약품이커머스|의약품물류|의료기기유통|의료기기도매/,/의약품|약국|제약사|약사|유통|공급|병원|배송|병원|약국|의약|유통|배송|공급|온라인몰|물류|플랫폼|의료기기/],
 ['contractCare',/뷰티odm|화장품연구개발및제조|화장품제조$|화장품위탁|화장품제조생산|코스메틱odm|화장품연구개발생산|화장품oem|화장품.{0,20}(?:oem|odm|위탁생산|위탁제조|수탁제조|연구개발생산)|(?:oem|odm).{0,14}화장품|cosmetic.{0,20}(?:oem|odm|contractmanufactur)|cosmeticscontract|beautyodm/,/화장품|개발상담|제조생산|신제형|개발품목|기술개발|odm|제형|생산|개발문의|뷰티|연구원|기능성원료|제조|제조|화장품|뷰티|생산|제형|연구소|제품개발|브랜드개발|스킨케어|색조|립메이크업|odm|oem|cosmetic|skincare|production|innovation|formulation|makeup/],
 ['cosmetics',/화장품제조|화장품전문|색조화장품|화장품사업|화장품기업|뷰티기업|헤어코스메틱|헤어케어|염모제|cosmeticsmanufacturer|cosmeticscompany|colorcosmetic/,/뷰티|스킨케어|화장품|메이크업|헤어|염모|기초화장|색조|브랜드|cosmetic|skincare|beauty|makeup/],
 ['security',/파일보안|이메일보안|문서보안|악성코드탐지|악성코드분석|콘텐츠보안|정보보호솔루션|보안솔루션|보안관제|정보보안|정보보호전문|사이버보안|엔드포인트보안|네트워크접근제어|망연계|네트워크보안|cybersecurity|informationsecurity|endpointsecurity|networksecurity/,/악성|위협|무해화|보안|접근제어|정보보호|관제|위협|취약점|정보유출방지|망분리|침해대응|솔루션|endpoint|security|networkaccesscontrol|threat|zerotrust/],
 ['traffic',/하이패스단말기|통행요금|교통시스템|철도신호제어|교통정보시스템|철도신호|열차제어|통행료수납|요금징수시스템|교통관리시스템|지능형교통|교통관제|trafficsystem|trafficsignal|railwaysignalling/,/지능형|철도|단말기|its|하이패스|hipass|철도관제|철도|신호제어|도로|교통|열차|하이패스|수납시스템|관제|요금징수|railway|traffic/],
 ['network',/인터넷통신장비|통신장비|인터넷통신장비|네트워크사업|네트워크인프라|광네트워크|ftth|5g통신|이동통신중계기|이동통신용|통신장비|네트워크장비|광전송장비|무선통신장비|통신솔루션|통신인프라|이동통신장비|셋톱박스|무선중계기|rf중계기|통신용안테나|rf안테나|telecomequipment|settopbox|networkequipment|broadbandsolution|mobilitynetwork|5grepeater|opticalnetwork|wcdma|networksolution/,/ftth|네트워크사업|광통신|통신|기가인터넷|유무선|네트워크|이더넷|ftth|switch|wifi|통신|유무선|안테나|스위치|광전송|중계기|브로드밴드|셋톱박스|네트워크|라우터|5g|wireless|network|telecom|repeater|broadband|antenna|wifi|wibro|5gnr|ethernet|optical/],
 ['software',/오피스문서|오피스클라우드|문서작성소프트웨어|문서편집기|오피스소프트웨어|오피스sdk|소프트웨어기업|비즈니스룰|데이터분석솔루션|비즈니스자동화|디지털전환솔루션|decisionmanagement|businessrule|lowcode|digitaltransformation|softwarecompany|소프트웨어(?:개발|전문|검증|테스트|공급)|기업용소프트웨어|업무시스템|경영관리솔루션|업무자동화|시스템통합|it서비스|it솔루션|로우코드|개발플랫폼|공급망관리|소프트웨어플랫폼|이커머스플랫폼|모바일플랫폼|enterprise(?:software|solution)|softwaretesting|softwaredevelopment|lowcode|itsolutions|itservices|supplychainmanagement/,/문서|오피스|소프트웨어|업무생산성|자료관리|소프트웨어|시스템|it서비스|솔루션|digital|software|solution|automation|소프트웨어|시스템|서비스|솔루션|업무|자동화|디지털전환|구축|플랫폼|클라우드|기업용|검증|개발|공급망|모바일|platform|software|solution|technology|enterprise|saas|cloud/],
 ['industryIT',/aivoicegenerator|음성합성|텍스트음성변환|texttospeech|대화형ai|대화형인공지능|인공지능상담|음성봇|ai컨택센터|aicc|conversationalai|ai음성|빅데이터분석|데이터품질|데이터컨설팅|데이터분석플랫폼|인공지능솔루션|영상인식|음성인식|얼굴인식|안면인식|컴퓨터비전|인공지능플랫폼|ai솔루션|aisolutions|speechrecognition|facerecognition|facialrecognition|computervision|dataanalytics/,/ai|voice|음성|speech|상담|인공지능|플랫폼|solution|chatbot|서비스|콜센터|음성|데이터|분석|인공지능|기계학습|딥러닝|자율주행|인식|학습모델|솔루션|알고리즘|인공지능|recognition|machinelearning|data|artificialintelligence|deeplearning|vision|autonomous|perception/],
 ['payments',/결제대행|전자결제|간편결제|간편현금결제|모바일결제|가상계좌|휴대폰결제|결제솔루션|결제서비스|선불결제|결제인프라|전자화폐|paymentgateway|paymentservice|paymentsolution/,/정산|가맹점|결제|계좌|금융|핀테크|송금|카드|상점관리|payment|merchant|fintech/],
 ['games',/러닝게임|액션게임|캐주얼게임|모바일rpg|게임퍼블리셔|게임전문|모바일게임|게임콘텐츠|게임포털|온라인게임|게임소개|게임사$|게임정보|신작게임|게임라인업|게임개발사|^game$|gamebusiness|게임개발|모바일게임|게임제작|게임퍼블리싱|게임서비스|게임사업|글로벌게임|게임회사|게임전문|게임포털|gamepublisher|gamedeveloper|gamecompany|gamestudio|gamepublishing|mobilegame|ourgames|^games$/, /게임|퍼블리싱|출시작|출시예정작|라인업|모바일|pc게임|플레이|game|publishing|studio|mobile|steam|console/],
 ['book',/웹툰|웹소설|디지털만화|전자책플랫폼|웹코믹/,/만화|웹툰|웹소설|작가|회차|연재|신작|완결|작품|소설|기다리면무료/],
 ['mediaCast',/라이브스트리밍기반|방송서비스솔루션|콘텐츠보호|디지털방송솔루션|방송미디어솔루션|동영상전문플랫폼|방송콘텐츠유통|tv와라디오프로그램|실시간방송서비스|인터넷방송플랫폼/,/방송|라이브스트리밍|미디어|엔터테인먼트|진위검증|서비스전문기업|솔루션|동영상|콘텐츠|라디오|방송|디지털|스트리밍|프로그램/],
 ['shopCo',/전자제품전문점|가전양판점|가전전문점|종합전자전문업체|가전유통전문/,/매장찾기|온라인몰|오프라인매장|매장상담/],
 ['media',/애니메이션|애니메이션스튜디오|캐릭터ip|캐릭터라이선스|3danimation|animationcontent|애니메이션제작|애니메이션ip|드라마제작|영화제작|영화배급|방송콘텐츠제작|드라마사업|영상제작사|드라마프로덕션|animationstudio|animationproduction|dramaproduction/,/콘텐츠|캐릭터|라이선스|방송|제작|엔터테인먼트|animation|licensing|content|방송|제작|드라마|애니메이션|영화|작품|콘텐츠|애니메이션|미디어|content|animation|production|studio/],
 ['educationCo',/교육출판|디지털교과서|초등교과서|중등교과서|학습지|에듀테크|학습콘텐츠|교육콘텐츠|edutech|edtech/,/교과서|학습|교육|출판|초등|중등|고등|교재|문제집|스마트교육|학교|교육자료|textbook/],
 ['powerPlant',/공랭식열교환기|폐열회수보일러|복합화력발전설비|발전플랜트기자재|aircooledheatexchanger/,/열교환|플랜트|폐열회수|드라이쿨러|복수기|발전기자재|heattransfer|condenser/],
 ['valve',/배관용밸브|산업용밸브|고순도배관|반도체용밸브|파이프피팅|튜브피팅|weldfitting|metalsealfitting|tubefitting|pipefitting|tubepipefitting/,/배관|튜브|피팅|밸브|금속|파이프|pipe|tube|valve|sealfitting|fitting/],
 ['optics',/광통신용|ld모듈|광학통신용|광통신패키지|광통신부품|광트랜시버|광통신용|광학부품|opticaltransceiver|opticalcomponent|rfpackage|광모듈/,/초고주파|rf패키지|통신|광통신|모듈|방열소재|광통신|광학|트랜시버|통신부품|패키지|광케이블|optoelectronic|optical|package|transceiver|module/],
 ['videoTech',/aicctv|cctv영상관제|지능형cctv|영상관제솔루션|인테리어카메라|영상저장장치|지능형영상관제|영상저장|지능형영상보안|ai카메라|보안용카메라|ipcameras?|ipcamera|networkvideorecorder|영상저장장치|영상보안|보안카메라|네트워크카메라|차량용블랙박스|블랙박스|영상감시|videosurveillance|dashcam|networkcamera/,/영상처리|영상분석|카메라|영상관제|내비게이션|운전자보조|헤드업디스플레이|카메라|자동차|dms|cctv|카메라|차량|영상|감시|카메라|모니터링|차량용|내비게이션|cctv|adas|dvr|nvr|security|camera|video/],
 ['cell',/축전지|산업용전지|연축전지|자동차용배터리|배터리팩|전지제조|에너지저장장치|leadacidbattery|automotivebattery/,/이차전지|배터리|전원|전지|자동차|리튬|battery|industrial|automotive|energy/],
 ['cargo',/해상운송|해상물류|해운물류|항공운송|물류서비스|해운업|해운사업|화물운송|종합물류|국제물류|shippingservice|logisticscompany|oceanfreight/,/택배|물류|컨테이너|화물|해상|운송|국제운송|물류센터|해운|선대|항만|벌크|logistics|shipping|cargo|vessel/],
 ['finance',/벤처투자|벤처캐피탈|투자조합운용|venturecapital|증권주식회사|증권$|온라인증권|주식거래|국내주식|해외주식|증권계좌|자산운용사|증권사|주식매매/,/누적펀드|펀드결성|기업에투자|투자기업|펀드운용|투자철학|결성총액|결성액|fundraising|국내주식|해외주식|금융상품|채권|연금|펀드|국내선물|금융투자|자산관리|계좌개설|파생상품/],
 ['credit',/금융데이터제공|펀드평가|인덱스산출|지수데이터|펀드정보|금융데이터|금융솔루션|인덱스사업|금융정보|지수산출|펀드평가|금융정보서비스|기업신용평가|금융데이터|신용정보서비스|신용평가회사|금융정보제공/,/주가|지수|증권정보|데이터|펀드분석|리서치|펀드|정보제공|데이터|수익률|분석|금융|증권정보|index|리포트|지수|평가|데이터|기업정보|금융정보|신용정보|금융상품|펀드|리서치|채권/],
 ['ad',/광고대행사|디지털광고대행|검색광고대행|퍼포먼스마케팅|디지털마케팅전문|digitalmarketingagency/,/광고운영|검색광고|온라인광고|매체운영|광고주|마케팅|광고대행|캠페인|광고매체|콘텐츠제작/],
 ['experience',/xr게임|xr교육|xr훈련|실감형교육|vr교육|가상융합|vr게임|시각특수효과|특수시각효과|실감형콘텐츠|실감콘텐츠|xr콘텐츠|가상현실콘텐츠|실감미디어|virtualreality|visualeffects|vfx/,/게임|컨버전스|스튜디오|메타버스|개발|교육|xr|영화|드라마|애니메이션|실감|콘텐츠|시각효과|메타버스|훈련|가상현실|제작|게임|vfx|xr|production|virtual|studio|film/],
 ['specialFood',/건강식품.{0,9}생산|프로바이오틱스전문기업|프로바이오틱스.{0,16}odm|건강기능식품|건기식전문|건강기능식품연구|프로바이오틱스제품|건강기능식품(?:제조|개발|전문|생산)|건강기능식품기업|프로바이오틱스전문|건기식제조|건강기능식품사업/,/마이크로바이옴|마이크로바이옴|균주|건강|유산균|개별인정형|건강기능식품|연구|원료|원료|균주|유산균|기능성|식품|프로바이오틱스|연구소|제품소개|제품정보|자체생산|제조시설|건기식/],
 ['furnish',/(?:테이블|식탁)(?:및|과|와)?의자(?:제조|제작)|유아가구전문|아동가구전문|유아가구|주방가구|인테리어가구|거실가구|사무용가구|가구제조|가구전문/,/원목테이블|원목식탁|거실가구|놀이방매트|아기침대|베이비룸|매트|유아|싱크대|침대|수납|책상|옷장|소파|인테리어|침실|거실|가구/],
 ['display',/산업용모니터|전자칠판|산업용디스플레이|의료용모니터|차량용디스플레이|industrialmonitor|industrialdisplay|automotivedisplay/,/모니터|패널|전장|디스플레이|디지털사이니지|lcd|oled|monitor|display/],
 ['paper',/골판지|카톤팩|종이팩|제지산업|제지회사|포장용지|판지제조|종이용기|paperpackaging/,/제지|종이|포장|원지|생산설비|유제품|카톤|살균팩|골판지|포장재|carton|paper/],
 ['hvac',/항온항습기|초정밀온습도|stockerffu|temperaturehumiditycontrol|온습도제어|항온항습|냉난방공조|산업용냉동기|공조장비|공기조화기|hvacsystem/,/^tcu$|^thc$|ffu|chiller|cleanmodule|청정|제어|온도|습도|공조|항온|칠러|공기조화|냉동|열교환|장비|chiller|airconditioning/],
];

const corporate=/회사소개|회사개요|기업소개|기업개요|사업영역|사업분야|사업소개|주식회사|투자정보|지속가능경영|기업지배구조|사업보고서|전문기업|제조기업|연구개발|연구소|공시정보|재무정보|기업정보|제조업체|^ir$|^사업분야$|^사업영역$|^주요사업$|^기업$|^기업연혁$|생산시설|사업자정보|기술정보|개발전문|연구분야|사업개요|연구소|^회사$|^rd$|^투자$|^corporate$|^whoweare$|^about$|^leadership$|^investors?$|^history$|aboutus|companyprofile|companyoverview|^company$|corporation|ourbusiness|investorrelations|businessarea|corporate|manufactur|researchanddevelopment|^ceo/;
const catalog=/제품소개|제품정보|제품안내|제품군|제품현황|주요제품|제품검색|제품문의|솔루션소개|사업소개|사업영역|사업분야|기술소개|서비스소개|파이프라인|보유기술|제품개발|생산제품|사업부|주요사업|장비소개|제품서비스|사업부문|^제품$|^솔루션$|^사업$|^game$|^games$|^businessarea$|^technology$|^개발품목$|^사업분야$|제품및서비스|^서비스$|^사업$|^products?$|^solutions?$|ourproducts|ourservices|^technology$|^business$|^pipeline$|기술개발/;
const activity=/제조|생산|개발|공급|연구|기술|사업|전문|선도|공정|장비|제공|솔루션|서비스|제품|공장|플랫폼|기업|산업|전문업체|생산설비|세정|투자정보|manufactur|develop|supplier|provider|specializ|design|technology|solutions?|products?|company|industr|leader/;
const blocked=/사이트점검|공사중|요청하신페이지|접근제한|접속차단|도메인판매|고객사례|시공사례|대리점찾기|납품실적|납품사례|구축사례|채용공고|투자추천|종목분석|비교추천|사용후기|산업뉴스|판매점|대리판매|공식대리점|공식총판|공식몰|인터넷신문|학원|진료예약|의료진소개|의료법인|(?:종합|전문|대학)병원|병원$|의원$|클리닉|법무법인|변호사|뉴스기사|홈페이지제작|협회$|박람회|전시회|도입사례|브랜드스토어|공식쇼핑몰|고객후기|accessdenied|domainforsale|casestud|ourclients|jobposting|webinar|pressrelease/;
const secondary=/세미나|뉴스룸|매거진|보도자료|뉴스기사|홍보영상|사업실적|파트너사|수상소식|인재상|채용|공시자료|수상|주주환원|영입|인수합병|구축사례|납품실적|고객사|계열사|관계사|거래처|주식시황|도입사례|실적발표|주주총회|구매후기|신청마감|이메일|회원은본|본서비스|회사에대해|서비스이용|약관|개인정보|저작권|사업자등록번호|이용약관|copyright|privacypolicy|investornews|pressrelease|customersuccess|casestud|testimonial|recruitment/;
const ignorePath=/\/(?:news|blog|events?|press|article|view|posts?|stories|report|insights?|jobs?|careers?|customer|clients?|industries|partner|portfolio|case|board|media|search|investors?|ir|application|recruit|notice|support|catalog-detail|shop|cart|review|product-detail|publications?|journal|interviews?)(?:[/_.-]|$)/i;
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const unrelated=(x:Signal,y:Signal)=>x!==y&&!x.key.includes(y.key)&&!y.key.includes(x.key);
const catalogTitle=/^(?:회사개요|회사소개|기업개요|기업소개|주요사업|사업내용|사업소개|사업영역|사업분야|제품소개|제품안내|주요제품|솔루션소개|솔루션|기술소개|제품정보|company|ourbusiness|ourproducts|products|solutions|product|services|business|aboutus|businessarea|companyoverview)$/;

/** Classify a supplier from a product plus an independent technical or operating
 * detail on its own pages. No brand, domain, ticker or directory overrides. */
export function industrialProducts(input:Input):IndustryDecision|undefined{
  const url=input.finalUrl||input.url;
  if(input.collectionNotice||input.communityContext||!sameSite(input.url,url))return;
  if(/(?:그룹|group|holdings)(?:[|.-].*)?$/i.test(input.title.trim()))return;
  const article=isEditorialPage(input);
  const path=new URL(url);
  const landing=path.pathname==='/'&&!path.search;
  // Some homepages mark every page as an Article. Require explicit corporate
  // metadata as well as product evidence before using that ambiguous root.
  if(article&&!(landing&&input.schemaTypes?.includes('Organization')&&input.schemaTypes.includes('WebSite')&&
    (/(?:치료제|의료\s*AI|의료영상).{0,24}(?:개발\s*전문기업|소프트웨어)/i.test(input.description)||
      /벤처투자/.test(input.bodyText)&&/펀드를.{0,5}결성/.test(input.bodyText)&&/인베스트먼트|투자회사/.test(input.title)||
      /콘텐츠\s*보호/.test(input.description)&&/방송.{0,15}솔루션/.test(input.bodyText))&&
    !/기사|블로그|뉴스|보도자료|산업동향/.test(input.title)))return;
  const directory=path.pathname==='/board/'&&!path.search&&/제조|전문업체/.test(input.description);
  if((ignorePath.test(path.pathname)&&!directory)||path.username||path.password||/\.(?:go|ac|re)\.kr$/i.test(path.hostname)||
     [...path.searchParams.keys()].some(k=>/article|post|idx|search|query|board|product|item|content|story/i.test(k)))return;
  const headings=[input.title,...input.h1.slice(0,5)].join(' ');
  const headline=headings+' '+input.description;
  // A clinic's equipment menu describes tools used in care. Check the facility
  // name separately: appending a description can hide a hospital name suffix.
  const clinical=/진료\s*(?:시간|과목|안내|접수)|야간\s*진료|입원\s*치료|의료진\s*소개/.test(
    input.description+'\n'+input.bodyText.slice(0,12000));
  if(clinical&&!ownBusinessRole(input)&&(
    clinicPlaceIdentity(headings,headline,url,clinical,false)||
    input.diagnosticSeed?.page.localPlaceEvidence?.sector==='veterinary'
  ))return;
  const clean=norm(headline);
  if(/semiconductortest|장비부품및부착물|채용정보|취업|구직|종합교육|토익인강|강의수강|자격증강의|공무원시험|폐배터리|리싸이클링|리사이클링|리사이클전문|공급망자동화|물류창고자동화|투자리서치|채용플랫폼/.test(clean))return;
  const publisher=/에듀테크|교육출판/.test(clean)&&/교과서/.test(input.bodyText)&&!/장바구니|주문하기|결제하기/.test(input.bodyText);
  const office=/오피스\s*문서/.test(input.bodyText)&&/오피스\s*(?:SDK|클라우드)/i.test(input.bodyText)&&/기업/.test(clean);
  if(!clean||blocked.test(clean)||isExcludedOffering(headline)||input.productContext?.commerce||
     /장바구니|배송비|진료\s*예약|add to cart|checkout/i.test(input.bodyText.slice(0,12000))||
     (!publisher&&!office&&/구매하기|바로\s*구매|수강\s*신청|buy now/i.test(input.bodyText.slice(0,12000))))return;
  const local=/\.kr$/i.test(path.hostname)||/[가-힣]/.test(headline+input.bodyText.slice(0,5000));
  if(/\.(?:gov|edu)$/i.test(path.hostname))return;
  if(!local&&!/medtechcorp|aivoicegenerator|electronmicroscop|aesthetics|hemostasis|microcontroller|medicalequipment|memorytester|forcetorque|specialtygas/.test(clean+norm(input.bodyText.slice(0,1000))))return;
  const rows:Signal[]=[],seen=new Set<string>();
  function add(field:IndustryEvidence['field'],line:string,source=url){
    const text=line.trim().replace(/\s+/g,' ');
    if(text.length<2||text.length>240||/[<>{}@]|https?:|\d{2,3}[- ]\d{3,4}[- ]\d{4}|20\d{2}[-./]\d{1,2}[-./]\d{1,2}/.test(text))return;
    if(/(?:하지|하지는)않|아닙니다|더이상.{0,8}않|donotmanufacture|nolongerproduce/.test(norm(text)))return;
    const key=norm(classificationText(text));
    if(key.length<2||seen.has(key)||secondary.test(key)||blocked.test(key)||isExcludedOffering(text)||
       isSecondarySection('',text,source)||/하지못|공급중단|생산종료|판매중지|주요납품처|고객의산업|고객을위한|계열분리|사업철수|취급하지|단종|매각|사업중단|이용후기|주요고객|지원자격|관련종목/.test(key))return;
    seen.add(key);
    rows.push({key,evidence:{field,text,url:source},primary:field==='description'||field==='title'||field==='heading'});
  }
  add('title',input.title);
  input.h1.slice(0,5).forEach(t=>add('heading',t));
  add('description',input.description);
  let pause=false;
  for(const text of input.bodyText.slice(0,12000).split(/\n+/).slice(0,420)){
    const key=norm(text);
    if(/^(?:주요)?(?:거래처|고객사|납품처|파트너|협력사|파트너사|고객사례|도입사례|적용분야|산업별적용|사업실적|레퍼런스|그룹사|패밀리사이트|관계사|계열사|관련사이트|납품실적|시공사례|사용후기|고객후기|수상실적|familysite|clients|ourclients|partners|applications|industries|industriesweserve|references|casestudies|testimonials)$/.test(key))pause=true;
    if(catalogTitle.test(key))pause=false;
    if(!pause)add('body',text);
  }
  const firm=rows.find(v=>corporate.test(v.key));
  const list=rows.find(v=>catalog.test(v.key));
  if((!firm&&!list&&!rows.some(v=>v.primary&&activity.test(v.key)))||!rows.some(v=>v.primary||v.key.length>=6))return;
  const home=rows.slice();
  for(const doc of industryDocuments(url,input.businessDocuments).slice(0,6)){
    if(doc.url===url||doc.source!=='merchant_html'||!sameSite(doc.url,url)||ignorePath.test(new URL(doc.url).pathname)||
       blocked.test(norm(doc.title))||secondary.test(norm(doc.title)))continue;
    for(const section of doc.sections.slice(0,12)){
      if(secondary.test(norm(section.heading))||isSecondarySection(section.heading,section.text,doc.url))continue;
      for(const line of section.text.split(/\n+|(?<=[.!?。])\s+/u).slice(0,5))add('document',line,doc.url);
    }
  }
  const candidates:{score:number,decision:IndustryDecision}[]=[];
  for(const [key,product,detail] of families){
    if((publisher&&key!=='educationCo')||(office&&key!=='software'))continue;
    const items=rows.filter(v=>product.test(v.key));
    if(!items.length)continue;
    const principal=items.find(v=>v.primary)||items.find(v=>activity.test(v.key)&&v.evidence.field!=='document')||items[0];
    const clues=rows.filter(v=>unrelated(principal,v)&&detail.test(v.key)&&
      (v.evidence.url===principal.evidence.url||v.evidence.field!=='document'||principal.evidence.field!=='document'));
    const parallel=clues.find(v=>product.test(v.key)&&/(?:재료|소재|부품|장비)사업$/.test(v.key));
    const pair=parallel||clues.find(v=>v.primary)||clues.find(v=>product.test(v.key))||clues[0];
    const claim=principal.primary&&activity.test(principal.key)&&principal.key.length>=7;
    const explicit=principal.key.length>=8&&activity.test(principal.key)&&/전문기업|제조업체|제조사|생산기업|생산업체|제조전문|개발전문|생산전문|공급업체|제조기업|manufactur|specializesin|specialistin/.test(principal.key);
    if(!pair&&!(claim&&list&&firm)&&!(explicit&&firm&&list))continue;
    if(principal.evidence.field==='document'&&(!pair||pair.evidence.field==='document'&&!activity.test(principal.key)))continue;
    if(!principal.primary&&!pair?.primary&&(!firm||!list)&&items.length<2&&!items.some(v=>activity.test(v.key)&&v.key.length>9))continue;
    if(key==='autoParts'&&!items.some(r=>/파워트레인|드라이브트레인|자동차|차량용|엔진부품|클러치|샤시|seatframe|hrest|automotive|brakepad|pistonring/.test(r.key)))continue;
    const profile=companyFields.find(v=>v.key===key);
    if(!profile)continue;
    const proof=[...new Set([principal,pair,list,firm].filter((v):v is Signal=>!!v))].slice(0,4);
    if(proof.length<2||!proof.some(v=>home.includes(v)))continue;
    const primary=items.some(v=>v.primary);
    const joined=proof.map(r=>r.key).join('|');
    // Distinguish production equipment from the material it processes and the
    // client sector. Routine governance, ESG and news menus are not offerings.
    if(key==='batteryMat'&&!primary&&/뉴스|수주|주가|전망|최대실적/.test(joined))continue;
    if(key==='finance'&&!primary&&!/벤처투자|벤처캐피탈|증권계좌|국내주식|해외주식|주식매매|주식거래|온라인증권|증권사|증권주식회사/.test(joined))continue;
    if(key==='security'&&!primary&&!/보안관제|제품보안|보안솔루션|보안서비스|접근제어|사이버보안전문|네트워크보안|정보보호전문|securitysolution|endpointsecurity|파일보안|이메일보안/.test(joined))continue;
    if(key==='payments'&&!primary&&!/전자결제|결제대행|가맹점|지급결제|결제서비스|결제솔루션/.test(joined))continue;
    if(key==='chipPart'&&/semiconductor/.test(clean)&&!/(?:세정|coating|component|부품|ring|part)/.test(joined))continue;
    if(key==='chipTest'&&!primary&&/그룹사소개|계열사소개/.test(norm(input.bodyText.slice(0,250)))&&!/반도체패키징전문|반도체테스트전문|반도체후공정전문/.test(joined))continue;
    if(key==='chipTest'&&/포장재|기판|패키지기판|연성회로|pcb|fpc/.test(joined+clean)&&!/패키징서비스|testservice|반도체후공정/.test(joined))continue;
    if((key==='industryIT'||key==='software')&&!primary&&items.length===1&&principal.key.length<15&&!/업무자동화|정보시스템|소프트웨어|ai솔루션|대화형ai|기업용|it서비스|빅데이터|businessrule/.test(joined))continue;
    const strong=(
      key==='automation'&&/제어시스템|공장자동화|스마트팩토리|스마트공장/.test(clean)&&/제어|로봇|mes|스마트공장|smartfactory/.test(joined)||
      key==='sensor'&&/3d검사계측|3dspiaoi/.test(joined)||
      key==='valve'&&/tubefitting|pipefitting|weldfitting|튜브피팅|배관용밸브/.test(joined)||
      key==='construction'&&/토목전문건설|토목전문기업/.test(joined)||
      key==='industryIT'&&/aivoicegenerator|음성합성/.test(joined)||
      key==='chipgear'&&/장비전문기업|장비제조|반도체장비|반도체디스플레이장비|검사장비사업/.test(joined)||
      key==='chip'&&/motionasic|모션제어칩/.test(joined)||
      key==='devices'&&/지혈재|지혈시스템|hemostasis|embolicagents|혈관색전|스텐트|stent|내시경/.test(joined)||
      key==='credit'&&/금융정보|펀드평가|지수산출|증권정보|금융데이터/.test(joined)||
      key==='mediaCast'&&/동영상전문플랫폼|tv와라디오프로그램/.test(joined)||
      key==='marine'&&/조선특수소재|선박엔진/.test(joined)||
      key==='contractCare'&&/화장품제조|화장품연구개발|화장품odm/.test(joined)||
      key==='network'&&/인터넷통신장비|네트워크사업/.test(joined)||
      key==='videoTech'&&/aicctv|영상관제|영상저장장치/.test(joined)||
      key==='pharma'&&/재생치료제|regenerativemedicine/.test(joined)||
      key==='experience'&&/xr게임|xr교육|가상현실|실감형/.test(joined)||
      key==='games'&&!/xr게임|xr교육|가상현실|실감형/.test(joined)&&/러닝게임|액션게임|게임개발|모바일게임|게임퍼블리싱|게임서비스|게임사업/.test(joined)||
      key==='materials'&&/이산화티타늄생산|첨단신소재|제품용소재/.test(joined)
    );
    const specialist=['chipgear','chipTest','chipPart','contractCare','medAI','dentalGear','healthCo','batteryMat','batteryGear','research','traffic','videoTech','industrial','experience'].includes(key);
    const process=key==='valve'&&items.length>=2&&rows.some(v=>/diaphragmvalve|피팅제조|튜브및배관|uhpvalve/.test(v.key));
    const materials=key==='materials'&&items.filter(r=>/재료사업$|소재사업$/.test(r.key)).length>=2;
    const score=(process?12:0)+(materials?7:0)+(strong?11:0)+(specialist?5:0)+(explicit?3:0)+(primary?9:0)+(claim?4:0)+(pair?.primary?3:0)+(pair?3:0)+Math.min(5,items.length)+Math.min(4,clues.length)
      +(items.some(v=>v.evidence.field!=='document')?2:0);
    candidates.push({score,decision:{status:'matched',sourceUrl:url,label:profile.label,category:profile.category,evidence:proof.map(v=>v.evidence)}});
  }
  candidates.sort((a,b)=>b.score-a.score);
  if(!candidates.length||candidates[1]&&candidates[0].score-candidates[1].score<3)return;
  return candidates[0].decision;
}
