import type { Principal } from './saas/types';
import { AccessError } from './security/request';

// The optional header only narrows permissions. Regular requests keep the same rules.
export function verifyOwnerRun(
  headers: Headers,
  actor: Principal,
  revision = process.env.VERCEL_GIT_COMMIT_SHA || 'local',
) {
  if (!headers.has('x-scanner-verification')) return;
  if (actor.kind !== 'account' || actor.account.role !== 'admin')
    throw new AccessError(403, '관리자 계정을 다시 확인하세요.');
  if (headers.get('x-scanner-verification') !== revision)
    throw new AccessError(409, '운영 버전이 바뀌었습니다. 기존 결과를 내려받은 뒤 다시 시작하세요.');
}
