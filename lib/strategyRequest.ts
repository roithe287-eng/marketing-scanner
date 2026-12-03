import type {ServiceStrategy} from './serviceStrategy';

type HandoffView='acquisition'|'conversion';

/** Format this report's authored plan. No external request or new recommendation is made. */
export function strategyRequest(plan:ServiceStrategy,view:HandoffView):string {
  const blocks:string[]=[
    view==='acquisition'?'아래 진단에서 제안한 채널과 콘텐츠를 담당자가 제작할 수 있는 작업 목록으로 정리해 주세요.':'아래 진단의 단계와 지표를 사용해 측정 명세와 실행 검증표를 작성해 주세요.',
    '대상 URL · '+plan.targetUrl,
    plan.notice,
    '확인된 원문, 계획상의 예시, 추가로 확인할 내용을 구분하세요. 기록에 없는 성과 수치나 제공 조건은 추가 확인으로 남겨 주세요.',
  ];
  if(view==='acquisition'){
    for(const channel of plan.channels)blocks.push([
      channel.label, '역할 · '+channel.role,'운영 · '+channel.setup,'소재 · '+channel.creative,
      '기록할 성과 · '+channel.conversion,'집행 전·후 확인 · '+channel.review,
    ].join('\n'));
    for(const item of plan.content)blocks.push([
      item.title,item.angle,...item.outline.map((step,i)=>`${i+1}. ${step}`),'다음 행동 · '+item.cta,
      ...item.sourceUrls.map(url=>'제작 근거 · '+url),
    ].join('\n'));
  }else{
    for(const step of plan.funnel)blocks.push([
      step.stage,'완료 정의 · '+step.definition,'확인 기준 · '+step.check,'측정 이름 예시 · '+step.event,
    ].join('\n'));
    for(const metric of plan.metrics)blocks.push([
      metric.name,'계산식 · '+metric.formula,'필요한 데이터 · '+metric.required,'해석 · '+metric.interpretation,
    ].join('\n'));
    for(const exp of plan.experiments)blocks.push([
      exp.title,'가설 · '+exp.hypothesis,'변경 · '+exp.change,'검증 지표 · '+exp.metric,'판단 기준 · '+exp.decision,
    ].join('\n'));
  }
  return blocks.filter(Boolean).join('\n\n');
}
