import type { Count, TestStats } from '@/lib/lab';
import { caseInfo, type CaseId } from '@/lib/resultCases';

// Fictional participant counts, fixed and independent of a visitor's local trial.
// Columns are people, brand, headline, detail, button. Audience rows are friends, prospects, other.
type Arm = [number, number, number, number, number];
type Audience = [Arm, Arm, Arm];
type Results = { started: number; before: Audience; after: Audience };

const fixtures: Record<CaseId, Results> = {
  food: {
    started: 81,
    before: [
      [11, 7, 6, 4, 5],
      [19, 8, 5, 3, 4],
      [6, 3, 2, 2, 1],
    ],
    after: [
      [11, 8, 9, 8, 7],
      [19, 9, 15, 14, 13],
      [6, 3, 5, 4, 3],
    ],
  },
  beauty: {
    started: 104,
    before: [
      [14, 10, 9, 3, 6],
      [24, 10, 11, 4, 8],
      [8, 4, 3, 2, 2],
    ],
    after: [
      [14, 10, 11, 10, 10],
      [24, 9, 19, 17, 14],
      [8, 5, 6, 5, 5],
    ],
  },
  bedding: {
    started: 97,
    before: [
      [10, 7, 4, 1, 4],
      [26, 12, 9, 4, 7],
      [6, 3, 2, 1, 2],
    ],
    after: [
      [10, 6, 8, 6, 7],
      [26, 15, 19, 18, 17],
      [6, 3, 4, 5, 4],
    ],
  },
  clinic: {
    started: 118,
    before: [
      [13, 10, 7, 4, 7],
      [31, 15, 12, 8, 15],
      [8, 5, 4, 2, 4],
    ],
    after: [
      [13, 11, 10, 11, 10],
      [31, 16, 24, 25, 23],
      [8, 5, 6, 6, 6],
    ],
  },
  property: {
    started: 89,
    before: [
      [9, 6, 4, 4, 4],
      [23, 9, 6, 7, 5],
      [7, 3, 3, 2, 2],
    ],
    after: [
      [9, 6, 7, 6, 7],
      [23, 10, 17, 16, 18],
      [7, 2, 6, 5, 5],
    ],
  },
  b2b: {
    started: 76,
    before: [
      [8, 6, 4, 2, 3],
      [21, 11, 7, 4, 5],
      [5, 2, 2, 1, 2],
    ],
    after: [
      [8, 6, 7, 6, 6],
      [21, 12, 16, 17, 13],
      [5, 3, 4, 3, 3],
    ],
  },
};

function sum(rows: Count[]): Count {
  return {
    n: rows.reduce((n, row) => n + row.n, 0),
    hits: [0, 1, 2, 3].map((field) => rows.reduce((n, row) => n + row.hits[field], 0)),
  };
}
function audience(source: Audience) {
  const rows = source.map(([n, ...hits]) => ({ n, hits }));
  return [sum(rows), ...rows];
}
export function caseRecall(id: CaseId): TestStats {
  const { before, after, started } = fixtures[id];
  const a = audience(before),
    b = audience(after);
  return {
    started,
    expires: 0,
    keys: [caseInfo[id].name, '첫 문장', '안내 문구', '버튼 문구'],
    versions: [a, b],
    groups: a.map((row, i) => sum([row, b[i]])),
  };
}

type Pair = [string, string];
type Distractors = [Pair, Pair, Pair];
type Content = { brand: Pair; before: Distractors; after: Distractors; test: string; attention: string };

