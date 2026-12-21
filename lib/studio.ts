import { shareText, type ScannerBrief } from './briefText';
import type { MarketingReport } from './reportSchema';
import type { TaskQuote } from './taskSource';

export const roles = ['마케터', '디자이너', '개발자'] as const;
export const phases = ['수정 요청', '오류 재현', '배포 검수'] as const;
export const surfaces = ['hero', 'cta', 'form', 'media'] as const;
export type Surface = (typeof surfaces)[number];
export type Pin = { x: number; y: number; origin: 'ai' | 'manual' };
export type Marks = Record<string, Pin>;
export type Scenario = { spend: string; visits: string; rate: string; goal: string };
export const blank: Scenario = { spend: '', visits: '', rate: '', goal: '' };
export const scenarioFields = {
  spend: '광고비 (원)',
  visits: '유입 (방문 수)',
  rate: '현재 전환율 (%)',
  goal: '목표 전환율 (%)',
};
export function scenario(input: Scenario) {
  const errors: Partial<Scenario> = {};
  const parse = (key: keyof Scenario) => {
    const raw = input[key].trim(),
      pct = key === 'rate' || key === 'goal';
    if (!raw) return null;
    const n = Number(raw.replace(/,/g, ''));
    const valid = pct ? /^(?:\d+|\d*\.\d{1,4})$/.test(raw) : /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw);
    if (!valid || !Number.isFinite(n) || n > (pct ? 100 : 1e12) || (key === 'visits' && n === 0)) {
      errors[key] = pct
        ? '0~100 사이로 소수 넷째 자리까지 입력하세요.'
        : key === 'visits'
          ? '1~1조 사이의 방문 수를 입력하세요.'
          : '0~1조 사이의 원 단위 금액을 입력하세요.';
      return null;
    }
    return n;
  };
  const spend = parse('spend'),
    visits = parse('visits'),
    rate = parse('rate'),
    goal = parse('goal');
  if (spend === null || visits === null || rate === null || goal === null) return { errors, data: null };
  const base = (visits * rate) / 100,
    target = (visits * goal) / 100;
  const cpa = (n: number) => (n ? spend / n : null);
  return {
    errors,
    data: {
      base,
      target,
      extra: target - base,
      delta: goal - rate,
      baseCpa: cpa(base),
      targetCpa: cpa(target),
      cost: spend / visits,
    },
  };
}

export function direction(report: MarketingReport) {
  const { layout, accent, sections } = report.landingDraft ?? {};
  const { firstView, cta, trust } = report.diagnosis;
  return {
    layout: layout ?? (cta < firstView ? 'action' : trust < firstView ? 'guide' : 'intro'),
    accent: accent ?? 'blue',
    sections: sections ?? [],
    generated: !!report.landingDraft,
  };
}
export function locate(id: string): Surface | undefined {
  if (['edit-hero', 'page-heading'].includes(id)) return 'hero';
  if (['edit-cta', 'page-labels', 'page-goal', 'page-button-name'].includes(id)) return 'cta';
  if (['page-fields', 'page-placeholder'].includes(id)) return 'form';
  if (['page-images', 'page-space', 'page-image-name', 'page-source'].includes(id)) return 'media';
}
export function pinTargets(items: ScannerBrief[]) {
  return surfaces.flatMap((target) => {
    const found = items.find((row) => locate(row.id) === target);
    return found ? [{ target, id: found.id }] : [];
  });
}
export function mergeMarks(
  items: ScannerBrief[],
  current: Marks,
  points: Partial<Record<Surface, { x: number; y: number }>>
) {
  // A new scan replaces the earlier estimates. Manual edits always take priority.
  const out: Marks = Object.fromEntries(Object.entries(current).filter(([, p]) => p.origin === 'manual'));
  for (const { target, id } of pinTargets(items)) {
    const p = points[target];
    if (!p || out[id]?.origin === 'manual' || ![p.x, p.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100))
      continue;
    out[id] = { x: p.x, y: p.y, origin: 'ai' };
  }
  return out;
}

