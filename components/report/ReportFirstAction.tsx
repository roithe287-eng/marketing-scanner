import ReadingText from './ReadingText';
import React from 'react';
import type {ExecutionPlan} from '@/lib/reportExecution';
import ReportJumpLink from './ReportJumpLink';

type FirstTask=Pick<ExecutionPlan['first'][number],'title'|'ownerLabel'|'evidence'|'location'|'criteriaOnly'>;
type Props={siteName:string;task?:FirstTask;unmeasured:boolean;verify:boolean};

function firstStep({task,unmeasured,verify}:Props){
  if(unmeasured)return {
    label:'판정 보류',title:'먼저 수집 범위를 확인하세요',
    note:'원문이 부족해 점수를 매길 수 없습니다. 실제 화면에서 확인할 항목을 살펴보세요.',
    target:'report-view-search-scope',link:'수집 범위 보기'
  };
  if(!task)return {
    label:'진단 요약',title:'영역별 근거를 확인하세요',
    note:'저장된 우선 작업이 없습니다. 수집한 내용과 실제 화면을 대조하세요.',
    target:'report-view-overview-observations',link:'근거 보기'
  };
  const raw=task.title.trim();
  const heading=/^H1$/i.test(raw);
  const title=heading?'첫 화면 대표 제목(H1) 확인':/^CTA$/i.test(raw)?'행동 버튼(CTA) 확인':
    /^이미지 ALT$/i.test(raw)?'이미지 대체 텍스트(ALT) 확인':raw||'첫 번째 작업 확인';
  const proof=task.evidence.trim();
  // A static HTML observation does not establish what a visitor saw after rendering.
  const missingHeading=heading&&!task.criteriaOnly&&/H1 요소 0개/.test(proof)&&/정적 HTML/.test(proof);
  const note=missingHeading?'수집한 HTML에서 H1을 찾지 못했습니다. 실제 화면의 제목과 대조하세요.':
    !task.criteriaOnly&&proof&&proof!==raw&&proof.length<=88?proof:
    task.location&&task.location!==raw&&task.location.length<=76?'확인 위치 · '+task.location:
    '작업의 근거와 적용 위치를 확인하세요.';
  return {
    label:verify?'우선 확인':'우선 작업',owner:task.ownerLabel,title,note,
    target:'report-today',link:verify?'확인 방법 보기':'작업 방법 보기'
  };
}

/** Use the same ordered plan as TodayWork. A low radar score is not a task. */
export default function ReportFirstAction(props:Props){
  const step=firstStep(props);
  return <section className="report-first-action" aria-label="진단 첫 단계" data-hide-on-export>
    <div>
      <div className="first-context">
        <strong>{step.label}</strong>
        <span>{props.siteName}</span>
        {step.owner&&<span>{step.owner}</span>}
      </div>
      <h2>{step.title}</h2>
      <p><ReadingText>{step.note}</ReadingText></p>
    </div>
    <ReportJumpLink className="first-link" id={step.target}>{step.link}</ReportJumpLink>
  </section>;
}
