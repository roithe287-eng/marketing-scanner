import React from 'react';
import {ReadingToggle} from './ReadingDisclosure';

const features = [
  {kind:'search',title:'검색·AI 노출',description:<>검색엔진과 AI가 읽을 수 있는 <strong>페이지 구조</strong>인지, 고객이 찾는 <strong>키워드</strong>가 담겼는지 봅니다.</>},
  {kind:'citation',title:'브랜드 언급·출처',description:<>AI 답변에 <strong>브랜드 이름</strong>이 나오는지, 우리 페이지가 <strong>출처</strong>로 연결되는지 구분합니다.</>},
  {kind:'competition',title:'경쟁사 비교',description:<>같은 검색어에 노출된 경쟁사의 <strong>위치와 메시지</strong>를 비교해 우리 페이지에 빠진 정보를 찾습니다.</>},
  {kind:'rewrite',title:'문구 개선',description:<>현재 페이지에서 모호한 표현을 찾아 <strong>어디를 어떻게 바꿀지</strong> 구체적인 문장으로 제안합니다.</>},
  {kind:'action',title:'실행 우선순위',description:<><strong>먼저 할 일</strong>과 일정을 정리하고, 수정 후 어떤 지표로 <strong>변화</strong>를 확인할지 안내합니다.</>},
  {kind:'diagnosis',title:'전환 흐름·UX',description:<>첫인상부터 문의·구매까지, 고객의 행동을 가로막는 요소를 <strong>8개 영역</strong>에서 점검합니다.</>},
] as const;

/** Scalable diagrams stay legible in the compact two-column mobile grid. */
function FeatureGraphic({kind}:{kind:typeof features[number]['kind']}) {
  return <div className="scanner-common-graphic" aria-hidden="true"><svg viewBox="0 0 200 96" fill="none">
    <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {kind==='search'?<><rect x="18" y="17" width="48" height="62" rx="7" fill="white"/><path d="M29 32h26M29 44h26M29 56h17M76 48h20m-6-5 6 5-6 5"/><rect x="108" y="14" width="74" height="30" rx="7" fill="white"/><rect x="108" y="52" width="74" height="30" rx="7" fill="white"/></>:
      kind==='citation'?<><path d="M20 18h115a7 7 0 0 1 7 7v34a7 7 0 0 1-7 7H52L34 78V66H20a7 7 0 0 1-7-7V25a7 7 0 0 1 7-7Z" fill="white"/><path d="M29 32h44M29 43h26"/><rect x="80" y="31" width="48" height="23" rx="5" fill="currentColor" fillOpacity=".1" stroke="none"/><rect x="126" y="58" width="62" height="28" rx="7" fill="white"/></>:
      kind==='competition'?<><path d="M24 16v65h151M25 47h150M100 16v65" opacity=".3"/><circle cx="55" cy="34" r="12" fill="currentColor" fillOpacity=".15"/><circle cx="107" cy="58" r="19" fill="currentColor"/><circle cx="157" cy="28" r="14" fill="currentColor" fillOpacity=".3"/></>:
      kind==='rewrite'?<><rect x="10" y="22" width="72" height="52" rx="8" fill="white"/><rect x="118" y="22" width="72" height="52" rx="8" fill="white"/><path d="M90 48h20m-6-5 6 5-6 5M22 62h47"/><path d="M131 62h46" strokeWidth="4" opacity=".3"/></>:
      kind==='action'?<><path d="M49 37h32M119 37h32" opacity=".4"/>{[30,100,170].map((x,i)=><circle key={x} cx={x} cy="37" r="19" fill={i===2?'currentColor':'white'}/>)}</>:
      <><path d="m100 12 27 10 12 26-12 25-27 11-27-11-12-25 12-26Z" opacity=".3"/><path d="m100 12 14 23 25 13-22 14-17 22-17-22-22-14 25-13Z" fill="currentColor" fillOpacity=".12"/>{[[100,12],[127,22],[139,48],[127,73],[100,84],[73,73],[61,48],[73,22]].map(([x,y])=><circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="currentColor"/>)}<circle cx="100" cy="48" r="16" fill="white"/></>}
    </g>
    {/* Set the baseline on each text node: iOS WebKit does not reliably use a group baseline. */}
    <g fill="currentColor" fontSize="19" fontWeight="700">
      {kind==='search'?<><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="145" y="29">SEO</text><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="145" y="67">AI</text></>:
      kind==='citation'?<><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="104" y="42.5" fontSize="16">언급</text><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="157" y="72" fontSize="16">출처</text></>:
      kind==='competition'?<text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="107" y="58" fill="white" fontSize="15">우리</text>:
      kind==='rewrite'?<><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="46" y="44" fontSize="17">기존</text><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="154" y="44" fontSize="17">개선</text></>:
      kind==='action'?<>{[30,100,170].map((x,i)=><g key={x}><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x={x} y="37" fill={i===2?'white':'currentColor'} fontSize="17">0{i+1}</text><text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x={x} y="76" fontSize="16">{['확인','수정','측정'][i]}</text></g>)}</>:
      <text textAnchor="middle" dominantBaseline="central" alignmentBaseline="central" x="100" y="48">8</text>}
    </g>
  </svg></div>;
}

export default function LandingReportFeatures() {
  return <section id="scanner-report-features" className="scanner-report-features scanner-common-examples" aria-labelledby="scanner-features-heading">
    <div className="scanner-features-heading"><h2 id="scanner-features-heading" className="scanner-example-title"><span>진단 항목</span></h2></div>
    <div className="scanner-feature-grid">{features.map(feature=><article key={feature.kind} id={`scanner-feature-${feature.kind}`} tabIndex={-1} className="scanner-feature-card" data-kind={feature.kind}>
      <FeatureGraphic kind={feature.kind}/>
      <details open className="reading-fold feature-reading"><summary className="reading-summary"><h3>{feature.title}<ReadingToggle/></h3></summary>
        <p className="scanner-feature-description">{feature.description}</p>
      </details>
    </article>)}</div>
  </section>;
}
