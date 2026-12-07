import {groupIssues} from './issueReading';
import type {MarketingReport} from './reportSchema';
import type {ReportInsights} from './reportInsights';

type Fact={label:string;count:number;unit:string};
export type ReadingFacts=Record<string,Fact[]>;
const fact=(label:string,count:number,unit='개'):Fact=>({label,count,unit});

/** Describe only sections whose underlying records were actually saved. */
export function reportReadingFacts(report:MarketingReport,data:ReportInsights):ReadingFacts {
  const result:ReadingFacts={};
  const plan=report.serviceStrategy;
  if(plan){
    result['overview-services']=[fact('고객 단계',plan.segments.length),fact('근거 페이지',new Set(plan.sources.map(s=>s.url)).size)];
    const urls=new Set(plan.segments.flatMap(s=>s.landingUrl?[s.landingUrl]:[]));
    const words=new Set(plan.segments.flatMap(s=>s.keywords));
    result['search-intents']=[fact('고유 검색어 예시',words.size),fact('연결 후보 URL',urls.size)];
    result['actions-acquisition']=[fact('운영 채널',plan.channels.length),fact('콘텐츠 기획',plan.content.length,'종')];
    result['actions-conversion']=[fact('완료 단계',plan.funnel.length),fact('운영 지표',plan.metrics.length),fact('검증안',plan.experiments.length)];
    if(plan.briefingPlan)result['geo-noncommerce-briefing']=[fact('질문 구성',plan.briefingPlan.blocks.length),fact('게시 후 검증',plan.briefingPlan.verification.length,'단계')];
  }
  if(data.competitorCount)result['competition-pages']=[fact('비교 후보',data.competitorCount,'곳'),fact('원문 단서 확보',data.metadataCount,'곳')];
  if(report.criticalIssues.length){
    const issues=groupIssues(report.criticalIssues);
    // A deferred source takes precedence over the proposed priority, as it does on the issue card.
    const counts={high:0,medium:0,low:0,review:0};
    for(const {issue} of issues)counts[issue.evidenceStatus==='review'?'review':issue.priority]++;
    result['actions-issues']=[fact('긴급',counts.high),fact('중요',counts.medium),fact('보강',counts.low),fact('근거 재확인',counts.review)].filter(f=>f.count>0);
  }
  return result;
}
