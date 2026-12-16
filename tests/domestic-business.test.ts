import assert from 'node:assert/strict';
import test from 'node:test';
import {domesticBusiness} from '../lib/domesticBusiness';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose,WebsitePurposeSchema} from '../lib/websitePurpose';
import {IndustryDecisionSchema} from '../lib/industryDecisionSchema';
import {serviceFor} from '../lib/serviceProfiles';

const page=(title:string,description:string,lines:string[],ctaButtons:string[]=[])=>{
  const url='https://sample.co.kr/';
  return {url,finalUrl:url,title,description,h1:[],h2:[],bodyText:lines.join('\n'),ctaButtons};
};
for(const [key,title,detail] of [
 ['tax_office','새길 세무사사무소','기장 대리와 부가가치세 신고'],
 ['labor_office','새길 노무법인','기업 자문과 임금 체불 상담'],
 ['patent_office','새길 특허법률사무소','상표와 특허 출원'],
 ['registry_office','새길 법무사 사무소','법인 설립과 부동산 등기'],
 ['customs_firm','새길 관세법인','수출입 통관과 관세 환급'],
 ['audit_firm','새길 회계법인','재무 실사와 회계 감사'],
 ['moving_service','가정 포장이사 전문업체','사무실 이사와 보관 이사'],
 ['cleaning_service','맑은 입주청소','주택 이사 청소 및 상가 청소'],
 ['appliance_care','맑은 에어컨 청소','벽걸이 기기 분해 세척'],
 ['pipe_service','안심 누수탐지','배관 고압 세척과 배수구 점검'],
]){
  test('업무와 문의 경로 · '+key,()=>{
    const site=page(title,detail,['서비스 소개','문의 안내']);
    const d=reviewIndustry(site);
    assert.equal(serviceFor(d)?.id,key);
    assert.ok(IndustryDecisionSchema.safeParse(d).success);
    assert.ok(d.evidence.length>=2);
    const p=analyzeWebsitePurpose({...site,industryDecision:d});
    assert.equal(p.kind,'service');
    assert.equal(p.goal.observed,false);
    assert.ok(WebsitePurposeSchema.safeParse(p).success);
  });
}

