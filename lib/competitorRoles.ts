/** Deterministic page-role checks. Search API responses are never sent to an AI. */
const within=(host:string,parent:string)=>host===parent||host.endsWith(`.${parent}`);
const employmentHosts=['saramin.co.kr','jobkorea.co.kr','wanted.co.kr','jobplanet.co.kr','teamblind.com','incruit.com','catch.co.kr','jumpit.co.kr','rememberapp.co.kr','work.go.kr','work24.go.kr','albamon.com','alba.co.kr','roketpunch.com','rocketpunch.com'];
const companyHosts=['thevc.kr','crunchbase.com','companyinfo.co.kr','nicebizinfo.com','bizno.net','kreport.co.kr'];
const contentHosts=['wikipedia.org','namu.wiki','news.naver.com','brunch.co.kr','tistory.com','medium.com','yna.co.kr','kind.krx.co.kr','dart.fss.or.kr'];
const legalReferenceHosts=['easylaw.go.kr','law.go.kr'];
const directoryHosts=['visitkorea.or.kr','visitbusan.net','modoodoc.com','goodoc.co.kr','diningcode.com','siksinhot.com','hospitalk.net','search.chungoose.kr','wizdoctor.com','hospital.3points.co.kr','pf.kakao.com'];
export const isEmploymentQuery=(query:string)=>/채용|구인|구직|취업|헤드헌팅|리크루팅|인재.?추천|인재.?매칭|recruit|job.?search|hr.?solution/i.test(query);
const isCompanyDataQuery=(query:string)=>/기업.?정보|기업.?분석|투자.?정보|기업.?데이터|스타트업.?데이터|신용.?평가/.test(query);
export function temporaryDownload(url:URL){
  return [...url.searchParams.keys()].some(key=>/^(?:x-amz-.+|x-goog-.+|awsaccesskeyid|signature|sig|token|access_token|auth|api_?key|session_?id|password|credential)$/i.test(key));
}
export function unrelatedPageReason(page:{domain:string;link:string;title:string;description?:string},query:string,contentComparison=false):string|undefined {
  const host=page.domain.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
  let path='';try{path=new URL(page.link).pathname;}catch{}
  if(/\.(?:pdf|docx?|xlsx?|hwp[x]?|pptx?|zip|mp4|png|jpe?g|webp)$/i.test(path)||/\/(?:attachments?|filedownload|downloadfile)\//i.test(path))
    return '첨부 파일은 업체의 상품·서비스 페이지에서 제외';
  if(!contentComparison&&/(?:교육|훈련|의료)\s*기관\s*(?:찾기|검색|목록|비교)|(?:병원|의원|학원|변호사|법무법인)\s*(?:목록|검색\s*결과|비교\s*플랫폼)|내\s*주변\s*(?:병원|학원)\s*찾기/u.test(page.title))
    return '여러 업체를 찾는 검색·안내 페이지';
  // These sources explain laws; a matching topic does not make them service providers.
  // Do not exclude other public service providers merely because they use a .go.kr domain.
  if(legalReferenceHosts.some(h=>within(host,h)))return '공공 법령·생활법령 안내: 직접 제공 업체가 아닌 참고 자료';
  // Listing a provider does not make the portal the provider. Keep genuine content comparisons.
  if(!contentComparison&&directoryHosts.some(h=>within(host,h)))return '업체 안내 플랫폼 · 공식 홈페이지 미확인';
  if(!isEmploymentQuery(query)){
    if(employmentHosts.some(h=>within(host,h)))return '채용·구직·직장인 후기 플랫폼: 대상 상품·서비스의 판매 업체가 아님';
    if(/(?:채용\s*(?:공고|정보|안내)|모집공고|취업정보|구인구직|연봉정보|기업리뷰|회사리뷰)/.test(page.title)
      || /\/(?:recruit(?:ment)?|careers?|jobs?|salaries|company-reviews)(?:\/|$)/i.test(path))return '채용·연봉·직장 후기 페이지: 상품·서비스 비교 대상에서 제외';
  }
  if(!isCompanyDataQuery(query)&&(companyHosts.some(h=>within(host,h))||/기업정보|기업개요|기업분석|기업\s*프로필|company\s*(?:profile|overview)/i.test(page.title)))return '기업·투자 정보 조회 페이지: 해당 상품·서비스 제공 업체가 아님';
  if(!contentComparison&&(contentHosts.some(h=>within(host,h))||/\/(?:news|article|articles|press|blog)(?:\/|$)/i.test(path)
    || /뉴스룸|(?:^|\s|[|:·])뉴스(?:$|\s|[|:·])|기사\s*[-|:·]|보도자료|언론보도/.test(page.title)))return '기사·블로그·정보 콘텐츠: 직접 제공 업체의 상품·서비스 페이지가 아님';
}