const options: Record<CaseId, Content> = {
  food: {
    brand: ['두끼식탁', '끼니연구소'],
    before: [
      ['식탁 위에 놓인 행복', '매일 생각나는 한 그릇'],
      ['실속 구성', '알뜰 구성'],
      ['더 알아보기', '구성 보기'],
    ],
    after: [
      ['2인분 소고기 샤부샤부', '3인분 소고기 전골 밀키트'],
      ['2인분 한 팩 · 소스와 면 포함', '3인분 한 팩 · 육수는 별도'],
      ['구성 확인하기', '배송일 선택하기'],
    ],
    test: '‘육수와 채소 포함’을 옵션명 앞에 둘 때와 뒤에 둘 때를 비교해 보세요.',
    attention: '두 사람이 먹을 수 있는지, 무엇이 들어 있는지 구분해 보세요.',
  },
  beauty: {
    brand: ['결빛연구원', '빛결연구실'],
    before: [
      ['당신만을 위한 시간', '매일을 위한 피부 케어'],
      ['제품 A / 제품 B', '선택 1 / 선택 2'],
      ['더 살펴보기', '상세 정보 보기'],
    ],
    after: [
      ['아침에 바르는 건성 피부용 세럼', '세안 후 바르는 지성 피부용 보습 크림'],
      ['휴대용 30mL / 기본 50mL', '휴대용 20mL / 기본 60mL'],
      ['전성분과 후기 보기', '사용 순서 확인하기'],
    ],
    test: '용량만 제시한 경우와 20mL 앞에 ‘휴대용’을 붙인 경우를 비교해 보세요.',
    attention: '용도와 용량을 한 쌍으로 읽을 수 있는지 확인하세요.',
  },
  bedding: {
    brand: ['느린잠', '포근한밤'],
    before: [
      ['편안한 하루의 끝', '나만의 포근한 휴식'],
      ['옵션 1 / 옵션 2', '사이즈 A / 사이즈 B'],
      ['확인하기', '주문하기'],
    ],
    after: [
      ['워싱 순면 차렵이불 세트', '고밀도 순면 담요 단품'],
      ['SS 160×200cm / Q 200×230cm · 베개커버 포함', 'SS 150×210cm / Q 200×220cm · 베개커버 별도'],
      ['사이즈 선택하기', '크기별 재고 확인하기'],
    ],
    test: '규격은 그대로 두고 ‘베개커버 별도’의 줄바꿈만 바꿔 보세요.',
    attention: '규격과 별도 구매 조건이 모두 눈에 들어오는지 확인하세요.',
  },
  clinic: {
    brand: ['한길예시의원', '한들예시병원'],
    before: [
      ['처음부터 함께하는 진료', '당신의 마음을 듣는 진료'],
      ['방문 전 연락해 주세요', '접수 후 대기해 주세요'],
      ['방문 신청', '예약 확인'],
    ],
    after: [
      ['재진 환자를 위한 진료 일정과 접수 안내', '초진 환자를 위한 예약 변경 안내'],
      ['평일 17시 진료 종료 · 접수는 16시 30분까지', '평일 19시 진료 종료 · 접수는 18시 30분까지'],
      ['예약 시간 확인하기', '예약 가능한 진료과 보기'],
    ],
    test: '접수 마감을 첫 줄에 둔 화면과 진료 종료를 먼저 적은 화면을 비교해 보세요.',
    attention: '진료 종료와 접수 마감을 구분해서 기억하는지 확인하세요.',
  },
  property: {
    brand: ['여울빛 테라스', '여울숲 레지던스'],
    before: [
      ['기다려 온 새로운 공간', '새롭게 시작하는 일상'],
      ['방문하시는 길', '위치 안내'],
      ['분양 소식 등록', '관심 단지 보기'],
    ],
    after: [
      ['모델하우스 방문 전, 분양가와 입지 확인하기', '모델하우스 방문 전, 층별 배치 확인하기'],
      ['단지 위치와 주차 안내', '모델하우스 위치와 대중교통 안내'],
      ['방문 예약 확인하기', '관심 평형 선택하기'],
    ],
    test: '같은 약도에 ‘모델하우스’와 ‘방문 장소’ 중 한 표현만 써서 비교해 보세요.',
    attention: '방문 장소와 주차 안내를 한 번에 찾을 수 있는지 확인하세요.',
  },
  b2b: {
    brand: ['레이어랩 웍스', '레이어웍스 프로'],
    before: [
      ['성장을 위한 우리의 약속', '성공을 꿈꾸는 파트너'],
      ['파일을 선택해 주세요', '서류를 입력해 주세요'],
      ['전송', '입력'],
    ],
    after: [
      ['시제품 도면으로 금형 제작 견적 받기', '제품 사진으로 3D 출력 견적 받기'],
      ['STEP·STL 도면 첨부(10MB 이내)와 납기 입력', 'PDF 도면 첨부(20MB 이내)와 희망 수량 입력'],
      ['도면과 납기 확인 후 견적 요청하기', '견적 금액과 제작 기간 확인하기'],
    ],
    test: '첨부 형식과 용량을 두 줄로 나눠 한 줄일 때와 비교해 보세요.',
    attention: '도면의 파일 형식과 용량 제한을 기억하는지 살펴보세요.',
  },
};

export function caseExercise(id: CaseId, version: number) {
  const study = caseInfo[id],
    content = options[id];
  const [title, line, button] = version ? study.after : study.before;
  const distractors = [content.brand, ...(version ? content.after : content.before)];
  const correct = [study.name, title, line, button];
  const before = [study.name, ...study.before],
    after = [study.name, ...study.after];
  const notes = [
    '시안에서 상호가 눈에 잘 띄는지 확인하세요.',
    '첫 문장만 보고 무엇을 제공하는지 떠올려 보세요.',
    content.attention,
    '버튼을 누른 뒤의 행동을 예상해 보세요.',
  ];
  const next = [
    '같은 상호를 사진 위와 제목 옆에 각각 배치해 기억률을 비교해 보세요.',
    '다른 문구를 고정하고 제목만 바꿔 다시 비교해 보세요.',
    content.test,
    '도착 화면을 그대로 두고 두 버튼 문구만 나란히 비교해 보세요.',
  ];
  const questions = [
    '어떤 이름을 보셨나요?',
    '첫 문장은 무엇이었나요?',
    '어떤 안내 문구가 보였나요?',
    '버튼에는 어떻게 적혀 있었나요?',
  ];
  const quiz = ['상호', '첫 문장', '안내', '버튼'].map((label, i) => {
    const choices = [...distractors[i]];
    choices.splice((i * 2 + study.name.length + version) % 3, 0, correct[i]);
    return {
      label,
      choices,
      answer: correct[i],
      question: questions[i],
      note: notes[i],
      edit: [before[i], after[i]],
      next: next[i],
    };
  });
  return { id, brand: study.name, title, line, button, quiz };
}