export const gates = ['첫 화면', '문구와 조건', '버튼 이동', '입력·완료', '모바일', '검색·공유'] as const;
export const states = ['미확인', '수정 중', '재검토', '직접 확인 완료'] as const;
export type EventRow = { gate: number; state: number; at: number };
export const acceptance = [
  '광고에서 안내한 대상과 제공 내용이 첫 화면에서 읽히나요?',
  '금액·기한·예외 조건이 승인된 자료와 일치하나요?',
  '마우스와 키보드로 같은 목적지에 도착하고 뒤로 가기도 되나요?',
  '필수값 누락과 정상 완료를 구분하고 중복 처리를 막았나요? 입력이 없다면 최종 정보까지 열리나요?',
  '좁은 화면과 글자 확대 상태에서 고정 버튼이 내용을 가리지 않나요?',
  '공개 페이지의 제목과 설명, 공유 미리보기가 최신 내용인가요?',
];
export function gateFor(id: string) {
  const k = id.replace(/^(page|edit)-/, '');
  if (/^(title|description|canonical|index|structured|share-)/.test(k)) return 5;
  if (['space', 'zoom', 'screen', 'source', 'reading'].includes(k)) return 4;
  if (['fields', 'submit', 'placeholder', 'completion'].includes(k)) return 3;
  if (['cta', 'labels', 'links', 'goal', 'destination', 'anchor', 'link-name', 'button-name'].includes(k))
    return 2;
  if (['hero', 'heading', 'sequence', 'subheads', 'repeat', 'empty-heading', 'landmark'].includes(k)) return 0;
  return 1;
}

