import React from 'react';
import ReadingDisclosure from './ReadingDisclosure';
import {Guidebook} from './report/SiteGuidebook';
import type {MarketingReport} from '@/lib/reportSchema';
import EvidenceFlow,{LongReadingText} from './report/EvidenceFlow';
import ReportJumpLink from './report/ReportJumpLink';
import DraftText from './report/DraftText';
import {reportPhraseKey} from '@/lib/conciseReport';
import {issueExpectedEffect} from '@/lib/issueReading';

type Props={issue:MarketingReport['criticalIssues'][number];index:number;number?:number;aliases?:number[];taskAnchor?:string;fold?:boolean};
export default function DiagnosisCard({issue,index,number=index+1,aliases=[],taskAnchor,fold=false}:Props) {
  const labels={high:'긴급',medium:'중요',low:'보강'};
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
  const heading=<><span className="report-index">{String(number).padStart(2,'0')}</span><h3>{issue.title}</h3><span className={`report-pill ${issue.priority==='high'?'danger':issue.priority==='medium'?'warning':''}`}>{issue.evidenceStatus==='review'?'근거 재확인':labels[issue.priority]}</span></>;
  const content=<div className="issue-story">
    {aliases.map(alias=><span id={'report-issue-'+alias} key={alias} className="issue-alias"/>)}
    {evidenceNote&&<p className="report-note issue-evidence-note">{evidenceNote}</p>}
    <EvidenceFlow label="변경 전과 변경 후, 기대효과" items={[
      {label:'변경 전',role:'current',content:<>
        <p>{before||'현재 상태를 실제 화면에서 확인하세요.'}</p>
        {reason&&<LongReadingText text={reason}/>}
        {beforeSample&&<div className="issue-example"><strong>기존 표현 예시</strong><p>{beforeSample}</p></div>}
      </>},
      {label:'변경 후',role:'proposal',content:<>
        {after&&<LongReadingText text={after} draft/>}
        {afterSample&&<div className="issue-example"><strong>적용 문구 예시</strong><p><DraftText text={afterSample}/></p></div>}
        {!after&&!afterSample&&<p>{issue.recommendation?'위에서 확인한 내용을 기준으로 실제 적용 여부를 결정하세요.':'실제 운영 정보를 확인한 뒤 수정안을 정하세요.'}</p>}
        {exampleNote&&<small>{exampleNote}</small>}
      </>},
      {label:'기대효과',role:'verify',content:<p>{issueExpectedEffect(issue.title)}</p>},
    ]}/>
    {taskAnchor?<p className="report-related-link"><ReportJumpLink id={taskAnchor}>이 이슈의 수정 위치와 완료 기준</ReportJumpLink></p>:
      <ReadingDisclosure title="수정 위치와 완료 기준" className="report-supporting-detail"><Guidebook title={issue.title} current={issue.badExample} evidence={issue.problem} proposal={issue.goodExample||issue.recommendation} hideRepeatedProposal/></ReadingDisclosure>}
  </div>;
  const id=`report-issue-${index}`;
  if(fold)return <details id={id} className="report-card report-issue issue-reading" open={index===0||undefined}>
    <summary className="report-issue-heading">{heading}</summary><div className="issue-reading-content">{content}</div>
  </details>;
  return <article id={id} className="report-card report-issue"><div className="report-issue-heading">{heading}</div>{content}</article>;
}
