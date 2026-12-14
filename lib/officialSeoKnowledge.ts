import type {OfficialSeoEngine} from './officialSeoSchema';
export const OFFICIAL_SEO_VERSION='2026-10-13' as const;
export const OFFICIAL_SEO_STATUS={observed:'관측 확인',action:'보완 필요',manual:'직접 확인',not_applicable:'해당 없음'} as const;
export const OFFICIAL_SEO_TOPICS={
  basics:'검색 기본·적용 범위',metadata:'제목·설명·문서 구조',crawl:'수집·응답·접근',index:'색인·제출·제외',canonical:'대표 URL·중복',links:'URL·링크·리소스',javascript:'렌더링·JavaScript',mobile:'모바일·페이지 경험',images:'이미지·파비콘',sitemap:'사이트맵·피드',content:'콘텐츠 품질',spam:'스팸·보안',schema:'구조화 데이터',media:'동영상·뉴스·스토리',international:'다국어·다지역',ecommerce:'상품·쇼핑',migration:'이전·운영 변경',monitoring:'실적·문제 해결',appearance:'검색 노출 형태',ai:'AI 검색',indexnow:'IndexNow·제휴 API',special:'서비스별 적용 조건',
} as const;
export type OfficialSeoTopic=keyof typeof OFFICIAL_SEO_TOPICS;
export const MANUAL_SEO_TOPICS:{topic:OfficialSeoTopic;title:string;engines:OfficialSeoEngine[];steps:string[];completion:string}[]=[
 {topic:'basics',title:'검색 기준과 진단 범위',engines:['naver','google'],steps:['중요한 공개 페이지, 검색에서 제외할 페이지, 사용하는 콘텐츠 유형을 먼저 구분합니다. 입력 URL 관측을 사이트 전체 판정으로 확대하지 않습니다.','수집 → 색인 → 노출 → 클릭을 별도 상태로 기록합니다. 광고 집행·도구 점수·업체의 인증 주장으로 자연 검색 순위나 색인을 보장하지 않습니다.','meta keywords, 고정 글자 수·단어 수, 키워드 밀도, llms.txt 유무를 Google 합격선으로 사용하지 않습니다.'],completion:'페이지 목적·적용 기준·측정 범위 기록'},
 {topic:'metadata',title:'페이지별 제목·설명의 고유성',engines:['naver','google'],steps:['홈·카테고리·상세 페이지의 title과 description을 목록으로 뽑아 서로 다른 콘텐츠에 같은 문구가 반복되는지 대조합니다.','주제와 맞지 않는 키워드, 기한이 지난 연도, 빈 제목 조각, 과도한 브랜드 반복을 고칩니다. 제목·대표 H1·본문 언어와 내용도 맞춥니다.','head에 유효한 요소를 사용하고 잘못된 이미지·iframe 등 뒤로 메타데이터가 밀려나지 않는지 원본과 렌더링 DOM을 확인합니다.'],completion:'여러 URL의 제목·설명 중복 검토와 head 위치 검증'},
 {topic:'crawl',title:'실제 검색로봇·HTTP·오류 페이지',engines:['naver','google'],steps:['공개 URL은 정상 콘텐츠와 적절한 응답을 제공하는지 확인합니다. 삭제된 주소는 404/410, 일시적인 서버 장애는 503 등 상황에 맞는 코드를 반환합니다. 오류 안내를 200으로 반환하는 soft 404를 점검합니다.','DNS·TLS·CDN·방화벽과 서버 로그를 점검하고 Googlebot·Yeti를 공식 IP 및 정방향/역방향 DNS 절차로 확인합니다. User-Agent 이름만 믿고 접근 권한을 열지 않습니다.','호스트·프로토콜·포트별 robots 규칙, 캐시·이전 규칙, 리다이렉션 및 429/5xx의 영향을 점검합니다. 실제 봇 응답은 각 관리 도구에서 검증합니다.'],completion:'서버 로그·URL 검사·의도된 오류 응답 대조'},
 {topic:'index',title:'관리 도구의 실제 색인·제외 상태',engines:['naver','google'],steps:['Search Console와 서치어드바이저에서 정확한 호스트의 소유권·권한을 확인합니다. 인증 태그 부재만으로 미등록을 단정하지 않습니다.','URL 검사에서 마지막 수집 시각, 색인 제외 사유, 검색엔진이 선택한 대표 URL과 렌더링 결과를 확인합니다. 소수의 변경 URL은 재수집, 다수는 사이트맵을 사용합니다.','site: 검색과 검색 API 결과는 보조 관측으로 사용합니다. 결과 수를 전체 색인량이나 실제 순위로 해석하지 않고 수집 요청 수락도 색인 완료와 구분합니다.','검색 제외는 원본 삭제·인증 또는 읽을 수 있는 noindex로 처리하고 임시 삭제 도구의 만료를 확인합니다. robots를 먼저 막으면 제외 지시를 읽지 못할 수 있습니다.'],completion:'계정의 URL별 상태·확인 시각·제외 목적 기록'},
 {topic:'canonical',title:'대표 URL과 사이트 전체 중복 정책',engines:['naver','google'],steps:['동일 콘텐츠의 HTTP/HTTPS, www 유무, 추적 매개변수와 중복 경로를 묶어 대표 주소를 정합니다.','리디렉션·head canonical·HTTP Link 헤더·사이트맵·내부 링크가 같은 주소를 가리키는지 대조합니다. 서로 다른 내용이나 페이지네이션을 모두 홈페이지로 합치지 않습니다.','Google에서는 상대 canonical도 해석할 수 있지만 절대 URL이 권장됩니다. 언어별 대표 페이지와 hreflang도 일치시키고 실제 선택은 URL 검사에서 확인합니다.'],completion:'중복 URL 묶음과 실제 선택된 대표 URL 대조'},
 {topic:'links',title:'사이트 탐색·유료 링크·매개변수',engines:['naver','google'],steps:['홈 → 카테고리 → 상세 페이지로 이동하는 실제 a[href] 링크와 문맥에 맞는 앵커를 제공합니다. 검색창·버튼 클릭·스크롤에만 의존하는 페이지를 확인합니다.','유료·제휴 링크는 sponsored(또는 nofollow), 사용자 작성 링크는 ugc를 용도에 맞게 적용합니다. 모든 외부 링크를 일괄 nofollow로 바꾸지 않습니다.','필터·정렬·세션·달력 매개변수로 무한한 URL이 만들어지는지 확인합니다. 독립 콘텐츠는 # 대신 고유 경로로 제공하고 인코딩·대소문자·깨진 상대 주소를 점검합니다.'],completion:'주요 페이지 발견 경로·링크 목적·중복 URL 정책 확인'},
 {topic:'javascript',title:'JS·지연 로딩·페이지네이션의 실제 콘텐츠',engines:['naver','google'],steps:['원본 HTML과 URL 검사 도구의 렌더링 HTML을 비교해 제목·본문·링크·구조화 데이터가 보이는지 확인합니다. JS/CSS 리소스의 접근 실패도 확인합니다.','중요 콘텐츠를 클릭·로그인·스크롤 이벤트에만 의존해 로드하지 않습니다. 무한 스크롤은 접근 가능한 각 페이지 URL과 순차 링크를 제공하고 각 페이지를 대표 URL로 지정합니다.','초기 noindex를 JS로 제거하는 방식, 렌더링 실패 시 오류를 200으로 반환하는 방식, hash 라우팅을 점검합니다. SSR·정적 생성·하이드레이션을 검토하고 동적 렌더링은 상시 권장 해법으로 안내하지 않습니다.'],completion:'검색엔진 렌더링 결과·리소스·페이지별 URL 확인'},
 {topic:'mobile',title:'모바일 동등성·실사용자 성능',engines:['naver','google'],steps:['휴대전화에서 콘텐츠·메타데이터·구조화 데이터·이미지 alt·링크·색인 지시가 데스크톱과 동등한지 확인합니다. 별도 모바일 URL은 페이지별로 일대일 대응시킵니다.','Search Console·PageSpeed Insights의 실사용자 지표와 측정 기간·기기를 확인합니다. LCP 2.5초, INP 200ms, CLS 0.1 경계를 기준으로 개선하고 HTML 수신 시간을 이 지표로 대신하지 않습니다.','본문을 가리는 광고·팝업, 작은 조작 요소, 가로 넘침을 실제 화면에서 확인합니다. 법적으로 필요한 동의·연령 확인·고지 문구는 유지합니다.'],completion:'모바일 실화면·측정 도구의 결과와 대상 기기 기록'},
 {topic:'images',title:'이미지 실제 파일·대표 이미지·파비콘',engines:['naver','google'],steps:['중요 이미지는 img의 src와 문맥에 맞는 alt를 제공하고 장식 이미지는 빈 alt를 유지합니다. CSS 배경이나 이미지 속 글자만으로 핵심 정보를 전달하지 않습니다.','원본 파일의 접근·지원 형식·해상도·용량·라이선스를 확인합니다. Google 반응형 이미지는 src 대체 주소를 제공하고 네이버 OG 이미지는 150×150 초과, 5,000바이트 이상, 가로세로 비 3:1 이내를 대조합니다.','파비콘은 홈페이지의 명시 태그와 실제 정사각형 파일을 확인합니다. 네이버는 16px 이상·96px 이상 권장 및 같은 rel의 중복 여부, Google은 8×8 이상·48×48 초과 권장과 안정적인 URL을 구분합니다. 파일 관측 없이 크기나 노출 성공을 단정하지 않습니다.'],completion:'이미지 파일·용도·크기·봇 접근·대표성 대조'},
 {topic:'sitemap',title:'사이트맵·RSS·미디어 확장의 실제 파일',engines:['naver','google'],steps:['실제 XML/RSS 파일과 계정 제출 결과를 확인합니다. 공개할 대표 절대 URL, UTF-8 인코딩, 올바른 XML·이스케이프, 실제 수정일을 유지합니다.','네이버 제출은 동일 소유확인 도메인·10MB 미만·URL 50,000개 미만을, Google은 압축 해제 50MB 이하·URL 50,000개 이하를 대조합니다. 초과하면 사이트맵 인덱스로 나눕니다.','Google 이미지·동영상·뉴스·다국어 확장에는 각 네임스페이스와 타입별 필수 속성을 적용합니다. 뉴스는 최근 2일·파일당 최대 1,000건, 이미지는 URL당 최대 1,000개를 대조합니다.','Google의 changefreq·priority는 순위 조절 수단이 아닙니다. RSS는 최신 콘텐츠용이며 모든 사이트의 필수 기능이 아닙니다.'],completion:'실제 파일 검증·제출 처리 상태·선택한 확장별 명세 확인'},
 {topic:'content',title:'경험·출처·독자에게 필요한 정보',engines:['naver','google'],steps:['독자가 해결하려는 질문에 직접 답하고 실제 경험·시험 방법·장단점·가격 조건·예외·작성자·근거를 제시합니다.','유사 페이지의 문장만 바꾸어 양산하지 말고 주제별 고유한 정보와 탐색 구조를 만듭니다. AI 초안의 사실·인용·제목·alt·구조화 데이터까지 검수합니다.','게시일과 수정일은 실제 변경을 반영하고 본문·메타데이터·구조화 데이터에서 일치시킵니다. E-E-A-T나 외부 링크 수를 단일 순위 점수로 환산하지 않습니다.'],completion:'내용·경험·사실·출처·갱신일의 담당자 검토'},
 {topic:'spam',title:'스팸 정책·악용·보안 문제',engines:['naver','google'],steps:['클로킹·도어웨이·만료 도메인 악용·숨긴 키워드·링크 매매·스크래핑·저가치 대량 생성·사이트 평판 악용·부적절한 리디렉션·뒤로 가기 가로채기·허위 기능을 점검합니다. 정상 아코디언이나 AI 사용 자체를 위반으로 단정하지 않습니다.','Search Console의 직접 조치와 보안 문제, 변조된 파일·낯선 관리자·악성 광고·피싱·원치 않는 다운로드를 확인하고 원인을 제거한 뒤 재검토를 요청합니다.','댓글·가입·업로드에는 인증·검토·속도 제한을 적용하고 CMS·플러그인·서버 패치와 백업을 관리합니다. robots/noindex는 비공개 데이터의 접근 통제가 아닙니다.'],completion:'정책별 검토·관리 도구 상태·악용 방지 설정 확인'},
 {topic:'schema',title:'유형별 구조화 데이터·필수 속성·정책',engines:['naver','google'],steps:['페이지 목적에 맞는 유형을 선택하고 아래 전체 문서 기준에서 해당 타입의 필수·권장·조건부 속성을 확인합니다. 각 객체와 중첩 관계를 단위로 확인하고 서로 다른 상품의 값을 합쳐 판정하지 않습니다.','JSON-LD·Microdata·RDFa, 동적으로 생성된 마크업을 공식 검증 도구에서 확인합니다. 같은 객체의 @id 참조·배열·실제 표시 콘텐츠·이미지 접근과 필수값의 타입도 확인합니다.','진짜 리뷰·가격·재고·저자·날짜만 넣습니다. Google의 자사 LocalBusiness/Organization 리뷰 별점 제한, 타입·지역·기기·제휴 조건을 구분하고 유효성 검사 성공을 노출 보장으로 표시하지 않습니다.'],completion:'타입별 속성·분기·공개 콘텐츠·공식 검증 결과 대조'},
 {topic:'media',title:'동영상·뉴스·웹 스토리의 적용 조건',engines:['naver','google'],steps:['동영상은 주요 콘텐츠인 전용 보기 페이지, 안정적인 재생·썸네일 URL, 접근 가능한 영상과 일치하는 메타데이터를 제공합니다. Google VideoObject·Clip·SeekToAction·라이브 BroadcastEvent의 조건을 구분합니다.','네이버 동영상 제휴는 영상 VideoObject와 별도 채널 Person을 연결하고 cid·creator.name/url을 일치시킵니다. 단일 최상위 객체·초와 시간대가 포함된 날짜를 사용하며 무료 영상에 offers를 넣지 않습니다.','뉴스·Discover·웹 스토리를 운영할 때만 각 정책을 적용합니다. 웹 스토리는 유효한 AMP와 완결된 내용·포스터·게시자 메타데이터를 검증하고 법적 고지는 보존합니다.'],completion:'운영하는 미디어 기능별 자격·메타데이터·파일·검증 결과 기록'},
 {topic:'international',title:'다국어 URL·hreflang 상호 연결',engines:['google'],steps:['언어별 공개 URL을 제공하고 IP·쿠키·Accept-Language만으로 버전을 바꾸거나 강제 이동해 다른 버전을 숨기지 않습니다. 사용자가 언어를 선택할 수 있게 합니다.','HTML head·HTTP Link 헤더·사이트맵 중 사용한 방법에서 자기 자신과 다른 버전을 모두 포함한 상호 연결, 절대 URL, 지원되는 언어·지역 코드와 필요 시 x-default를 확인합니다.','같은 언어의 대표 URL과 번역 내용을 대조합니다. html lang이 없다고 Google이 언어를 인식하지 못한다고 판정하지 않습니다.'],completion:'각 언어 URL의 양방향 연결·실제 언어·대표 URL 대조'},
 {topic:'ecommerce',title:'상품·옵션·배송·반품·판매자 데이터',engines:['google'],steps:['상품 상세와 카테고리·리뷰를 구분하고 Product 스니펫과 판매자 등록정보 중 실제 제공 기능에 맞는 명세를 적용합니다. 구매 가능 여부를 정직하게 표시합니다.','제품 옵션은 고유 ID·URL·ProductGroup 관계와 페이지 구조를 맞춥니다. 가격·통화·재고·할인 기간을 본문·마크업·판매자 센터 피드와 동기화합니다.','배송·반품·회원 혜택은 해당 국가·조건·기간·요금을 실제 정책과 대조합니다. 조직 수준과 상품 수준의 정책 및 계정 설정 우선순위를 확인합니다.','카테고리 링크와 페이지네이션으로 모든 상품을 찾을 수 있게 하고 실제 경험에 근거한 리뷰·비교·구매 선택 기준을 보완합니다.'],completion:'동일 상품·옵션의 페이지·피드·정책 데이터 대조'},
 {topic:'migration',title:'사이트 이전·A/B 테스트·운영 중단',engines:['naver','google'],steps:['이전할 때 기존 URL마다 대응하는 새 URL을 매핑하고 영구 이동은 서버 리디렉션을 적용합니다. 무관한 페이지를 모두 홈으로 보내지 않습니다. 내부 링크·canonical·사이트맵·언어 링크·인증을 갱신합니다.','호스팅만 바꾸면 DNS TTL·TLS·방화벽·이전 서버 접근 로그를 확인합니다. Google URL 이동의 리디렉션은 최소 1년 유지 권장을 검토합니다.','A/B 실험은 클로킹 없이 한정된 기간·임시 302·대표 URL 정책을 적용합니다. 일시 휴업은 정보 페이지를 유지하고 구매 기능·재고만 조정하는 방법을 우선 검토합니다. 영구 종료는 공지·정확한 응답·스팸 방지·정보 삭제를 처리합니다.'],completion:'해당 변경 유형의 매핑·응답·설정·이전 후 실적 기록'},
 {topic:'monitoring',title:'실적·수집·색인·전환의 구분',engines:['naver','google'],steps:['검색어·URL·기기·국가·기간·데이터 지연 조건을 맞춰 노출·클릭·CTR·평균 게재순위를 비교합니다. API 응답 순서를 자연 검색 순위로 표시하지 않습니다.','네이버 노출·클릭은 웹 검색 관련 영역으로 한정하고 광고·블로그·VIEW 실적과 섞지 않습니다. Search Console 클릭과 GA 세션·핵심 이벤트의 정의·시간대·수집 동의 차이를 점검합니다.','급락은 기술 오류·보안/스팸·이전·수요/계절성·업데이트·집계 장애를 나누어 조사합니다. 정상 콘텐츠를 소폭 변동만 보고 전면 교체하지 않습니다.'],completion:'동일 조건의 기간 비교·원인·검증 지표 기록'},
 {topic:'appearance',title:'사이트 이름·서브링크·스니펫·날짜',engines:['naver','google'],steps:['홈페이지의 브랜드 이름·Organization/WebSite 정보·공식 채널과 개별 페이지의 제목·본문·날짜를 일치시킵니다.','추천 스니펫·사이트링크·연관채널은 자동 선택 결과입니다. 표시를 강제하는 설정으로 안내하지 않습니다. 네이버 nosublink와 Google nosnippet/data-nosnippet/notranslate 등은 목적과 적용 엔진을 구분합니다.','Discover·선호 출처·프로필 배지·번역 결과를 사용할 때는 해당 서비스의 적용 지역·페이지 종류·브랜드 규정을 확인합니다.'],completion:'브랜드·기능 목적·제외 설정과 실제 검색 화면 대조'},
 {topic:'ai',title:'Google AI 기능의 기본 요건과 참여 설정',engines:['google'],steps:['크롤링·색인·스니펫 허용을 점검하고 Search Console의 생성형 AI 참여 설정과 상위 속성 상속을 계정에서 확인합니다.','사용자 질문을 해결하는 고유 콘텐츠·텍스트·경험·정확한 구조화 데이터를 제공합니다. llms.txt·별도 AI 마크업·질문 변형 페이지 대량 생성은 필수 요건이 아닙니다.','Googlebot의 검색 접근과 Google-Extended의 다른 AI 용도를 구분합니다. 검색 AI 보고서와 일반 검색·API 답변 표본은 각각 측정합니다.'],completion:'페이지 요건·계정 참여 상태·기능별 실제 관측 확인'},
 {topic:'indexnow',title:'IndexNow와 제휴 수집 API 구분',engines:['naver'],steps:['IndexNow는 생성·변경·삭제 알림을 위한 선택 기능입니다. 제휴 accessToken 수집 API와 구분하고 신청 수락을 색인 완료로 세지 않습니다.','네이버 가이드의 키는 UTF-8, 8~128자, a-f/A-F/0-9/하이픈으로 준비하고 호스트별 키 파일·keyLocation 경로 범위를 확인합니다. API 인증 비밀키와 혼동하지 않습니다.','POST는 같은 호스트의 URL 최대 10,000개를 사용하고 200/202·400·403·422·429·5xx를 분리해 처리합니다. 변경 없는 과거 전체 URL을 반복 제출하거나 사이트맵을 제거하지 않습니다. 제휴 API는 별도로 소유확인·자격·할당량·최종 대표 URL을 확인합니다.'],completion:'사용 기능·자격·키 검증·요청 응답·실제 수집을 따로 기록'},
 {topic:'special',title:'업종·지역·제휴 전용 기능',engines:['google'],steps:['EEA 애그리게이터/공급업체·생태계 캐러셀, 남아프리카 기능, 공유숙박·도서·채용·장소 등은 실제 대상 사업·국가·언어·제휴 여부부터 확인합니다.','신청·API·피드·계정 접근이 필요한 기능은 담당 계정에서 확인합니다. 신규 모집이 종료된 배송 추적을 일반 사이트 필수 기능으로 제안하지 않습니다.','성인 콘텐츠·페이월·AMP 등 사용 중인 기능에만 정책과 기술 기준을 적용합니다. 안전한 콘텐츠를 adult로 표시하거나 필수 동의·법적 고지를 삭제하지 않습니다.'],completion:'대상 기능·지역·콘텐츠 유형·제휴 자격 또는 적용 제외 기록'},
];

