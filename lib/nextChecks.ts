import { diagnosisAxes } from './diagnosisVisuals';
import type { Task } from './lab';

// Public review prompts only. Both the saved-history API and the current report
// use these same checks, without loading account or storage code on the client.
export function nextChecks() {
  const owners = {
    firstView: '디자이너',
    cta: '기획자',
    copywriting: '마케터',
    trust: '운영자',
    conversionFlow: '개발자',
    adLanding: '마케터',
    mobileUx: '개발자',
    seo: '개발자',
  };
  const acceptance = {
    firstView: '첫 화면을 5초간 본 사람에게 어떤 서비스인지 물어보고 수정 전후 답변을 비교하세요.',
    cta: '버튼을 누른 다음 화면의 제목이 버튼에서 예고한 행동과 일치하는지 확인하세요.',
    copywriting: '제목과 첫 문단을 따로 읽어 보고 같은 약속을 반복한 문장을 표시하세요.',
    trust: '사례의 날짜와 출처가 연결되는지, 표시된 서비스 조건이 현재도 유효한지 검토하세요.',
    conversionFlow:
      '선택 입력란을 비우고 다음 단계까지 진행하세요. 뒤로 갔다 돌아와도 입력값이 유지되는지 확인하세요.',
    adLanding: '광고별 도착 주소에서 금액, 대상, 만료일을 하나씩 대조하고 다른 조건은 소재에도 반영하세요.',
    mobileUx:
      '320px, 390px 화면에서 글자를 확대한 뒤에도 고정 버튼이 마지막 입력란을 가리지 않는지 확인하세요.',
    seo: '페이지 원본에서 제목과 설명을 각각 한 개로 유지하고, 화면의 첫 제목과 서비스명이 같은지 확인하세요.',
  };
  return Object.fromEntries(
    diagnosisAxes.map((a) => [a.key, { owner: owners[a.key], edit: a.action, check: acceptance[a.key] }]),
  ) as Record<string, Task>;
}
