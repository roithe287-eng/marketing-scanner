import type { ExecutionPlan, buildPageEdits } from './reportExecution';
import {checkOwner} from './launchReview';
import {interfaceGroups,type InterfaceAction} from './interfaceActions';
import type { PageAction } from './pageActions';
import {cleanBrief, type ScannerBrief} from './briefText';
export {
  briefRoles, briefHeading, briefSections, briefMessage, briefAIInstruction, shareText,
  type ScannerBrief, type BriefRole,
} from './briefText';

export function reportBriefs(plan: ExecutionPlan, edits: ReturnType<typeof buildPageEdits>, checks: (PageAction|InterfaceAction)[] = []): ScannerBrief[] {
  const priority = new Set(plan.first.map(t => t.anchor));
  const work = (task: ExecutionPlan['tasks'][number], group: string) => {
    const verify = task.owner === 'verify' || task.status === 'review' || task.guideScope === 'account';
    return cleanBrief({
      id: task.anchor, group, title: task.title, verify,
      role: task.owner === 'developer' ? '개발자' : verify ? '운영 담당자' : '마케터',
      evidence: task.evidence || '수집 근거를 먼저 확인해 주세요.',
      action: task.action, completion: task.completion, location: task.location,
    });
  };
  return [
    ...plan.first.map(t => work(t, '우선 할 일')),
    ...edits.filter(e => e.after?.trim()).map(e => cleanBrief({
      id: 'edit-' + e.id, group: '문구 제안', role: '마케터', title: e.label,
      evidence: e.before || e.missing, location: e.location, action: e.after, completion: e.check,
      verify: !e.before.trim() || e.before.trim() === e.after.trim(),
    })),
    ...checks.filter(c => c.state !== 'seen').map(c => cleanBrief({
      id: 'page-' + c.id, group:interfaceGroups.some(g=>g===c.group)?'화면·기능 점검':'페이지 개선 체크리스트', title: c.title,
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
