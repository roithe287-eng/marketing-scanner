import {reportPhraseKey} from './conciseReport';
import {GUIDE_EFFECTS} from './guideKnowledge';
import {guideTopic} from './siteGuidebook';
import type {MarketingReport} from './reportSchema';

type Issue=MarketingReport['criticalIssues'][number];

export function issueReading(issue:Issue){
  const seen=new Set<string>();
  function distinct(text?:string){
    const key=reportPhraseKey(text);
    if(!key||seen.has(key))return undefined;
    seen.add(key);
    return text;
  }
  const before=distinct(issue.problem),after=distinct(issue.recommendation),reason=distinct(issue.reason);
  const beforeSample=distinct(issue.badExample),afterSample=distinct(issue.goodExample);
  const evidenceNote=distinct(issue.evidenceNote),exampleNote=distinct(issue.exampleNote);
  return {before,after,reason,beforeSample,afterSample,evidenceNote,exampleNote};
}

export function issueExpectedEffect(title:string){
  if(/가격|비용|견적 기준|금액/.test(title))return '고객이 문의하기 전에 기본 비용에 포함되는 항목과 별도로 견적을 받아야 할 조건을 구분할 수 있습니다.';
  if(/준비사항|준비물|상담 절차|신청 절차/.test(title))return '고객이 먼저 준비할 자료와 신청 후 진행 순서를 확인할 수 있습니다.';
  if(/연락 경로|연락처/.test(title))return '고객이 원하는 상담 경로를 고르고 누구에게 어떻게 연락할지 확인할 수 있습니다.';
  return GUIDE_EFFECTS[guideTopic(title)].expected;
}

/** Keep old issue anchors usable while rendering a fully repeated finding only once. */
export function groupIssues(issues:Issue[]){
  const groups=new Map<string,{issue:Issue;index:number;aliases:number[]}>();
  issues.forEach((issue,index)=>{
    const key=JSON.stringify([issue.priority,issue.evidenceStatus,...[issue.title,issue.problem,issue.reason,issue.recommendation,issue.evidenceNote,issue.badExample,issue.goodExample,issue.exampleNote].map(reportPhraseKey)]);
    const prior=groups.get(key);
    if(prior)prior.aliases.push(index);
    else groups.set(key,{issue,index,aliases:[]});
  });
  return Array.from(groups.values());
}
