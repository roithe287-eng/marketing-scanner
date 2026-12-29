import React from 'react';
import {ReadingToggle} from './ReadingDisclosure';

const features = [
  {kind:'search',title:'검색·AI 노출',description:'검색엔진과 AI가 읽기 어려운 부분을 찾습니다.'},
  {kind:'citation',title:'브랜드 언급·출처',description:'OpenAI 답변의 언급·인용과 네이버 AI 브리핑에 대비할 홈페이지 근거를 구분합니다.'},
  {kind:'competition',title:'경쟁사 비교',description:'같은 검색어에서 경쟁사가 강조한 내용을 비교합니다.'},
  {kind:'rewrite',title:'문구 개선',description:'원문과 추천 문장을 나란히 보여드립니다.'},
  {kind:'action',title:'실행 우선순위',description:'먼저 바꿀 곳과 수정 후 확인할 지표를 짚습니다.'},
  {kind:'diagnosis',title:'전환 흐름·UX',description:'문의와 구매를 막는 요소를 8개 영역에서 찾습니다.'},
] as const;

// Keep labels legible inside the 92px-wide illustration on the smallest screens.
function DiagramLabel({x,y,children,inverted=false}:{
  x:number; y:number; children:React.ReactNode; inverted?:boolean;
}) {
  return <text x={x} y={y} fill={inverted?'white':'currentColor'} stroke="none"
    fontSize="15.5" fontWeight="730" textAnchor="middle" dominantBaseline="central"
    alignmentBaseline="central">{children}</text>;
}

function Diagram({kind}:{kind:typeof features[number]['kind']}) {
  switch (kind) {
    case 'search':
      return <>
        <rect x="6" y="14" width="32" height="44" rx="5" fill="white"/>
        <path d="M13 26h18M13 34h18M13 42h10M43 36h13m-5-5 5 5-5 5"/>
        <rect x="62" y="7" width="52" height="26" rx="6" fill="white"/>
        <rect x="62" y="39" width="52" height="26" rx="6" fill="currentColor"/>
        <DiagramLabel x={88} y={20}>SEO</DiagramLabel>
        <DiagramLabel x={88} y={52} inverted>AI</DiagramLabel>
      </>;
    case 'citation':
      return <>
        <path d="M12 8h60q6 0 6 6v20q0 6-6 6H29L18 50V40h-6q-6 0-6-6V14q0-6 6-6Z" fill="white"/>
        <path d="M16 20h12m-12 7h7"/>
        <DiagramLabel x={52} y={24}>언급</DiagramLabel>
        <rect x="60" y="36" width="54" height="28" rx="6" fill="currentColor"/>
        <DiagramLabel x={87} y={50} inverted>출처</DiagramLabel>
      </>;
    case 'competition':
      return <>
        <path d="M9 8v55h102M9 36h102M60 8v55" opacity=".3"/>
        <circle cx="28" cy="22" r="11" fill="#c4dafa"/>
        <circle cx="97" cy="19" r="9" fill="#90b9fa"/>
        <circle cx="61" cy="42" r="21" fill="currentColor"/>
        <DiagramLabel x={61} y={42} inverted>우리</DiagramLabel>
      </>;
    case 'rewrite':
      return <>
        <rect x="5" y="14" width="44" height="44" rx="7" fill="white"/>
        <rect x="71" y="14" width="44" height="44" rx="7" fill="currentColor"/>
        <path d="M54 36h12m-5-5 5 5-5 5M14 47h26"/>
        <path d="M80 47h26" stroke="#85f2de" strokeWidth="3"/>
        <DiagramLabel x={27} y={32}>기존</DiagramLabel>
        <DiagramLabel x={93} y={32} inverted>개선</DiagramLabel>
      </>;
    case 'action':
      return <>
        <path d="M21 24h78" opacity=".5"/>
        {[21,60,99].map((x,i)=><g key={x}>
          <circle cx={x} cy="24" r="14" fill={i===2?'currentColor':'white'}/>
          <DiagramLabel x={x} y={24} inverted={i===2}>{i+1}</DiagramLabel>
          <DiagramLabel x={x} y={55}>{['확인','수정','측정'][i]}</DiagramLabel>
        </g>)}
      </>;
    case 'diagnosis':
      return <>
        <path d="m60 5 22 9 9 22-9 22-22 9-22-9-9-22 9-22Z" opacity=".36"/>
        <path d="m60 5 14 17 17 14-16 16-15 15-14-17-17-14 18-13Z" fill="#c5e0ff"/>
        {[[60,5],[82,14],[91,36],[82,58],[60,67],[38,58],[29,36],[38,14]].map(([x,y])=>
          <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="currentColor"/>)}
        <circle cx="60" cy="36" r="14" fill="white"/>
        <DiagramLabel x={60} y={36}>8</DiagramLabel>
      </>;
  }
}
function FeatureGraphic({kind}:{kind:typeof features[number]['kind']}) {
  return <div className="scanner-common-graphic" aria-hidden="true">
    <svg viewBox="0 0 120 72" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round">
      <Diagram kind={kind}/>
    </svg>
  </div>;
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
