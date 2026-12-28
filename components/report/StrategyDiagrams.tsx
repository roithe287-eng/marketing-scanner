import EvidenceSource from './EvidenceSource';
import React from 'react';
import type {ServiceStrategy} from '@/lib/serviceStrategy';
import {reportPhraseKey} from '@/lib/conciseReport';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import DraftText from './DraftText';
import {LongReadingText} from './EvidenceFlow';
import ReportJumpLink from './ReportJumpLink';

export function StrategySource({url,children}:{url:string;children:React.ReactNode}){
  const href=safeHttpUrl(url);
  return href?<a href={href} target="_blank" rel="noopener noreferrer">{children}</a>:<span>{children}</span>;
}

/** A disclosure names its own subject when reached directly by keyboard or a screen reader. */
export function StrategyDetail({label,subject,children,defaultOpen=false}:{label:string;subject:string;children:React.ReactNode;defaultOpen?:boolean}){
  return <details className="strategy-detail" open={defaultOpen||undefined}><summary>{label}<span className="sr-only"> · {subject}</span></summary>
    <div className="strategy-detail-body">{children}</div></details>;
}

export function StrategyField({title,children}:{title:string;children:React.ReactNode}){
  return <div className="strategy-field"><strong>{title}</strong><div>{typeof children==="string"?<DraftText mode={title==='성과 확인'?'check':'body'} text={children}/>:children}</div></div>;
}

function WordList({items}:{items:string[]}){
  return <ul className="strategy-keywords" aria-label="찾을 만한 검색어">{items.map((text,index)=><li key={index}><DraftText text={text}/></li>)}</ul>;
}

export function DecisionJourney({segments,generic}:{segments:ServiceStrategy['segments'];generic:boolean}){
  return <div className="strategy-journey" data-page-model="service-decisions" id="service-questions-path" data-reading-topic="고객 단계별 결정 질문" data-reading-terms="고객 질문 선택 기준 고객 여정" data-reading-graphic="decision-journey">
    {segments.map((s,index)=><article key={s.id} id={`report-service-segment-${s.id}`}>
      <span className="strategy-stop" aria-hidden="true">{index+1}</span>
      <div className="strategy-stage"><h5>{s.label}</h5><LongReadingText text={s.audience}/>
        {s.questions.length>0&&<ul className="strategy-questions" aria-label="고객이 결정하기 전에 묻는 내용">{s.questions.map((q,i)=><li key={i}>{q}</li>)}</ul>}
        {!generic&&<StrategyDetail label="관련 원문과 성과 지표" subject={s.label}>
          {s.evidence.map((e,i)=><div key={i}><blockquote>{e.text}</blockquote><EvidenceSource shown url={e.url} text={e.text}/></div>)}
          <StrategyField title="성과 확인">{s.metric}</StrategyField>
        </StrategyDetail>}
      </div>
    </article>)}
  </div>;
}

export function LandingRoutes({segments,linkQuestions}:{segments:ServiceStrategy['segments'];linkQuestions:boolean}){
  return <div className="strategy-routes" data-page-model="service-landing" id="service-keyword-routes" data-reading-topic="검색어·랜딩 연결 지도" data-reading-terms="검색 의도 키워드 랜딩페이지 첫 화면" data-reading-graphic="keyword-routing">
    {segments.map(s=><article key={s.id} data-stage={s.id}>
      <h4>{s.label}</h4>
      <div className="strategy-route-line">
        {s.keywords.length>0&&<WordList items={s.keywords}/>}
        <div className="strategy-destination"><strong>검색 후 도착할 페이지</strong>
          {s.landingUrl?<StrategySource url={s.landingUrl}>{s.landingUrl}</StrategySource>:<p>연결할 상세 URL을 확인하지 못했습니다. 고객이 방문할 상품·서비스 페이지를 지정하세요.</p>}
        </div>
      </div>
      <div className="strategy-landing-copy"><span>첫 화면 문구 제안</span><p><DraftText text={s.headline}/></p></div>
      <StrategyDetail label="페이지 구성과 버튼 문구" subject={s.label}>
        {!!s.landingBlocks.length&&<StrategyField title="도착 페이지에 놓을 내용"><ol className="strategy-outline">{s.landingBlocks.map((b,i)=><li key={i}><DraftText text={b} emphasizeLead/></li>)}</ol></StrategyField>}
        <StrategyField title="문구 제안 · 대괄호는 확인한 정보로 채우기"><LongReadingText text={s.message} draft/></StrategyField>
        <StrategyField title="버튼 문구">{s.cta}</StrategyField>
        {linkQuestions&&<ReportJumpLink id={`report-service-segment-${s.id}`}>{s.label} 단계의 고객 질문 보기</ReportJumpLink>}
      </StrategyDetail>
    </article>)}
  </div>;
}

