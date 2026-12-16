// Recommended next steps are separate from observed page links.
type Guide = {proof:string; action:string};
const guides = new Map<string,Guide>();
function add(keys:string[],proof:string,action:string){
  for(const key of keys)guides.set(key,{proof,action});
}
add(['chip','electronic','homeTech','optics','sensor'],
  '제품군별로 용도와 규격을 표로 묶고 모델별 사양서와 개정일을 함께 보여 주세요.',
  '모델명과 적용 환경을 선택한 뒤 샘플이나 기술 자료를 요청할 수 있게 하세요.');
add(['chipgear','chipPart','chipTest','batteryGear','machines','valve','automation','industrial'],
  '적용 공정, 호환 장비, 처리 조건을 나란히 보여 주세요. 성능 수치는 측정 조건을 함께 적으세요.',
  '공정과 장비 모델을 선택하면 호환성 확인이나 기술 상담을 요청할 수 있게 하세요.');
add(['batteryMat','materials','ceramic','steel','metal','surface','packaging','adMaterials'],
  '소재별 용도와 물성, 시험 기준을 비교하고 최신 규격서의 발행일을 표시하세요.',
  '필요 규격과 예상 사용량을 받아 샘플 요청과 대량 견적을 나눠 접수하세요.');
add(['devices','dentalGear','medAI','healthIT'],
  '사용 대상과 적용 환경, 연동 조건을 구분하고 해당 제품의 공식 기술 자료를 연결하세요.',
  '장비 도입 상담과 기술 지원을 나누고 필요한 모델명과 설치 환경을 먼저 안내하세요.');
add(['pharma','research','healthCo'],
  '제품이나 연구 분야별로 공개할 수 있는 진행 단계, 자료 출처와 갱신일을 함께 표시하세요.',
  '제품 정보 조회, 공동 연구, 사업 제휴를 구분해 담당 부서와 문의 방법을 안내하세요.');
add(['security','software','industryIT','data','network','traffic','payments'],
  '대상 업무와 연동 환경을 표시하고 도입 사례마다 적용 범위와 확인된 결과를 나눠 보여 주세요.',
  '서비스 소개에서 데모나 도입 상담으로 연결하고 사용 규모와 필요한 기능을 선택하도록 하세요.');
add(['marine','autoParts','flight','power','fire','hvac','build','enterprise','construction'],
  '적용 현장과 사용 조건을 먼저 보여 주고 규격별 자료와 납품·시공 범위를 구분하세요.',
  '제품 선정과 현장 견적을 나눠 안내하고 상담 전에 준비할 사양과 일정을 알려 주세요.');
add(['contractCare','cosmetics','specialFood','foodCo'],
  '제품 유형과 개발 범위, 주문 단위와 생산 기간을 구분해 비교할 수 있게 하세요.',
  '제품 구매와 위탁 생산 문의가 함께 있다면 별도 경로로 나누고 샘플 요청 조건을 알려 주세요.');
add(['games','experience','media','mediaCast','educationCo'],
  '대표 콘텐츠마다 이용 대상과 지원 환경, 공개 상태를 정리해 상세 화면과 연결하세요.',
  '콘텐츠 체험과 사업 제휴를 분리하고 각 경로에서 필요한 절차를 알려 주세요.');
export function industryGuide(key:string){return guides.get(key);}
