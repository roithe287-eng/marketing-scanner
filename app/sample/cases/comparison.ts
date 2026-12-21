import { rate, type Comparison, type SiteScore, type Task } from '@/lib/lab';
import { profiles } from '@/lib/sampleProfiles';
import { caseInfo, type CaseId } from '@/lib/resultCases';

// The comparison tool checks for a signal in HTML. A generic title such as "홈" is present
// even if the separate copy review recommends improving its content.
const labels = [
  ['검색 제목', '메타 설명', '대표 주소'],
  ['주제 제목 H1', '소제목 H2', '문서 언어'],
  ['기기 너비 대응', '확대 허용 설정', '화면별 이미지'],
  ['행동 버튼', '문의·구매 경로', '링크 이름'],
  ['연락처 단서', '운영 주체', '이용·개인정보 안내'],
  ['공유 제목', '공유 설명', '공유 이미지'],
] as const;
type Group = [string, string, string];
type Evidence = [Group, Group, Group, Group, Group, Group];
type Page = { name: string; url: string; rows: Evidence };
const width = '화면 너비에 맞춤';
const zoom = '확대 가능';
const language = '한국어';
const privacy = '개인정보 처리방침';

function original(id: CaseId): Page {
  const info = caseInfo[id];
  const { url, name, headline, cta, product } = info;
  const p = id === 'bedding' ? undefined : profiles[id];
  const title = !p || p.missing === 'description' ? product + ' | ' + name : '홈';
  const summary = p ? (p.missing === 'title' ? p.subtitle : '') : 'SS와 Q 두 가지 크기의 워싱 순면 차렵이불';
  const rows: Evidence = [
    [title, summary, url],
    [headline, p ? p.detail + ' · ' + p.next : '크기 안내 · 구성품', language],
    [width, zoom, p && p.media !== 'responsive' ? '640px · 320px' : ''],
    [cta, info.kind === 'commerce' ? '주문 화면 링크' : '입력 폼', '링크에 문구 표시'],
    ['', '', ''],
    [title, summary, ''],
  ];
  return { name, url, rows };
}