export function ChannelMatrix({channels}:{channels:ServiceStrategy['channels']}){
  if(!channels.length)return null;
  return <table className="strategy-matrix" data-page-model="service-channels" id="service-channel-matrix" data-reading-topic="채널별 소재·성과 비교표" data-reading-terms={['광고 소재 기획 측정 채널 운영',...channels.map(c=>c.label)].join(' ')} data-reading-graphic="channel-matrix">
    <caption className="sr-only">채널별 역할, 제작할 소재와 기록할 성과</caption>
    <thead><tr><th scope="col">채널·역할</th><th scope="col">제작할 광고·콘텐츠</th><th scope="col">기록할 성과</th></tr></thead>
    <tbody>{channels.map(c=><tr key={c.id}>
      <th scope="row"><strong>{c.label}</strong><p>{c.role}</p>
        <StrategyDetail label="운영 방법·검수" subject={c.label}>
          <StrategyField title="채널 운영"><LongReadingText text={c.setup}/></StrategyField>
          <StrategyField title="집행 전·후 확인"><LongReadingText text={c.review}/></StrategyField>
        </StrategyDetail>
      </th>
      <td><span className="strategy-mobile-label" aria-hidden="true">제작할 광고·콘텐츠</span><LongReadingText text={c.creative}/></td>
      <td><span className="strategy-mobile-label" aria-hidden="true">기록할 성과</span><LongReadingText text={c.conversion}/></td>
    </tr>)}</tbody>
  </table>;
}

export function ContentStoryboard({content}:{content:ServiceStrategy['content']}){
  if(!content.length)return null;
  return <div className="strategy-storyboard" id="service-content-frames" data-reading-topic="콘텐츠별 제작 순서" data-reading-terms="콘텐츠 스토리보드 제작 근거" data-reading-graphic="content-storyboard">{content.map((c,i)=><article key={i}>
    <h5>{c.title}</h5><LongReadingText text={c.angle}/>
    <div className="strategy-next-action"><strong>다음 행동</strong><span>{c.cta}</span></div>
    {(c.outline.length>0||c.sourceUrls.length>0)&&<StrategyDetail label={c.outline.length?`제작 순서 ${c.outline.length}단계와 근거`:'제작 근거'} subject={c.title} defaultOpen={i===0}>
      {c.outline.length>0&&<ol className="strategy-frame-list" aria-label={c.title+' 제작 순서'}>{c.outline.map((item,j)=><li key={j}><span aria-hidden="true">{j+1}</span><DraftText text={item} emphasizeLead/></li>)}</ol>}
      {c.sourceUrls.length>0&&<div className="service-strategy-links">{c.sourceUrls.map((url,j)=><StrategySource key={j} url={url}>{c.title} 제작 근거 {j+1}</StrategySource>)}</div>}
    </StrategyDetail>}
  </article>)}</div>;
}

export function MeasurementPath({funnel}:{funnel:ServiceStrategy['funnel']}){
  return <ol className="strategy-events" aria-label="단계별 완료 조건" data-page-model="service-conversion" id="service-event-sequence" data-reading-topic="완료 단계와 이벤트 이름" data-reading-terms="이벤트 전환 추적 측정 설계 집계" data-reading-graphic="event-sequence">
    {funnel.map((f,i)=><li key={i}><span className="strategy-stop" aria-hidden="true">{i+1}</span><div>
      <div className="strategy-event-heading"><h4>{f.stage}</h4><span>측정 이름 예시 <code>{f.event}</code></span></div>
      <LongReadingText text={f.definition}/>
      {reportPhraseKey(f.check)!==reportPhraseKey(f.definition)&&<StrategyDetail label="완료 확인" subject={f.stage}><LongReadingText text={f.check}/></StrategyDetail>}
    </div></li>)}
  </ol>;
}

export function MetricDefinitions({metrics}:{metrics:ServiceStrategy['metrics']}){
  return <dl className="strategy-metrics" id="service-metric-formulas" data-reading-topic="운영 지표 계산식" data-reading-terms="지표 산식 분모 분자 필요한 데이터" data-reading-graphic="metric-formulas">{metrics.map((m,i)=><div key={i}>
    <dt>{m.name}</dt><dd><p className="strategy-formula">{m.formula}</p>
      <StrategyDetail label="필요한 데이터와 해석" subject={m.name}>
        <StrategyField title="계산에 필요한 데이터"><LongReadingText text={m.required}/></StrategyField>
        <StrategyField title="이 수치를 읽는 법"><LongReadingText text={m.interpretation}/></StrategyField>
      </StrategyDetail></dd>
  </div>)}</dl>;
}

export function ExperimentMap({experiments}:{experiments:ServiceStrategy['experiments']}){
  return <div className="strategy-experiments" id="service-experiment-map" data-reading-topic="실험 가설·판단 기준" data-reading-terms="검증안 측정 실험 유지 비교" data-reading-graphic="experiment-map">{experiments.map((e,i)=><article key={i}>
    <h5>{e.title}</h5><div className="strategy-test-pair"><StrategyField title="실행할 변경"><LongReadingText text={e.change}/></StrategyField><StrategyField title="확인 지표">{e.metric}</StrategyField></div>
    <StrategyDetail label="가설과 유지 기준" subject={e.title}>
      <StrategyField title="검토할 가설"><LongReadingText text={e.hypothesis}/></StrategyField>
      <StrategyField title="유지할지 판단하는 기준"><LongReadingText text={e.decision}/></StrategyField>
    </StrategyDetail>
  </article>)}</div>;
}
