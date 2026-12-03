import React from 'react';
import StrategyReadingTools from './StrategyReadingTools';
import {strategyRequest} from '@/lib/strategyRequest';
import {DecisionJourney,LandingRoutes,ChannelMatrix,ContentStoryboard,MeasurementPath,MetricDefinitions,ExperimentMap} from './StrategyDiagrams';
import {LongReadingText} from './EvidenceFlow';
import ReportJumpLink from './ReportJumpLink';
import {purposeCheckAnchor} from './WebsitePurposePanel';
import {serviceFindingPresentation} from '@/lib/serviceFindingPresentation';
import type {ServiceStrategy} from '@/lib/serviceStrategy';
import type {WebsitePurpose} from '@/lib/websitePurpose';
import {safeHttpUrl} from '@/lib/citationMeasurement';

type View='segments'|'search'|'acquisition'|'conversion';
function SourceLink({url,label}:{url:string;label:string}){
  const href=safeHttpUrl(url);
  return href?<a href={href} target="_blank" rel="noopener noreferrer">{label} ↗</a>:<span>{label}</span>;
}

function matchingCheck(f:ServiceStrategy['findings'][number],purpose?:WebsitePurpose){
  if(!purpose)return -1;
  return purpose.checks.filter(check=>check.status!=='not_applicable').findIndex(check=>
    check.label===f.title&&check.evidence.length===f.evidence.length&&check.evidence.every(item=>
      f.evidence.some(e=>e.text===item.text&&safeHttpUrl(e.url)===(safeHttpUrl(item.locator)||safeHttpUrl(purpose.sourceUrl)))));
}

const introductions:Record<View,string>={
  segments:'이용자가 판단할 질문을 단계별로 살펴보세요. 수집한 근거와 고객 유형 제안을 구분해서 표시합니다.',
  search:'검색어별로 연결할 페이지와 도착 후 보여줄 내용을 정하세요. 키워드는 기획 예시입니다. 검색량과 순위는 따로 확인하세요.',
  acquisition:'각 채널에서 만들 자료를 정하세요. 집행 전·후 확인할 항목과 연결 위치를 함께 볼 수 있습니다.',
  conversion:'각 단계에서 무엇을 완료로 셀지 정하세요. 측정 이름은 운영 계정에 맞춰 사용할 예시입니다.',
};

export default function ServiceStrategyPanel({plan,view,purpose,allowAiBrief=false,embedded=false}:{plan:ServiceStrategy;view:View;purpose?:WebsitePurpose;allowAiBrief?:boolean;embedded?:boolean}){
  const generic=plan.industry==='noncommerce';
  const totals={observed:plan.findings.filter(f=>f.evidence.length).length,sourcePages:new Set(plan.sources.map(s=>s.url)).size};
  const title={segments:generic?'고객이 결정하기 전 확인할 질문':'서비스별 고객과 선택 기준',search:generic?'검색어별로 안내할 페이지 정하기':'검색어부터 견적 상담까지 연결하기',acquisition:'채널별 운영과 콘텐츠 제작',conversion:generic?'무엇을 완료로 셀지 정하기':'유효 견적과 계약까지 확인하기'}[view];
  const scopeId='report-service-content-'+view;
  const request=allowAiBrief&&(view==='acquisition'||view==='conversion')?strategyRequest(plan,view):undefined;
  return <section className="report-card service-strategy" aria-label={title}>
    {embedded?<h3 className="sr-only">{title}</h3>:<><h3>{title}</h3><p className="service-strategy-lead">{introductions[view]}</p></>}
    <StrategyReadingTools scopeId={scopeId} request={request}/>
    <div id={scopeId}>
    {view==='segments'&&<>
      <dl className="service-strategy-counts" aria-label="수집 범위 요약">
        <div><dt>원문 페이지</dt><dd>{totals.sourcePages}개</dd></div>
        <div><dt>관련 문구 확인</dt><dd>{totals.observed}개</dd></div>
        <div><dt>근거 추가 확인</dt><dd>{plan.findings.length-totals.observed}개</dd></div>
      </dl>
      {!!plan.findings.length&&<details className="service-strategy-evidence">
        <summary className="simple-report-summary"><span>업종별 확인 항목과 원문 보기</span></summary>
        <div className="service-strategy-grid">
          {plan.findings.map(serviceFindingPresentation).map(f=>{
            const index=matchingCheck(f,purpose);
            const joined=f.evidence.map(e=>e.text).join(' / ');
            const separatelyRecorded=f.evidence.length&&f.observed&&!joined.startsWith(f.observed);
            return <article key={f.title}>
              <h4><u className="service-fact-title">{f.title}</u></h4>
              {index>=0?
                <ReportJumpLink id={purposeCheckAnchor(index)}>{f.title} 근거와 확인 방법</ReportJumpLink>:
                f.evidence.length?<ul className="service-source-quotes">{f.evidence.map((e,i)=><li key={i}><blockquote>{e.text}</blockquote><SourceLink url={e.url} label={`${f.title} 원문 ${i+1}`}/></li>)}</ul>:<p>이번 수집에서 관련 문구를 찾지 못했습니다.</p>}
              {!!separatelyRecorded&&<LongReadingText text={f.observed}/>}
              {f.interpretation&&<><h5>관측 해석</h5><LongReadingText text={f.interpretation}/></>}
              {f.action&&<><h5>수정 제안</h5><LongReadingText text={f.action}/></>}
            </article>;
          })}
        </div>
      </details>}
      <h4 className="service-strategy-section-title">이용자가 다음 단계로 넘어가기 전</h4>
      <DecisionJourney segments={plan.segments} generic={generic}/>
    </>}
    {view==='search'&&<LandingRoutes segments={plan.segments} linkQuestions={generic&&!!purpose}/>}
    {view==='acquisition'&&<>
      <ChannelMatrix channels={plan.channels}/>
      {plan.content.length>0&&<><h4 className="service-strategy-section-title">콘텐츠별 제작 순서</h4><ContentStoryboard content={plan.content}/></>}
    </>}
    {view==='conversion'&&<>
      <MeasurementPath funnel={plan.funnel}/>
      {plan.metrics.length>0&&<><h4 className="service-strategy-section-title">운영 데이터로 확인할 지표</h4><MetricDefinitions metrics={plan.metrics}/></>}
      {plan.experiments.length>0&&<><h4 className="service-strategy-section-title">{generic?'변경 후 비교할 항목':'4주 실행·검증 순서'}</h4><ExperimentMap experiments={plan.experiments}/></>}
    </>}
    </div>
  </section>;
}