/** Earlier snapshots used the whole topic's generic instructions for individual checks. */
export const specificSeoGuides:Record<string,{steps:string[];completion:string}>={
 'naver-favicon':{
   steps:['홈페이지 head에서 파비콘의 rel과 href를 확인하고, 같은 rel이 반복되거나 주소가 비어 있는지 확인하세요.',
     '브라우저에서 연결된 아이콘 파일을 직접 열어 보세요. 정사각형 한 변이 최소 16px인지 확인하고, 가능하면 96px 이상을 사용하세요.'],
   completion:'아이콘 주소가 열리고 같은 rel의 중복과 빈 주소가 없는지 확인'
 },
 'google-favicon':{
   steps:['홈페이지에서 선언한 아이콘 주소를 열어 파일을 확인하세요. 상대주소와 절대주소 모두 사용할 수 있습니다.',
     '홈페이지와 아이콘 파일이 공개되어 있는지, 정사각형 이미지를 사용하는지 확인하세요.'],
   completion:'대표 아이콘과 홈페이지의 연결 및 실제 파일 확인'
 },
 'image-source':{
   steps:['정보를 담은 이미지는 내용을 설명하고, 장식만 하는 이미지는 빈 alt로 구분하세요.',
     'src가 없는 이미지는 실제 페이지에서 로딩 후 표시되는지, 표시되지 않는 환경에서도 대체 주소가 있는지 확인하세요.'],
   completion:'상품과 안내 이미지의 실제 표시 여부를 확인하고 용도에 맞는 설명을 적용'
 },
 'naver-h1':{
   steps:['본문을 대표하는 제목을 H1으로 두고, 같은 위계가 아닌 소제목은 H2·H3로 구분하세요.',
     'PC와 모바일에서 중복으로 출력되는 제목이나 로고가 있는지 확인하고, 수정한 페이지의 HTML과 화면을 대조하세요.'],
   completion:'실제 화면의 대표 제목과 H1 문구가 일치하고 하위 제목의 단계가 맞는지 확인'
 },
 'html-links':{
   steps:['다른 페이지로 이동하는 메뉴는 실제 주소가 있는 링크로 연결하고, 화면 안에서만 작동하는 버튼은 구분하세요.',
     '메뉴의 a[href]에 올바른 주소가 있는지 확인한 뒤 PC와 모바일에서 같은 목적지가 열리는지 확인하세요.'],
   completion:'주요 메뉴의 이동 주소와 실제로 열린 페이지가 일치하는지 확인'
 }
};

/** Older saved guides used a now retired check for absolute favicon URLs. */
export const legacyIconStep='파비콘은 홈페이지의 명시 태그와 실제 정사각형 파일을 확인합니다. 네이버는 16px 이상·32px 이상 권장 및 절대 href, Google은 8×8 이상·48×48 초과 권장과 안정적인 URL을 구분합니다. 파일 관측 없이 크기나 노출 성공을 단정하지 않습니다.';
