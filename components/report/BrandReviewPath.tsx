import React from 'react';
import type {ReportInsights} from '@/lib/reportInsights';
import ReportMeasureTrack from './ReportMeasureTrack';

export default function BrandReviewPath({data}:{data:ReportInsights}){
  const stats=data.reviewSummary;
  const stages=[
    {label:'저장된 답변',value:data.obs?stats.total:null},
    {label:'출처 확인 완료',value:data.obs?stats.verified:null},
    {label:'우선 대조 대상',value:stats.verified?data.reviews.length:null},
  ];
  return <dl className="report-review-stats brand-review-path" id="brand-observation-funnel" data-reading-topic="브랜드 답변 대조 대상" data-reading-terms="AI 브랜드 언급 출처 선정 우선 대조" data-reading-graphic="observation-funnel" aria-label="저장된 답변에서 우선 대조 대상을 고르는 순서">
    {stages.map((stage,i)=><div key={stage.label}><dt>{stage.label}</dt><dd>{stage.value===null?'—':<>{stage.value}<small>건</small></>}</dd>
      {stage.value!==null&&stats.total>0&&<ReportMeasureTrack count={stage.value} total={stats.total}/>}
      {i+1<stages.length&&<i className="review-stage-connector" aria-hidden="true"/>}
    </div>)}
  </dl>;
}