test('가맹 상담과 소비자 주문을 구분하고 모집 버튼의 유무를 보존한다',()=>{
  const s=page('새봄 피자','피자 프랜차이즈',['창업 안내','매장 찾기','메뉴 소개','가맹점 개설 비용'],['배달 주문']);
  const d=reviewIndustry(s);
  assert.equal(d.status==='matched'&&d.label,'프랜차이즈·가맹 모집');
  const p=analyzeWebsitePurpose({...s,industryDecision:d});
  assert.equal(p.sector?.id,'franchise');
  assert.equal(p.goal.observed,false);
  const inquiry=analyzeWebsitePurpose({...s,industryDecision:d,ctaButtons:['배달 주문','가맹 상담 신청']});
  assert.equal(inquiry.goal.key,'contact');
  assert.equal(inquiry.goal.observed,true);
  assert.deepEqual(inquiry.goal.evidence.map(x=>x.text),['가맹 상담 신청']);
});
test('제품과 생산과 판매 근거를 함께 보존한다',()=>{
  const site=page('늘봄 침구','이불을 자체 공장에서 직접 생산합니다.',['침구 소개','장바구니','주문조회'],['장바구니']);
  const d=reviewIndustry(site);
  assert.equal(d.status==='matched'&&d.label,'침구 제조·유통');
  assert.ok(d.evidence.some(x=>x.text.includes('공장')));
  assert.ok(d.evidence.some(x=>x.text.includes('장바구니')));
  const p=analyzeWebsitePurpose({...site,industryDecision:d});
  assert.equal(p.kind,'commerce');
  assert.ok(p.checks.some(x=>x.id==='order_terms'));
  assert.equal(p.goal.key,'purchase');
});
test('판매자와 위탁업체를 제조사로 보지 않는다',()=>{
  for(const content of ['직접 생산하지 않습니다.','자체 공장이 없습니다. 외주 생산만 합니다.','전량 수입하여 판매합니다.','공장 주변 여행기','제조사 문의 안내','고객사\n직접 생산하는 공장입니다.']){
    const s=page('오늘의 침구','침구 전문 온라인몰',['장바구니','이불',content]);
    assert.equal(domesticBusiness(s),undefined,content);
  }
});
test('자격증 학원과 업종 비교 사이트, 고객사, 기사 및 다른 도메인은 제외한다',()=>{
 const f=page('치킨 프랜차이즈 순위','창업비용 비교',['가맹점 모집','창업 문의','매장 찾기','메뉴 소개']);
 const valid=page('전문 노무법인','임금 체불과 노동 사건 상담',['구성원 소개','업무 분야','임금 체불 상담']);
 for(const s of [
  f,{...f,title:'치킨 강남점',description:'매장 예약과 영업시간'},
  {...valid,collectionNotice:'수집 제한'},{...valid,finalUrl:'https://other.co.kr/'},
  {...valid,finalUrl:valid.url+'blog/1'},{...valid,finalUrl:valid.url+'?articleNo=3'},
  {...valid,schemaTypes:['Article']},{...valid,title:'공인노무사 자격시험 전문학원'},
  page('자문 관리 프로그램','세무사를 위한 소프트웨어',['고객사','세무법인','기장 대리']),
  page('기업 안내','사업 소개',['고객사','노무법인','노동 사건','상담 신청']),
 ])assert.equal(domesticBusiness(s),undefined,s.title);
});
test('전문 사무소 하단의 공통 장바구니가 실제 업무를 덮지 않는다',()=>{
  const s=page('인사 노무 관리','기업 인력 운영을 위한 전문 상담',['노무법인','구성원 소개','업무 분야','노동 사건과 임금 체불','장바구니']);
  assert.equal(domesticBusiness(s)?.label,'노무·인사 자문');
});
test('본사의 사업과 부가 서비스, 납품 대상과 가맹 본부를 구별한다',()=>{
  const s=page('비상주 사무실','공유오피스와 회의실을 제공하고 홈페이지 제작 파트너 서비스도 연결합니다.',['입주 문의','회의실','사업자등록','웹사이트 제작']);
  assert.equal(domesticBusiness(s)?.label,'공유오피스·사무실 임대');
  const sauce=page('식품 제조 기업','치킨 프랜차이즈용 소스 납품업체',['가맹점 안내','업체 문의','매장 안내','창업 안내']);
  assert.notEqual(domesticBusiness(sauce)?.label,'프랜차이즈·가맹 모집');
});
test('제품명과 쇼핑 기능만으로 직접 제조를 추정하지 않는다',()=>{
  const s=page('의류 전문 쇼핑몰','매일 새로운 스타일',['원피스','블라우스','상품목록','[신상품] 직접 제작한 원피스','장바구니']);
  assert.equal(domesticBusiness(s),undefined);
});
test('법무법인의 노동 사건과 납품 업체의 창업 지원은 주업종과 분리한다',()=>{
  const law=page('가온 법무법인','노무사와 변호사가 함께하는 산재와 노동 사건 상담',['변호사 소개','민사 소송','구성원','노동 사건']);
  assert.equal(domesticBusiness(law)?.label,'법무법인·법률 서비스');
  const beans=page('커피 원두 쇼핑몰','원두를 직접 로스팅하고 카페에 납품합니다.',['가맹점 창업 문의','매장 안내','카페 창업 지원','원두 구매','장바구니']);
  assert.equal(domesticBusiness(beans)?.label,'커피 원두 제조·유통');
});
test('다른 법인으로 연결하는 안내는 현재 법인의 제공 업무로 판정하지 않는다',()=>{
  const firm=page('해솔 회계법인','재무제표 검토와 외부감사를 수행합니다.',['구성원','주요업무','기장 대리','세금 신고는 별도 법인인 해솔 세무법인으로 연결합니다.']);
  assert.equal(domesticBusiness(firm)?.label,'회계감사·재무 자문');
});
