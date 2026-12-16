import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewIndustry} from '../lib/industryClassifier';
import {domesticBusiness} from '../lib/domesticBusiness';
import {IndustryDecisionSchema} from '../lib/industryDecisionSchema';
import {analyzeWebsitePurpose,WebsitePurposeSchema} from '../lib/websitePurpose';

function site(title:string,description:string,...lines:string[]){
  const url='https://example.kr/';
  return {url,finalUrl:url,title,description,bodyText:lines.join('\n'),h1:[],h2:[],ctaButtons:[]};
}

for(const [expected,s] of [
 ['커피 원두 제조·유통',site('원두 주문제작 전문 제조사','커피 원두 제조와 패키지 제작부터 납품까지','원두 납품 상담','로스팅 공장')],
 ['의료기기 제조·유통',site('의료기기 제조와 유통 전문기업','자체 공장에서 의료기기를 직접 생산합니다.','병원에 공급합니다.','제품소개')],
 ['위생·청소용품 제조·유통',site('위생용품 제조 및 유통 전문기업','학교와 대형 시설을 위한 청소용품을 직접 생산합니다.','납품 문의','시설관리')],
 ['양말 제조·유통',site('양말 도매 전문','자체 공장에서 양말을 직접 생산합니다.','도매 문의','장바구니0')],
 ['포장기계·충진 설비',site('충진기 및 포장기계 제작 전문기업','자동화 포장기계 설계 및 제작','제품소개','캡핑기','라벨기')],
 ['금속 표면처리·정밀가공',site('항공우주 표면처리 전문기업','고객이 의뢰한 금속의 양극산화와 전해도금을 제공합니다.','회사소개','피막 검사')],
 ['교육·실습 장비',site('스마트팩토리 교육장비','공장자동화 실습 솔루션 제공','제품소개','로봇 실습장비')],
 ['에어커튼·공조 기기',site('에어커튼 전문 제조기업','산업용 에어커튼 설치와 히터형 기기 설계','장바구니0','회사소개')],
 ['서핑 강습·체험',site('해변 서핑스쿨','초보자를 위한 수업','강습 예약','렌탈','온라인 예약')],
 ['입주·건물 청소',site('지역 서비스','청소기업','온라인 문의','청소 서비스 신청','입주 청소','사무실 청소')],
] as const){
 test('주요 업무와 제품을 구별한다 · '+expected,()=>{
   const d=reviewIndustry(s);
   assert.equal(d.status==='matched'&&d.label,expected);
   assert.equal(IndustryDecisionSchema.safeParse(d).success,true);
   assert.ok(d.evidence.length>=2);
   for(const e of d.evidence){
     assert.ok([s.title,s.description,s.bodyText].some(line=>line.includes(e.text)));
     assert.equal(e.url,s.finalUrl);
   }
   const p=analyzeWebsitePurpose({...s,industryDecision:d});
   assert.ok(WebsitePurposeSchema.safeParse(p).success);
   if(expected==='양말 제조·유통')assert.equal(p.goal.key,'contact');
 });
}

for(const s of [
 site('침구 제조사와 소비자를 연결하는 플랫폼','자체 공장 직영 제품 모음','장바구니','고객 후기'),
 site('포장재 제조 유통 관리 솔루션','비닐 제조 공장을 위한 ERP','제조공장 현황','제품 구매'),
 site('커피 로스터기 제조','원두 생산 공장 자동화','원두 납품','제품 소개'),
 site('양말 도매 전문','제조는 외주로 맡기고 있습니다.','장바구니','제품소개'),
 site('항공기 부품 상담','제조사 목록','고객사','표면처리 전문기업','도금 문의'),
 site('귀금속 판매','실버바 판매와 중개','장바구니','10,000원','20,000원'),
 site('수영용품 전문몰','서핑보드 판매','강습 예약','렌탈'),
 site('창업정보 포털','가맹 모집 순위','가맹점 찾기','창업비용','메뉴 소개'),
]){
 test('타사·중개·판매 근거만 있는 경우 · '+s.title,()=>{
  const d=domesticBusiness(s);
  assert.ok(!d||(!d.label.includes('제조·유통')&&!/가맹 모집|서핑 강습|금속 표면처리/.test(d.label)));
 });
}