// Two distinct fictional competing pages per market. A blank means no captured evidence.
const peers: Record<CaseId, [Page, Page]> = {
  food: [
    {
      name: '담솥상회',
      url: 'https://damsot.example/jeongol',
      rows: [
        [
          '담솥상회 소고기 전골 2인용',
          '고기와 육수를 한 팩에 담은 냉장 전골입니다.',
          'https://damsot.example/jeongol',
        ],
        ['두 사람이 먹는 한우 전골', '재료 구성 · 끓이는 순서 · 배송 안내', language],
        [width, zoom, '한우전골 480px · 960px'],
        ['2인분 담기', '장바구니 링크', '재료표 내려받기'],
        ['교환 문의 전화', '담솥상회 사업자 정보', privacy],
        ['두 사람의 저녁, 담솥 전골', '손질한 채소와 육수 포함', '전골 한 상 사진'],
      ],
    },
    {
      name: '채움찬',
      url: 'https://chaeumchan.example/pot',
      rows: [
        ['버섯 소고기 전골 | 채움찬', '원산지와 1인당 분량을 확인하고 포장 수량을 고르세요.', ''],
        ['버섯 소고기 전골 850g', '영양 정보 · 냉장 보관법', language],
        [width, zoom, ''],
        ['인분별 구성 보기', '수량 선택 폼', ''],
        ['배송 문의 채팅', '채움찬 대표자 표기', '식품 교환 약관'],
        ['채움찬 전골 밀키트', '한 팩 기준 2인분', '재료별 분리 포장 사진'],
      ],
    },
  ],
  beauty: [
    {
      name: '수담 스킨',
      url: 'https://sudam.example/cream',
      rows: [
        [
          '보습 크림 50mL | 수담',
          '세안 후 바르는 건성 피부용 크림과 전체 성분을 확인하세요.',
          'https://sudam.example/cream',
        ],
        ['건성 피부용 데일리 크림', '피부 타입 · 성분 · 사용 순서', language],
        [width, zoom, '제형 360px · 720px'],
        ['50mL 구매하기', '바로 구매 링크', '성분 목록 펼치기'],
        ['제품 상담 채팅', '수담 스킨 사업자 정보', privacy],
        ['수담 데일리 보습 크림', '건성 피부용 50mL 단품', '뚜껑을 연 크림 용기'],
      ],
    },
    {
      name: '봄결',
      url: 'https://bomgyeol.example/moisture',
      rows: [
        [
          '봄결 여행용 크림',
          '휴대용과 정품의 용량별 가격을 안내합니다.',
          'https://bomgyeol.example/moisture',
        ],
        ['작은 가방에 담는 보습 크림', '용량 비교 · 사용 기한', ''],
        [width, zoom, '용량 비교 400px · 800px'],
        ['20mL 선택하기', '옵션 선택 폼', '두 가지 용량 비교'],
        ['고객센터 이메일', '', '회원 이용약관'],
        ['봄결 트래블 크림', '', '휴대용과 기본 용기 비교 사진'],
      ],
    },
  ],
  bedding: [
    {
      name: '매일의침실',
      url: 'https://maeilroom.example/cotton',
      rows: [
        [
          '워싱 순면 사계절 이불 | 매일의침실',
          '이불 단품과 세트의 구성 차이를 안내합니다.',
          'https://maeilroom.example/cotton',
        ],
        ['침대 폭에 맞는 차렵이불', '실측 크기 · 세트 구성 · 세탁법', language],
        [width, zoom, '침실 연출 480px · 1200px'],
        ['침대별 크기 고르기', '침대 규격 선택 폼', '사이즈 가이드 열기'],
        ['주문 상담 전화', '매일의침실 사업자 정보', privacy],
        ['순면 이불 크기 안내', '싱글부터 퀸까지 크기 비교', '침대별 이불 폭 비교 사진'],
      ],
    },
    {
      name: '포근한칸',
      url: 'https://pogeun.example/duvet',
      rows: [
        ['포근한칸 순면 차렵이불', '', 'https://pogeun.example/duvet'],
        ['면 100% 차렵이불', '세탁기 사용법 · 베개커버 추가', language],
        [width, '', '모바일 침구 사진 384px · 768px'],
        ['이불 단품 담기', '장바구니 링크', '세트 추가 금액 보기'],
        ['교환 접수 이메일', '포근한칸 대표자 표기', '반품 및 교환 약관'],
        ['포근한칸 차렵이불', '베개커버 별도 선택', ''],
      ],
    },
  ],
  clinic: [
    {
      name: '온유예시의원',
      url: 'https://onyu.example/first',
      rows: [
        [
          '초진 접수 안내 | 온유예시의원',
          '요일별 접수 마감과 첫 방문 준비물을 확인하세요.',
          'https://onyu.example/first',
        ],
        ['처음 방문하는 분께', '접수 시간 · 준비물 · 오시는 길', language],
        [width, zoom, '주차 약도 320px · 640px'],
        ['초진 일정 확인', '초진 예약 폼', '주차 안내 열기'],
        ['대표 전화', '온유예시의원 기관명', privacy],
        ['온유예시의원 첫 방문 안내', '접수 마감 시간과 찾아오는 길', '접수 데스크 사진'],
      ],
    },
    {
      name: '늘봄예시의원',
      url: 'https://neulbom.example/hours',
      rows: [
        ['늘봄예시의원 진료시간', '오전과 오후의 접수 시간을 나눠 안내합니다.', ''],
        ['진료 시간과 휴진일', '오전 접수 · 오후 접수', language],
        [width, zoom, '진료 시간표 480px · 960px'],
        ['접수 문의 전화하기', '전화 연결', ''],
        ['접수처 전화', '늘봄예시의원 기관명', ''],
        ['늘봄예시의원 진료 안내', '요일별 접수 시간', '건물 입구 사진'],
      ],
    },
  ],
  property: [
    {
      name: '강빛마루',
      url: 'https://gangbit.example/visit',
      rows: [
        ['강빛마루 모델하우스', '방문 희망일과 주차 위치를 확인하세요.', 'https://gangbit.example/visit'],
        ['주택 전시관 방문 안내', '전용면적별 평면도 · 전시관 약도', language],
        [width, zoom, '평면도 640px · 1440px'],
        ['방문 날짜 선택', '방문 신청 폼', '전시관 약도 크게 보기'],
        ['분양 문의 전화', '강빛마루 시행사 법인명', privacy],
        ['강빛마루 전시관 약도', '현장과 전시관 주소를 따로 표시합니다.', '전시관 진입로 약도'],
      ],
    },
    {
      name: '새뜰파크',
      url: 'https://saetteul.example/plan',
      rows: [
        [
          '새뜰파크 84㎡ 평면도',
          '타입별 구조와 방문 가능 시간을 살펴보세요.',
          'https://saetteul.example/plan',
        ],
        ['새뜰파크 세대 안내', '', '한국어'],
        [width, zoom, ''],
        ['상담 일정 정하기', '상담 신청 링크', '타입별 평면도 다운로드'],
        ['모델하우스 상담 전화', '새뜰파크 사업자 정보', '신청 정보 이용약관'],
        ['새뜰파크 방문 상담', '평면도 확인 후 시간 선택', '84㎡ 공간 구성도'],
      ],
    },
  ],
  b2b: [
    {
      name: '조형팩토리',
      url: 'https://formco.example/print',
      rows: [
        [
          '정밀 3D 시제품 출력 | 조형팩토리',
          '도면 형식과 재질을 먼저 확인한 뒤 견적을 요청하세요.',
          'https://formco.example/print',
        ],
        ['한 개부터 맡기는 시제품 출력', '지원 도면 · 소재 · 표면 마감', language],
        [width, zoom, '출력 사례 360px · 900px'],
        ['견적용 도면 첨부', '도면 접수 폼', '제작 규격표 내려받기'],
        ['영업팀 이메일', '조형팩토리 법인명', privacy],
        ['조형팩토리 도면 접수', '소재와 수량을 지정해 견적 요청', '시제품과 설계 도면 사진'],
      ],
    },
    {
      name: '단면설계소',
      url: 'https://danmyeon.example/quote',
      rows: [
        [
          '단면설계소 시제품 제작 견적',
          '도면 없이 문의할 때 필요한 치수와 자료를 안내합니다.',
          'https://danmyeon.example/quote',
        ],
        ['산업용 부품 시제품 제작', '가공 범위 · 수량별 납기', language],
        [width, zoom, ''],
        ['견적 상담 메일 보내기', '문의 이메일 링크', '제작 공정 보기'],
        ['기술 문의 이메일', '단면설계소 대표자 정보', '도면 보관 및 이용약관'],
        ['단면설계소 부품 제작', '치수와 수량을 적어 견적 상담', ''],
      ],
    },
  ],
};

