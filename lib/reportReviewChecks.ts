import type {MarketingReport} from './reportSchema';
import type {ReportInsights} from './reportInsights';
import {reportGoal} from './reportGoal';

export type ReviewCheck={panel:string;title:string;detail:string};

/** Reuse the report's presentation counts. An unavailable measurement is never a zero score. */
export function reportReviewChecks(report:MarketingReport,data:ReportInsights,firstCount:number,edits:readonly {before:string}[],loading=false):ReviewCheck[]{
  const checks:ReviewCheck[]=[];
  const add=(panel:string,title:string,detail:string)=>checks.push({panel:'report-view-'+panel,title,detail});
  if(firstCount)add('overview-priority','수정 순서 정하기',`우선 작업 ${firstCount}개`);
  const questions=report.answerContentPlan?.questions;
  if(questions?.length){
    const missing=questions.filter(q=>q.missingFacts.length>0).length;
    add('overview-questions','고객 질문 검토',missing?`추가 확인 ${missing}/${questions.length}개`:`질문 ${questions.length}개`);
  }
  const {obs,competitorCount,metadataCount}=data;
  if(obs?.total){
    add('geo-observations','AI 인용 확인',obs.sourceTotal?`자사 인용 ${obs.sourceCount}/${obs.sourceTotal}건`:'인용 판정 불가');
  }else if(report.discoverability){
    add('geo-readiness','AI 답변 준비도','페이지 정보 점검');
  }
  const captured=edits.filter(edit=>edit.before.trim()).length;
  if(edits.length)add('search-edits','페이지 문구 대조',captured?`원문 확보 ${captured}/${edits.length}개`:'원문 직접 확인');
  if(competitorCount&&!loading&&report.competitorStatus?.status!=='pending'){
    add('competition-pages','경쟁사 비교',`원문 단서 ${metadataCount}/${competitorCount}곳`);
  }
  const goal=reportGoal(report.sitePurpose);
  add('actions-kpi','전환 기준 정하기',goal?`목표 · ${goal.label}`:'문의·구매 목표');
  return checks;
}

export function readReviewed(raw:string|null,checks:ReviewCheck[]){
  if(!raw)return [];
  try{
    const ids:unknown=JSON.parse(raw);
    if(Array.isArray(ids))return checks.map(check=>check.panel).filter(id=>ids.includes(id));
  }catch{/* Ignore invalid or obsolete session data. */}
  return [];
}
