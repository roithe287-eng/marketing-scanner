import type { ExecutionPlan, buildPageEdits } from './reportExecution';
import {checkOwner} from './launchReview';
import type {InterfaceAction} from './interfaceActions';
import type { PageAction } from './pageActions';

export const briefRoles = {
  '마케터': '문구와 실제 제공 조건을 대조해 주세요.',
  '디자이너': '모바일과 PC의 줄바꿈, 여백, 버튼 위치를 확인해 주세요.',
  '개발자': '배포 후 실제 페이지에서 동작을 확인해 주세요.',
  '운영 담당자': '관리 화면의 설정과 공개 화면을 함께 확인해 주세요.',
  '의사결정자': '적용 범위와 우선순위를 정해 주세요.',
};
export type BriefRole = keyof typeof briefRoles;
export type ScannerBrief = {
  id: string;
  group: string;
  title: string;
  role: BriefRole;
  location: string;
  evidence: string;
  action: string;
  completion: string;
  verify: boolean;
  sample?: string;
};

// Share only the selected task, never the report, its ID, or the original URL.
// User-written names may remain in free text. The complete text is reviewable before export.
export function shareText(value: string) {
  return value.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ')
    .replace(/(?:https?:\/\/|www\.)[^\s<>"']+/giu, '[링크 제외]')
    .replace(/[^\s@<>]{1,96}@[^\s@<>]{1,160}\.[^\s@<>]{1,63}/gu, '[이메일 제외]')
    .replace(/(?:\+82[-.\s]?(?:0)?|0)(?:1[016789]|2|[3-6]\d|70)[-.\s]?\d{3,4}[-.\s]?\d{4}\b/gu, '[연락처 제외]')
    .replace(/(?:[a-z0-9-]{1,63}\.){1,8}[a-z]{2,20}(?:[/:?#][^\s"'<>]*)?(?=\b)/giu, '[주소 제외]')
    .replace(/\s+/gu,' ').trim();
}

function cleaned(row: ScannerBrief): ScannerBrief {
  return {
    ...row, title: shareText(row.title), location: shareText(row.location),
    evidence: shareText(row.evidence), action: shareText(row.action), completion: shareText(row.completion),
  };
}

export function reportBriefs(plan: ExecutionPlan, edits: ReturnType<typeof buildPageEdits>, checks: (PageAction|InterfaceAction)[] = []): ScannerBrief[] {
  const priority = new Set(plan.first.map(t => t.anchor));
  const work = (task: ExecutionPlan['tasks'][number], group: string) => {
    const verify = task.owner === 'verify' || task.status === 'review' || task.guideScope === 'account';
    return cleaned({
      id: task.anchor, group, title: task.title, verify,
      role: task.owner === 'developer' ? '개발자' : verify ? '운영 담당자' : '마케터',
      evidence: task.evidence || '수집 근거를 먼저 확인해 주세요.',
      action: task.action, completion: task.completion, location: task.location,
    });
  };
  return [
    ...plan.first.map(t => work(t, '우선 할 일')),
    ...edits.filter(e => e.after?.trim()).map(e => cleaned({
      id: 'edit-' + e.id, group: '문구 제안', role: '마케터', title: e.label,
      evidence: e.before || e.missing, location: e.location, action: e.after, completion: e.check,
      verify: !e.before.trim() || e.before.trim() === e.after.trim(),
    })),
    ...checks.filter(c => c.state !== 'seen').map(c => cleaned({
      id: 'page-' + c.id, group: '페이지 개선 체크리스트', title: c.title,
      location: c.group, evidence: c.fact, action: c.action, verify: c.state === 'manual',
      role: checkOwner(c.id),
      completion: ({
        '모바일 화면':'작은 화면에서 새로 열고 확대했을 때 이미지와 다음 버튼의 위치를 확인하세요.',
        '본문과 제목':'제목 순서와 본문 시작점을 화면과 문서 구조 양쪽에서 확인하세요.',
        '링크와 버튼':'버튼 이름과 이동한 페이지를 대조하고 키보드로도 같은 곳에 도착하는지 확인하세요.',
        '입력과 공유':'입력 중인 항목의 이름과 공유 미리보기에 표시되는 문구를 각각 대조하세요.',
        '검색 결과':'관리 화면의 설정과 공개 페이지의 HTML을 대조하세요.',
        '첫 화면과 문구':'모바일과 PC에서 첫 화면과 본문을 읽고 안내가 일치하는지 확인하세요.',
        '업종별 비교':'안내한 범위와 조건이 실제 운영 내용과 일치하는지 확인하세요.',
        '문의와 이용':'직접 다음 단계로 이동해 내용과 동작이 일치하는지 확인하세요.',
      })[c.group],
    })),
    ...plan.tasks.filter(t => !priority.has(t.anchor)).map(t => work(t, '그 밖의 작업')),
  ];
}

export function briefHeading(row: ScannerBrief) {
  return row.verify ? '확인 요청' : '수정 요청';
}
export function briefSections(row: ScannerBrief) {
  return [
    { label: '적용 위치', text: row.location },
    { label: row.group === '문구 제안' ? '현재 문구' : '확인한 내용', text: row.evidence },
    { label: row.verify ? '확인할 제안' : '수정 제안', text: row.action },
    { label: '완료 기준', text: row.completion },
  ];
}
export function briefMessage(row: ScannerBrief) {
  return [
    (row.sample ? '[가상 예시 · ' + row.sample + '] ' : '') + '[' + briefHeading(row) + '] ' + row.title,
    '담당 · ' + row.role + '\n' + briefRoles[row.role],
    ...briefSections(row).map(s => s.label + '\n' + s.text),
    '마케팅스캐너 · 진짜마케팅',
  ].join('\n\n');
}
