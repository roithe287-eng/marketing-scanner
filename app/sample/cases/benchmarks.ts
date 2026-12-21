import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { caseInfo, type CaseId } from '@/lib/resultCases';
import type { IndustryBenchmark, IndustryMetric } from '@/lib/reportSchema';
import type { Task } from '@/lib/lab';

type Axis = (typeof diagnosisAxes)[number]['key'];
type Reference = [average: number, p90: number, edit: string, check: string];
type CaseScale = {
  segment: IndustryBenchmark['category'];
  label: string;
  size: number;
  axes: Record<Axis, Reference>;
};

const owners: Record<Axis, string> = {
  firstView: '디자이너', cta: '기획자', copywriting: '마케터', trust: '운영자',
  conversionFlow: '개발자', adLanding: '마케터', mobileUx: '디자이너', seo: '개발자',
};

// Illustrative cohorts only. The measured path receives a saved benchmark directly.
const scales: Record<CaseId, CaseScale> = {
  food: {
    segment:'food', label:'밀키트 전문몰', size:86,
    axes:{
      firstView:[73,88,'전골 사진 옆에 ‘소고기 전골 2인분 · 780g’을 넣으세요.','처음 들어온 사람이 한 팩의 인분 수를 바로 말할 수 있나요?'],
      cta:[76,91,'‘자세히 보기’를 ‘인분 수 선택하기’로 바꾸고 옵션에 연결하세요.','버튼을 누르면 인분을 선택하는 칸이 바로 보이나요?'],
      copywriting:[71,86,'기본 구성에 들어가는 소고기·채소·육수를 한 줄에 적으세요.','별도로 사야 하는 재료와 기본 재료가 구분되나요?'],
      trust:[74,89,'냉장 보관과 수령 후 조리 기한을 배송 안내에도 남겨 두세요.','옵션과 배송 안내의 조리 기한이 같나요?'],
      conversionFlow:[72,90,'주문 수량을 바꿀 때 추가되는 냉장 배송비와 총액을 함께 갱신하세요.','한 팩을 골랐을 때 18,900원과 배송비 3,000원이 구분되나요?'],
      adLanding:[74,87,'광고의 ‘둘이 먹는 전골’을 첫 문장 ‘소고기 전골 2인분’과 연결하세요.','광고에서 기대한 분량이 첫 화면에 그대로 보이나요?'],
      mobileUx:[68,85,'메뉴 사진을 불러오기 전부터 사진 높이를 확보하세요.','느린 연결에서도 누르려던 수량 버튼이 밀리지 않나요?'],
      seo:[72,88,'검색 설명에 소고기 전골·2인분·육수 포함을 요약하세요.','페이지 제목과 검색 설명이 같은 제품과 인분을 가리키나요?'],
    },
  },
  beauty: {
    segment:'beauty', label:'스킨케어 공식몰', size:132,
    axes:{
      firstView:[75,90,'보습 크림명 옆에 건성 피부용이라는 점과 사용 시점을 붙이세요.','세안 후 사용하는 제품이라는 점을 한눈에 찾을 수 있나요?'],
      cta:[70,86,'‘더 알아보기’ 대신 ‘전성분과 사용법 보기’로 다음 화면을 예고하세요.','버튼을 누르면 성분 목록과 바르는 순서를 모두 볼 수 있나요?'],
      copywriting:[78,92,'옵션 A와 B를 ‘휴대용 20mL’와 ‘기본 50mL’로 바꾸세요.','보이는 옵션 이름만으로 두 용량을 구별할 수 있나요?'],
      trust:[77,89,'전성분을 선택 버튼 곁에서도 확인할 수 있게 유지하세요.','휴대용과 기본 용량 모두 해당 제품의 성분표를 열 수 있나요?'],
      conversionFlow:[73,88,'용량을 바꾸면 가격과 장바구니의 옵션 이름까지 바뀌게 하세요.','50mL를 고르면 결제 직전에도 50mL와 24,000원이 함께 보이나요?'],
      adLanding:[76,91,'광고에 적힌 ‘건성 피부’가 상품명과 사용법에도 이어지도록 정리하세요.','광고를 누른 뒤 사용 대상과 제형을 다시 검색할 필요가 없나요?'],
      mobileUx:[75,89,'크림 용기 사진에 용량을 포함한 대체 문구를 붙이세요.','이미지가 뜨지 않아도 몇 mL 제품인지 알 수 있나요?'],
      seo:[69,85,'‘홈’ 대신 검색 제목에 건성 피부용 보습 크림과 브랜드명을 적으세요.','브라우저 탭에서도 공식몰 홈과 제품 상세가 구분되나요?'],
    },
  },
  bedding: {
    segment:'commerce', label:'침구 전문몰', size:74,
    axes:{
      firstView:[72,86,'첫 사진에 ‘워싱 순면 차렵이불 단품’을 적으세요.','침대 전체 사진을 보더라도 판매하는 구성품을 알 수 있나요?'],
      cta:[69,83,'‘선택하기’를 ‘크기별 가격 확인하기’로 고치세요.','누른 뒤 SS와 Q의 가격이 나란히 보이나요?'],
      copywriting:[74,88,'‘사이즈 1 / 2’ 대신 각 규격과 가로·세로를 cm로 표기하세요.','150×200cm가 SS라는 점을 즉시 찾을 수 있나요?'],
      trust:[76,87,'베개커버는 별도인 점을 사진과 옵션 옆에도 밝혀 주세요.','옵션을 펼쳤을 때도 단품이라는 표시가 남아 있나요?'],
      conversionFlow:[77,90,'크기를 선택한 뒤 규격과 결제 금액을 한 묶음으로 보여 주세요.','Q를 선택하면 200×230cm와 79,000원이 함께 표시되나요?'],
      adLanding:[71,84,'광고에서 본 SS와 Q 비교를 사진 바로 아래로 옮기세요.','광고에서 본 두 가지 크기를 모두 비교할 수 있나요?'],
      mobileUx:[67,82,'폭이 좁을 때는 크기표를 SS와 Q 두 줄로 나누세요.','가로로 밀지 않고 치수와 가격을 함께 읽을 수 있나요?'],
      seo:[65,83,'검색 제목에는 소재와 품목을 남기고 설명에 두 규격을 추가하세요.','워싱 순면 차렵이불과 베개커버 상품이 검색 문구로 구분되나요?'],
    },
  },
  clinic: {
    segment:'medical', label:'초진 예약 페이지', size:63,
    axes:{
      firstView:[69,84,'첫 문장에 초진 안내와 진료일 확인 경로를 넣으세요.','처음 방문할 사람이 첫 화면에서 초진 안내를 찾을 수 있나요?'],
      cta:[74,89,'날짜를 고르기 전 버튼은 ‘예약 가능한 날짜 보기’로 바꾸세요.','날짜를 고르기도 전에 예약이 확정된 것처럼 보이지 않나요?'],
      copywriting:[67,82,'‘접수 17시 30분 마감’과 ‘진료 18시 종료’를 따로 표기하세요.','접수 마감과 진료 종료의 차이가 바로 보이나요?'],
      trust:[76,85,'토요일 휴진과 평일 접수 마감을 예약 달력에서도 확인할 수 있게 하세요.','시간표와 날짜 선택 화면에서 휴진일이 일치하나요?'],
      conversionFlow:[68,86,'일정 선택과 예약 확정 단계를 구분하고, 확정된 뒤에만 완료를 알리세요.','선택한 날짜를 최종 확인 전에 수정할 수 있나요?'],
      adLanding:[72,88,'첫 방문 안내에서 곧바로 초진 가능 날짜를 확인할 수 있게 연결하세요.','첫 방문 안내를 누르면 초진과 재진 경로가 구분되나요?'],
      mobileUx:[65,82,'모바일에서는 시간표 이미지 아래에도 접수 마감 시간을 적으세요.','화면을 확대하지 않아도 마감 시간과 휴진일이 보이나요?'],
      seo:[66,84,'검색 설명에 초진 일정 확인과 접수 마감 안내가 있음을 적으세요.','검색 제목과 설명이 모두 초진 예약 안내를 가리키나요?'],
    },
  },
  property: {
    segment:'realestate',label:'모델하우스 방문 접수',size:48,
    axes:{
      firstView:[75,91,'59㎡와 84㎡ 평면도를 첫 화면에서 바로 열 수 있게 하세요.','방문 신청을 하기 전에도 원하는 타입의 평면도를 볼 수 있나요?'],
      cta:[68,85,'‘관심 고객 등록’ 대신 ‘방문 희망일 선택하기’를 쓰세요.','누르면 희망일 선택 화면이 바로 열리나요?'],
      copywriting:[70,87,'‘찾아오시는 길’을 ‘모델하우스 위치와 주차 안내’로 구체화하세요.','모델하우스와 공사 현장을 구별할 수 있나요?'],
      trust:[71,87,'지도와 방문 확인 화면 모두에 안내관 옆 주차장 위치를 표시하세요.','지도에서 선택한 목적지가 모델하우스인가요?'],
      conversionFlow:[72,88,'희망일 접수와 방문 확정을 나눠 안내하고 날짜 선택 링크를 점검하세요.','희망일을 제출하면 확정 여부와 다음 안내가 구분돼 보이나요?'],
      adLanding:[76,92,'84㎡ 평면도를 내세운 광고는 해당 타입을 먼저 펼쳐 주세요.','광고를 누른 직후 84㎡ 평면도를 볼 수 있나요?'],
      mobileUx:[65,81,'약도가 로딩되는 동안에도 방문 신청 버튼 위치를 고정하세요.','약도가 나타난 뒤 버튼을 다시 찾아야 하지는 않나요?'],
      seo:[62,82,'검색 제목에 단지명과 모델하우스 방문 안내를 함께 적으세요.','방문 안내와 청약 페이지를 검색 결과에서 구별할 수 있나요?'],
    },
  },
  b2b: {
    segment:'manufacturing',label:'시제품 제작 견적',size:39,
    axes:{
      firstView:[67,83,'첫 제목에 3D 출력과 도면 견적 요청을 함께 적으세요.','담당자가 첫 화면에서 제작 방식과 의뢰 방법을 찾을 수 있나요?'],
      cta:[69,82,'‘제출’을 ‘도면 첨부 후 견적 요청’으로 바꾸세요.','누르기 전에 파일과 수량을 함께 보낸다는 점이 보이나요?'],
      copywriting:[68,82,'파일 선택 옆에 ‘STEP 또는 STL · 최대 20MB’를 쓰세요.','의뢰자가 올릴 수 있는 파일 형식과 용량을 미리 알 수 있나요?'],
      trust:[74,86,'접수 뒤 담당자가 검토할 항목을 소재·수량·제작 가능 여부로 구체화하세요.','접수와 제작 확정을 구분하며 납기를 미리 보장하지 않나요?'],
      conversionFlow:[75,88,'도면 선택과 견적 제출을 분리하고 첨부한 파일명을 보여 주세요.','파일을 고르기만 했는데 접수까지 진행되는 문제는 없나요?'],
      adLanding:[69,85,'도면으로 견적을 받는다는 광고 아래에 도면 첨부 경로를 연결하세요.','회사 소개를 거치지 않고 견적 요청을 시작할 수 있나요?'],
      mobileUx:[62,78,'도면과 완성 시제품 사진에 서로 다른 설명을 붙이세요.','사진을 보지 않아도 도면과 출력물의 차이가 전달되나요?'],
      seo:[71,86,'페이지 제목과 설명에 3D 프린팅·시제품·도면 견적을 넣으세요.','브라우저 탭에서 일반 회사 소개와 견적 요청이 구분되나요?'],
    },
  },
};

export function caseBenchmark(id: CaseId): IndustryBenchmark {
  const scale = scales[id];
  const metrics = diagnosisAxes.map(({key,label}):IndustryMetric=>{
    const ours = caseInfo[id].scores[key];
    const [average, topTen] = scale.axes[key];
    const gapVsAverage = ours-average;
    return { key, label, ours, average, topTen, gapVsAverage, gapVsTopTen:ours-topTen,
      status: ours>=topTen?'above_top':ours>=average?'above_avg':gapVsAverage<=-20?'critical':'below_avg'};
  });
  return {methodVersion:2,category:scale.segment,categoryLabel:scale.label,sampleSize:scale.size,hasSufficientSample:true,
    summary:'가상 사례입니다. 예시 점수를 같은 업종의 가상 표본과 비교했습니다.',metrics};
}

export function caseBenchmarkGuides(id:CaseId): Record<Axis,Task> {
  return Object.fromEntries(diagnosisAxes.map(({key})=>{
    const [, , edit, check]=scales[id].axes[key];
    return [key,{owner:owners[key],edit,check}];
  })) as Record<Axis,Task>;
}