// Specific review material for each check, including the two variable industry families.
// Columns: editorial decision, visual decision, implementation target, failure case.
export const recipes: Record<string, readonly [string, string, string, string]> = {
  title: ['페이지별 핵심 검색어', '검색 제목의 앞부분', '문서의 title', '여러 탭의 제목이 모두 같은 경우'],
  description: [
    '첫 문장에 넣을 제공 조건',
    '검색 요약 두 줄의 정보 순서',
    'description 메타 태그',
    '제목을 그대로 반복할 때',
  ],
  canonical: [
    '광고별 대표 도착 주소',
    '대체 주소의 동일 콘텐츠 표시',
    '대표 URL과 리디렉션',
    '추적 변수가 붙은 방문',
  ],
  index: ['공개 허용 범위', '비공개 페이지의 안내 화면', 'robots 지시와 응답 헤더', '임시 비공개 해제 후'],
  structured: [
    '근거가 있는 제품·업체 속성',
    '마크업과 대응되는 정보 영역',
    '구조화 데이터 형식과 속성',
    '품절되거나 값이 비었을 때',
  ],
  heading: ['누구를 위한 어떤 서비스인지', '대표 문장의 줄바꿈', '본문의 H1과 초기 HTML', '긴 업체명과 좁은 화면'],
  subheads: [
    '방문자가 묻는 질문 순서',
    '소제목과 본문의 위계',
    '본문의 H2와 H3 순서',
    '빈 내용의 소제목이 남을 때',
  ],
  repeat: [
    '섹션별로 구별되는 제목',
    '반복 배너의 제목 배치',
    'PC·모바일 중복 제목의 노출 조건',
    '화면 방향을 바꿀 때',
  ],
  images: [
    '이미지에만 담긴 핵심 조건',
    '이미지 아래 대체 설명',
    '정보성 이미지와 장식용 이미지의 alt',
    '이미지 로드 실패 시',
  ],
  reading: [
    '숫자와 단위의 의미',
    '본문 줄 길이 및 좌우 여백',
    '글자 확대와 줄바꿈 속성',
    '글자 크기를 두 배로 키울 때',
  ],
  industry: [
    '직접 제공하는 업무 범위',
    '사업별 구분과 대표 서비스 위치',
    '서비스 본문과 소개 페이지 연결',
    '제휴사 실적이 섞였을 때',
  ],
  visitor: [
    '방문 목적별 안내 문구',
    '대상별 선택지 순서',
    '방문 대상 선택과 다음 경로',
    '여러 대상에 동시에 해당할 때',
  ],
  topic: [
    '업종별 필수 확인 조건',
    '조건과 근거의 인접 배치',
    '상세 안내와 근거 링크',
    '지역이나 상품에 따라 조건이 다를 때',
  ],
  links: ['상세 안내에 쓸 링크명', '본문 링크의 식별 표시', '내부 링크의 실제 경로', '공개가 끝난 상세 페이지'],
  goal: [
    '최종 행동의 정의',
    '다음 행동을 알리는 버튼 위치',
    '목적지 전환과 완료 이벤트',
    '중간 단계에서 이탈할 때',
  ],
  labels: [
    '클릭 결과를 예고하는 동사',
    '보조 버튼과 주 버튼 구분',
    '표시 이름과 접근성 이름',
    '같은 이름에 다른 목적지가 연결될 때',
  ],
  fields: [
    '수집할 최소한의 필수 항목',
    '항목 이름과 오류 메시지 위치',
    '입력란과 레이블 연결',
    '자동 완성으로 값이 채워질 때',
  ],
  completion: [
    '완료로 인정할 조건',
    '완료·실패 화면 구분',
    '완료 상태와 중복 집계 방지',
    '새로고침하거나 다시 시도할 때',
  ],
  screen: ['첫 화면에서 읽을 핵심 정보', '작은 화면의 콘텐츠 폭', 'viewport와 가로 넘침', '320px에서 열 때'],
  zoom: ['확대 후에도 남아야 할 조건', '확대 상태의 닫기 버튼', '사용자 확대 제한 설정', '입력창이 활성화될 때'],
  space: [
    '배너와 연결된 문구',
    '이미지 로딩 전후의 기준선',
    '가로·세로 속성과 비율 예약',
    '느린 연결에서 이미지가 늦게 뜰 때',
  ],
  source: [
    '화면별로 유지할 상품 정보',
    '가로·세로 크롭의 중심',
    'srcset과 sizes 선택',
    '고해상도 모바일로 접속할 때',
  ],
  'image-name': ['파일명 대신 전달할 의미', '캡션과 이미지의 연결', 'alt 자동 채움 규칙', '새 이미지로 교체할 때'],
  lang: ['주 언어와 번역 범위', '다국어 글꼴과 글자 폭', '문서와 부분 번역의 lang', '다른 언어로 전환할 때'],
  landmark: [
    '본문에 포함할 내용',
    '본문 시작과 메뉴 경계',
    'main 영역과 건너뛰기 경로',
    '공통 헤더가 중복 삽입될 때',
  ],
  sequence: ['제목별 질문의 상하 관계', '제목 단계별 크기 차이', '제목 태그의 계층 순서', '중간 섹션을 숨길 때'],
  'empty-heading': [
    '표시할 제목의 필요성',
    '제목이 없는 구역의 간격',
    '빈 제목 태그와 읽기 이름',
    '동적 제목을 가져오지 못할 때',
  ],
  'unique-id': [
    '구역별 고유한 명칭',
    '동일 구성 블록의 구별 표시',
    '중복 ID와 연결 속성',
    '같은 위젯을 복제할 때',
  ],
  destination: [
    '도착 페이지와 버튼 약속',
    '링크와 열기 버튼의 구별',
    'href와 이벤트 연결',
    '스크립트 초기화 전 클릭할 때',
  ],
  anchor: ['바로가기의 도착 문단', '고정 메뉴 아래의 여백', '해시 링크와 대상 ID', '접힌 섹션으로 이동할 때'],
  'link-name': [
    '목적지가 드러나는 이름',
    '아이콘과 보조 문구',
    '링크의 접근성 이름',
    '아이콘만 보이는 모바일 메뉴',
  ],
  'button-name': [
    '행동을 설명하는 버튼 이름',
    '상태별 라벨의 대비',
    '버튼의 접근성 이름',
    '버튼이 처리 중으로 바뀔 때',
  ],
  submit: ['실제 제출 시점', '취소와 전송 버튼 간격', '버튼 type과 전송 처리', '입력 중 Enter를 누를 때'],
  placeholder: [
    '항목명과 작성 예시의 구분',
    '값 입력 후 남는 안내',
    'label의 for와 입력 ID',
    '예시가 사라진 입력 완료 상태',
  ],
  'share-title': [
    '공유용 한 줄 제목',
    '공유 카드의 제목 길이',
    'og:title의 개수와 값',
    '이전 공유 캐시가 남을 때',
  ],
  'share-desc': [
    '공유 문구의 적용 조건',
    '요약의 잘림 위치',
    'og:description의 개수와 값',
    '두 줄만 노출되는 메신저',
  ],
  'share-copy': [
    '제목을 보완하는 설명',
    '제목과 요약의 시각 구분',
    '제목과 설명 필드의 매핑',
    '설명 없이 자동 채워질 때',
  ],
  'share-image': [
    '대표 이미지의 사용 권한',
    '공유 카드의 안전 여백',
    'og:image 절대 경로와 공개 응답',
    '미리보기에서 이미지가 잘릴 때',
  ],
  'edit-hero': [
    '대표 문장의 대상과 혜택',
    '첫 문장의 강조 위치',
    'H1에 적용할 새 문구',
    '광고와 제목의 조건이 다를 때',
  ],
  'edit-cta': [
    '버튼이 예고하는 다음 단계',
    '버튼 문구 한 줄의 여유 폭',
    '실제 버튼명과 도착 화면',
    '같은 문구의 버튼이 여럿일 때',
  ],
  'edit-title': [
    '브랜드와 페이지 주제 순서',
    '검색 결과 제목의 잘림',
    '제목 템플릿과 페이지별 값',
    '공통 접미사가 두 번 붙을 때',
  ],
  'edit-description': [
    '소개 문구의 사실 근거',
    '요약 첫 문장의 길이',
    '설명 템플릿의 기본값',
    '개별 페이지 설명이 없을 때',
  ],
};
export function ticket(row: ScannerBrief, role: number, phase: number, pin?: Pin, reference?: TaskQuote) {
  const key = row.id.replace(/^page-/, '').replace(/^(visitor|topic)-.+/, '$1');
  const group = gateFor(row.id);
  const guide = Object.hasOwn(recipes, key)
    ? recipes[key]
    : [
        row.title + '의 적용 조건',
        row.title + '의 화면 배치',
        row.location + '의 구현 범위',
        '원문과 화면이 다를 때',
      ];
  const focus = guide[role],
    edge = guide[3],
    who = roles[role],
    mode = phases[phase];
  const job = [
    [
      '승인 문구와 대조하고 적용할 한 문장을 정해 주세요.',
      '기본·예외 상태를 나눠 모바일과 PC 시안을 만들어 주세요.',
      '수정 범위를 확인하고 공통 영역에 미치는 영향을 분리해 주세요.',
    ],
    [
      '광고에서 들어간 경로와 일반 방문 경로를 비교해 주세요.',
      '같은 내용을 좁은 화면과 넓은 화면에서 재현해 주세요.',
      '새 세션에서 동작 순서를 재현하고 실패한 단계를 찾아 주세요.',
    ],
    [
      '배포본과 최종 승인안을 같은 조건으로 대조해 주세요.',
      '배포본을 시안과 겹쳐 보고 글자 잘림과 간격을 점검해 주세요.',
      '배포본에서 새로고침 후 키보드와 터치로 다시 확인해 주세요.',
    ],
  ][phase][role];
  const proof = [
    ['기존 문구와 승인 문구 대조표', '두 화면 폭의 변경 전후 시안', '적용 위치와 변경 범위, 복구 방법'],
    ['유입 경로별로 달라진 안내 문구', '해상도와 문제가 보이는 위치', '개인정보를 제거한 재현 절차와 예상 동작'],
    ['승인안과 일치 여부, 남은 조건', '기기별 검수 결과와 시안 차이', '정상·예외 동작 결과와 미해결 항목'],
  ][phase][role];
  const check = [
    ['승인한 사실만 남겼는지', '320px에서도 주요 내용이 읽히는지', '다른 페이지의 동작이 유지되는지'],
    [
      '안내가 달라진 지점을 특정했는지',
      '같은 화면 폭에서 반복되는지',
      '재현되는 조건과 재현되지 않는 조건이 구분되는지',
    ],
    [
      '게시 내용과 운영 조건이 일치하는지',
      '확대해도 겹침과 잘림이 없는지',
      '완료 처리나 이동이 한 번만 발생하는지',
    ],
  ][phase][role];
  const specific=reference&&[
    [
      reference.label+'과 제안을 비교해 실제로 제공하는 내용만 문구에 반영하세요.',
      reference.label+'을 넣은 시안에서 긴 문장과 짧은 문장의 줄바꿈을 비교하세요.',
      reference.label+'이 출력되는 위치를 찾고 이 페이지와 공통 템플릿의 변경 범위를 구분하세요.',
    ],[
      '유입 경로가 달라지면 위 원문이나 제공 조건이 달라지는지 기록하세요.',
      '위 원문이 잘리거나 겹치는 화면 너비와 배율을 기록하세요.',
      '위 원문을 기준으로 초기 HTML과 화면을 불러온 뒤의 표시를 대조하세요.',
    ],[
      '수집 원문에서 바꾼 내용이 승인안과 일치하는지 배포본에서 대조하세요.',
      '원문과 수정안의 줄 수, 여백, 주변 버튼 위치를 두 기기에서 비교하세요.',
      '수정한 페이지와 같은 템플릿을 쓰는 다른 페이지의 표시와 동작을 비교하세요.',
    ],
  ][phase][role];
  const fields = [
    [mode, focus + ' · ' + (specific||job)],
    ['예외 확인', edge + ' · ' + check + ' 확인해 주세요.'],
    ['회신 자료', reference?proof:focus + ' 관련 ' + proof],
  ];
  const pos = pin
    ? ' · 화면 왼쪽에서 ' +
      Math.round(pin.x) +
      '%, 위에서 ' +
      Math.round(pin.y) +
      '%' +
      (pin.origin === 'ai' ? ' (AI 추정)' : ' (직접 표시)')
    : '';
  const title = who + ' · ' + row.title;
  const rows = [
    ['위치', row.location + pos],
    ['진단 근거', row.evidence],
    ...(reference ? [['대조할 원문', reference.label+' · “'+shareText(reference.text)+'”']] : []),
    ['제안', row.action],
    ...fields,
    ['완료 기준', row.completion],
  ];
  const full = [
    title,
    mode + (row.verify ? ' · 적용 전 사실 확인 필요' : ''),
    ...rows.map(([label, value]) => '[' + label + '] ' + shareText(value)),
  ].join('\n\n');
  return { title, rows, fields, full, group };
}
