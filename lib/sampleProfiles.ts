import type {diagnosisAxes} from './diagnosisVisuals';

// Fictional editorial inputs for the public report. These are illustrative AI
// assessments, separate from the independently computed HTML checks.
export type SampleId = 'food'|'beauty'|'clinic'|'property'|'education'|'b2b';
type Axis = typeof diagnosisAxes[number]['key'];
type Assessment = [score:number, focus:0|1|2, finding:string];
export type SampleProfile = {
  name:string; host:string; product:string; goal:string; detail:string; next:string;
  hero:string; subtitle:string; proof:string; input:string; alt:string; ad:string;
  schema?:string; missing:'title'|'description'|'both'; media:'size'|'responsive'|'alt';
  field:'label'|'type'|'anchor'; provider:string; terms:string;
  ratings: Record<Axis,Assessment>;
};

export const profiles: Record<SampleId,SampleProfile>={
  food:{
    name:'두끼연구소',provider:'소고기 전골 밀키트와 간편식 온라인 쇼핑몰을 운영합니다.',terms:'판매가 18,900원 · 냉장 배송비 3,000원', host:'duggi.example/menu/hotpot', product:'소고기 전골 밀키트', goal:'옵션 선택 후 구매',
    detail:'상품 구성', next:'인분 선택', hero:'냉장 배송 · 1팩 780g', subtitle:'소고기 전골 2인분 한 팩에 소고기와 채소, 육수를 담았습니다.',
    proof:'냉장 보관 · 수령일 기준 2일 이내 조리', input:'주문 수량', alt:'소고기 전골 밀키트 한 팩과 육수, 채소', ad:'둘이 먹는 소고기 전골, 재료 손질 없이',
    missing:'description',media:'size',field:'anchor',schema:'Product',
    ratings:{
      firstView:[52,0,'첫 문장에는 상품 이름과 인분 수가 없습니다. 포장 중량만 보고 몇 명이 먹을지 판단해야 합니다.'],
      cta:[38,2,'‘자세히 보기’만으로는 다음 화면에서 인분을 선택할 수 있다는 점이 드러나지 않습니다.'],
      copywriting:[58,1,'기본 구성과 추가 구성을 가르는 기준이 없습니다. 육수와 채소가 포함되는지 옵션에 표시하세요.'],
      trust:[82,1,'냉장 보관과 조리 기한을 안내하고 있습니다. 옵션을 고를 때도 같은 조건을 확인할 수 있게 유지하세요.'],
      conversionFlow:[49,2,'인분을 고르는 링크가 실제 옵션 영역에 닿지 않습니다. 도착 위치와 선택 후 합계를 함께 점검하세요.'],
      adLanding:[56,0,'광고에 나온 두 사람 분량이라는 조건이 도착 후 첫 문장에서 사라집니다.'],
      mobileUx:[72,1,'이미지 자리가 미리 확보되지 않았습니다. 사진을 불러올 때 옵션 위치가 밀리는지 확인하세요.'],
      seo:[63,0,'검색 제목에 상품명은 있지만 설명 태그는 비어 있습니다. 구성과 인분을 한 문장으로 정리하세요.'],
    },
  },
  beauty:{
    name:'결빛연구실',provider:'스킨케어 화장품 온라인 쇼핑몰을 운영합니다.',terms:'보습 크림 판매가 20mL 12,000원 · 50mL 24,000원', host:'gyeolbit.example/shop/cream', product:'건성 피부용 보습 크림', goal:'용량 선택 후 구매',
    detail:'용량과 제형', next:'전성분과 사용법', hero:'보습 크림 · 20mL / 50mL', subtitle:'스킨케어 공식몰에서 건성 피부용 보습 크림을 판매합니다. 세안 후 사용하는 순서와 두 가지 용량을 확인하세요.',
    proof:'전성분 · 정제수, 글리세린, 스쿠알란. 사용 순서 · 세안 후 물기를 닦고 적당량을 펴 바릅니다.',input:'구매 수량', alt:'보습 크림 휴대용 20mL와 기본 50mL 비교',ad:'세안 후 건성 피부에 바르는 보습 크림',
    missing:'title', media:'alt',field:'label',schema:'Product',
    ratings:{
      firstView:[66,0,'크림의 용량은 보이지만 사용 대상과 바르는 순서는 상세 설명까지 내려가야 알 수 있습니다.'],
      cta:[57,2,'버튼 뒤에 전성분과 사용법이 있습니다. ‘더 알아보기’만으로는 원하는 정보인지 판단하기 어렵습니다.'],
      copywriting:[42,1,'옵션 A와 B의 차이가 선택란에서 사라집니다. 실제 용량과 사용 상황을 나란히 적어 주세요.'],
      trust:[81,2,'전성분과 사용 순서를 별도 영역에 공개했습니다. 구매 전에 이 경로를 찾을 수 있게 표시하세요.'],
      conversionFlow:[51,1,'두 가지 용량을 보여준 뒤 문자로만 된 선택지를 제공합니다. 옵션과 결제 화면의 규격 표기를 맞추세요.'],
      adLanding:[62,0,'광고에서는 건성 피부를 지목했지만 랜딩 제목에는 피부 타입이 보이지 않습니다.'],
      mobileUx:[78,1,'이미지 크기는 지정돼 있습니다. 이미지를 읽지 못해도 용량을 구분할 수 있도록 대체 문구가 필요합니다.'],
      seo:[55,0,'검색 제목이 ‘홈’으로만 설정됐습니다. 제품군과 브랜드를 함께 적으면 상품을 구별할 수 있습니다.'],
    },
  },
  clinic:{
    name:'한들예시의원',provider:'초진 환자와 재진 환자를 위한 외래 진료를 제공합니다.',terms:'진료일 선택 후 예약 내용을 확인합니다.',host:'handeul.example/visit/first',product:'초진 진료 예약',goal:'초진 일정 선택',
    detail:'초진 접수 안내',next:'진료일 선택',hero:'평일 진료 · 09:00–18:00',subtitle:'초진 환자의 진료 시간과 접수 마감 시간을 확인한 뒤 가능한 날짜를 선택할 수 있습니다.',
    proof:'평일 접수 마감 17:30 · 토요일은 휴진합니다.',input:'방문 희망일',alt:'초진 환자를 위한 평일 진료와 접수 마감 시간표', ad:'처음 방문하신다면 진료일을 먼저 확인하세요',
    missing:'description',media:'responsive',field:'type',
    ratings:{
      firstView:[64,0,'평일 진료 시간은 보이지만 처음 오는 환자가 무엇부터 확인해야 할지 제목에서 알기 어렵습니다.'],
      cta:[34,2,'‘예약 완료’ 링크는 날짜 선택 영역을 가리킵니다. 일정 선택과 예약 확정을 서로 다른 단계로 표시하세요.'],
      copywriting:[58,1,'‘예약 후 방문’이라는 표현에 접수 마감이 빠졌습니다. 진료 종료 30분 전에 접수가 끝납니다.'],
      trust:[85,1,'평일 접수 마감과 토요일 휴진을 명시했습니다. 초진 안내와 시간표가 일치하는지 유지하세요.'],
      conversionFlow:[48,2,'날짜를 고르기 전에 예약을 마친 것으로 읽힙니다. 확정 안내는 예약이 확정된 뒤에만 표시하세요.'],
      adLanding:[67,0,'첫 방문 안내를 보고 들어왔지만 페이지 첫 문장은 일반적인 진료 소개입니다.'],
      mobileUx:[70,1,'진료 시간표에 휴대폰용 이미지가 설정되지 않았습니다. 좁은 화면에서 마감 시간이 읽히는지 확인하세요.'],
      seo:[59,0,'페이지 제목에는 초진 예약이 있지만 검색 설명이 없어 접수 조건을 요약하기 어렵습니다.'],
    },
  },
  property:{
    name:'여울숲 테라스',provider:'전용 59㎡와 84㎡의 공동주택을 분양합니다.',terms:'평면도 확인 후 모델하우스 방문 희망일을 접수합니다.',host:'yeoul.example/house/visit',product:'모델하우스 방문 신청',goal:'방문 희망일 접수',
    detail:'위치와 주차',next:'방문 희망일 선택',hero:'전용 59㎡ · 84㎡',subtitle:'분양 모델하우스의 평면도와 약도, 주차 위치를 확인하고 방문 희망일을 신청하세요.',
    proof:'약도 · 모델하우스는 공사 현장과 다른 장소입니다. 방문객 주차장은 안내관 옆입니다.',input:'희망 방문일',alt:'모델하우스 입구와 방문객 주차장 약도',ad:'84㎡ 평면도와 모델하우스 위치 확인',
    missing:'title',media:'size',field:'anchor',
    ratings:{
      firstView:[41,0,'첫 문장에는 평면도와 견본주택 정보가 보이지 않습니다. 방문을 판단할 자료를 먼저 안내해 주세요.'],
      cta:[53,2,'‘관심 고객 등록’은 연락처만 남기는 절차로 읽힙니다. 다음 화면에서 희망일을 선택한다는 사실을 알리세요.'],
      copywriting:[64,1,'‘찾아오시는 길’의 목적지가 현장인지 모델하우스인지 알기 어렵습니다.'],
      trust:[78,1,'모델하우스와 공사 현장이 다르다는 안내가 있습니다. 지도 제목에도 목적지를 명시해 주세요.'],
      conversionFlow:[47,2,'신청 영역으로 이동하는 링크의 도착 지점이 비어 있습니다. 희망일 접수와 확정도 구분하세요.'],
      adLanding:[57,0,'광고에서는 84㎡ 평면도를 안내하지만 첫 화면에는 면적 단위만 표시됩니다.'],
      mobileUx:[68,1,'약도에 크기 정보가 없어 로딩 중 방문 버튼이 밀릴 수 있습니다.'],
      seo:[55,0,'검색 제목이 단지나 방문 목적을 설명하지 못합니다. 위치 안내 페이지와 청약 페이지를 구분하세요.'],
    },
  },
  education:{
    name:'한칸 실습학교',provider:'광고주를 대상으로 마케팅 실습 교육 과정을 운영합니다.',terms:'수강 정원 8명 · 강사와 함께하는 대면 수업',host:'hankan.example/course/meta',product:'첫 메타 광고 실습',goal:'수업 일정 문의',
    detail:'실습 준비물',next:'개강 일정 문의',hero:'입문 과정 · 실습 2시간',subtitle:'처음 광고를 운영하는 사업자를 위한 메타 광고 교육입니다. 수업 일정과 노트북 준비 사항을 확인하세요.',
    proof:'개인 노트북과 로그인이 가능한 광고 계정이 필요합니다. 일정 문의 후 수강 여부를 결정합니다.',input:'희망 수업일',alt:'노트북과 광고 계정 준비물 안내',ad:'광고가 처음인 사장님을 위한 두 시간 실습',
    missing:'description',media:'responsive',field:'label',
    ratings:{
      firstView:[60,0,'입문 과정이라고 표시했지만 수업 제목만으로는 어떤 도구를 실습하는지 알기 어렵습니다.'],
      cta:[51,2,'신청을 누르면 일정 문의로 이어집니다. 등록이나 결제로 오해하지 않도록 첫 행동을 적어 주세요.'],
      copywriting:[45,1,'‘개인 준비물’만으로는 노트북과 로그인 가능한 광고 계정이 필요하다는 사실이 전달되지 않습니다.'],
      trust:[80,1,'실습 시간과 준비물은 상세 안내에서 확인할 수 있습니다. 신청 전에 같은 조건을 보여 주세요.'],
      conversionFlow:[64,2,'희망 수업일은 입력 예시로만 표시돼 값을 적으면 항목의 이름이 사라집니다.'],
      adLanding:[66,0,'광고에서 밝힌 대상과 실습 주제를 첫 화면에서도 확인할 수 있어야 합니다.'],
      mobileUx:[72,1,'준비물 안내 이미지가 한 가지 크기로 제공됩니다. 작은 화면에서 준비물이 읽히는지 확인하세요.'],
      seo:[58,0,'수업 상세 페이지의 검색 설명이 비어 있습니다. 수준과 실습 내용을 먼저 요약해 주세요.'],
    },
  },
  b2b:{
    name:'레이어웍스 랩',provider:'기업용 시제품과 산업용 부품을 직접 제조합니다.',terms:'3D 프린팅 정밀 부품 제작 · 소재와 수량에 따라 제작 기간이 달라집니다.',host:'layerworks.example/print/quote',product:'시제품 3D 출력 견적',goal:'도면 첨부 후 견적 요청',
    detail:'도면과 수량',next:'견적 요청',hero:'시제품 제작 · 소량 주문',subtitle:'3D 프린팅으로 시제품을 제작합니다. 도면 파일과 희망 수량을 보내면 담당자가 제작 가능 여부를 확인합니다.',
    proof:'도면은 STEP 또는 STL 형식으로 20MB까지 첨부할 수 있습니다. 담당자가 접수 후 제작 범위를 안내합니다.',input:'희망 제작 수량',alt:'도면과 3D 프린팅으로 제작한 시제품 비교',ad:'도면으로 시제품 출력 견적 받기',
    missing:'both',media:'alt',field:'type',schema:'Service',
    ratings:{
      firstView:[52,0,'회사 소개 문구에는 출력 방식이 없습니다. 시제품을 의뢰하려는 담당자가 바로 알아볼 수 있게 쓰세요.'],
      cta:[56,2,'버튼이 ‘제출’로만 표시돼 도면이 함께 접수되는지 알기 어렵습니다.'],
      copywriting:[61,1,'‘자료’의 범위가 모호합니다. 제출할 도면 형식과 크기 제한을 입력란 옆에 적으세요.'],
      trust:[82,1,'도면 형식과 용량, 접수 후 확인 절차가 안내돼 있습니다. 담당자의 검토 범위를 과장하지 마세요.'],
      conversionFlow:[39,2,'도면을 고르는 보조 버튼의 유형이 생략돼 제출 동작과 충돌할 수 있습니다. 실제 파일 선택부터 확인하세요.'],
      adLanding:[62,0,'광고에는 도면을 활용한 견적이 강조돼 있지만 랜딩 제목에서는 이 업무를 확인할 수 없습니다.'],
      mobileUx:[68,1,'시제품과 도면이 이미지로만 구분됩니다. 화면을 읽어 주는 도구에서도 구분할 수 있게 설명을 추가하세요.'],
      seo:[46,0,'검색 제목이 ‘홈’이고 설명이 비어 있습니다. 제작 방식과 요청에 필요한 정보를 함께 적으세요.'],
    },
  },
};