test('다른 회사의 설명을 복제한 도메인 정보 페이지는 업종을 확정하지 않는다',()=>{
 const s=site('가구공장 직영몰','가구를 직접 생산하고 유통합니다.','장바구니','Domain Name:','Registrar URL:','Domain Extension:','Meta Data Analysis');
 assert.equal(reviewIndustry(s).status,'review');
});

test('가맹 상담 창구가 있는 본사의 상권분석 지원과 비교 포털을 구분한다',()=>{
 const s=site('피자 전문 브랜드','피자 프랜차이즈','창업비용','창업절차','가맹문의','메뉴소개','상권분석 지원');
 assert.equal(domesticBusiness(s)?.label,'프랜차이즈·가맹 모집');
 assert.notEqual(domesticBusiness({...s,title:'가맹비교 플랫폼'})?.label,'프랜차이즈·가맹 모집');
});

test('촬영 서비스 사이트의 공통 장바구니보다 예약 업무를 우선한다',()=>{
 const s=site('웨딩 사진 스튜디오','본식 스냅 촬영 전문','장바구니','WEDDING SNAP','방문 예약');
 assert.equal(domesticBusiness(s)?.label,'사진·영상 촬영 스튜디오');
});

test('상표 출원과 IP 포트폴리오 업무를 고객사의 의료기기와 구분한다',()=>{
 const page=site('기술 특허법률사무소','상표 출원, IP 포트폴리오 관리 및 지식재산권 상담','특허상담','치과용 의료기기','임플란트 소재');
 assert.equal(domesticBusiness(page)?.label,'특허·상표 출원 대리');
 assert.equal(domesticBusiness({...page,url:'https://example.kr/blog/post',finalUrl:'https://example.kr/blog/post'}),undefined);
});

test('종합 법률 서비스와 개인회생 전용 사이트를 구분한다',()=>{
 const s=site('법무법인 무지개','민사, 형사, 이혼, 개인회생 분야별 법률 상담','변호사 소개','개인 파산');
 assert.equal(domesticBusiness(s)?.label,'법무법인·법률 서비스');
 assert.notEqual(domesticBusiness({...s,title:'법무법인 무지개 회생센터'})?.label,'법무법인·법률 서비스');
});

test('국내 이사와 해외 전문 업체를 구별한다',()=>{
 const s=site('포장이사 및 기업이전','가정 포장이사, 보관이사와 해외이사 전문','견적 신청');
 assert.equal(domesticBusiness(s)?.label,'가정·사무실 이사');
 assert.notEqual(domesticBusiness({...s,title:'해외이사 전문 포장이사'})?.label,'가정·사무실 이사');
});

test('주력 금속 가공 공정을 부가 설비와 구별한다',()=>{
 const s=site('알루미늄 단조와 전기차 화재 설비','단조 정밀가공 전문기업, CNC 가공 및 조립','생산설비','화재감지기','소방설비');
 assert.equal(domesticBusiness(s)?.label,'철강·금속 가공');
 assert.notEqual(domesticBusiness({...s,title:'알루미늄 단조기계 판매'})?.label,'철강·금속 가공');
});

test('띄어쓰기를 지운 법인 소개를 방법 안내 기사로 오인하지 않는다',()=>{
 const firm={...site('새길 법무법인','기업법무를 자문하는 법무법인입니다.','구성원 소개','소송 상담'),schemaTypes:['Article','Organization','LegalService','WebSite']};
 assert.equal(domesticBusiness(firm)?.label,'법무법인·법률 서비스');
 assert.equal(domesticBusiness({...firm,title:'민사소송 하는 법'}),undefined);
});