function fixes(id: CaseId): Record<string, Task> {
  const info = caseInfo[id];
  const subject = info.product;
  const contact = {
    food: '냉장 배송과 교환 문의',
    beauty: '성분 및 사용법 문의',
    bedding: '크기 교환 문의',
    clinic: '초진 접수 문의',
    property: '모델하우스 위치 문의',
    b2b: '도면 형식 문의',
  }[id];
  const photo = id === 'bedding' ? 'SS와 Q의 실제 폭 비교 사진' : profiles[id].alt;
  const action = info.kind === 'commerce' ? '주문' : '접수';
  return {
    '연락처 단서': {
      owner: '운영자',
      edit: contact + ' 채널과 운영 시간을 함께 적으세요.',
      check: '휴대폰에서 해당 채널로 연결되는지 확인하세요.',
    },
    '운영 주체': {
      owner: '운영자',
      edit: info.name + '의 운영 주체를 페이지 하단에 명시하세요.',
      check: '공식 등록 정보와 명칭을 대조하세요.',
    },
    '이용·개인정보 안내': {
      owner: '운영자',
      edit: action + ' 정보 입력란 옆에 이용 조건과 개인정보 처리 안내를 연결하세요.',
      check: action + ' 전에 안내를 펼쳐볼 수 있는지 확인하세요.',
    },
    '메타 설명': {
      owner: '마케터',
      edit:
        '검색 설명에서 ' +
        subject +
        '의 조건을 알려 주세요. ‘' +
        info.after[1] +
        '’처럼 구체적으로 적어 보세요.',
      check: '검색 설명과 실제 안내가 일치하는지 확인하세요.',
    },
    '공유 설명': {
      owner: '마케터',
      edit: '메신저로 공유할 때 ‘' + info.after[0] + '’ 문구가 보이도록 설정하세요.',
      check: '공유 미리보기에서 핵심 정보가 잘리지 않는지 확인하세요.',
    },
    '공유 이미지': {
      owner: '디자이너',
      edit: '공유 카드의 이미지로 ‘' + photo + '’ 활용을 검토하세요.',
      check: '작은 썸네일에서도 내용을 구별할 수 있는지 확인하세요.',
    },
    '화면별 이미지': {
      owner: '개발자',
      edit: subject + ' 페이지에 모바일용 이미지와 큰 화면용 이미지를 함께 지정하세요.',
      check: '화면 크기에 따라 알맞은 원본을 불러오는지 확인하세요.',
    },
  };
}

export function caseComparison(id: CaseId): Comparison {
  const sites = [original(id), ...peers[id]].map(({ name, url, rows }): SiteScore => ({
    name,
    url,
    industry: caseInfo[id].label,
    axes: rows.map((values, i) => ({
      score: rate(values.filter(Boolean).length, values.length),
      facts: values.map((value, j) => ({ label: labels[i][j], found: !!value, value })),
    })),
    total: rate(rows.flat().filter(Boolean).length, rows.flat().length),
  }));
  const guidance = fixes(id);
  const tasks = sites[0].axes.flatMap(({ facts }, axis) =>
    facts.flatMap(({ found, label }) => (found ? [] : [{ axis, label, ...guidance[label] }])),
  );
  return { sites, tasks };
}
