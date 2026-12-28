'use client';
import ReadingText from './ReadingText';
import DraftText from './DraftText';
import {competitionScopeLabel} from '@/lib/competitionScope';
import ReadingDisclosure,{ReadingToggle} from '../ReadingDisclosure';
import ReportJumpLink from './ReportJumpLink';
import {CompactText} from './ReportVisualSummary';
import {Guidebook} from './SiteGuidebook';
import EvidenceFlow from './EvidenceFlow';
import {buildSiteGuide,guideInstruction} from '@/lib/siteGuidebook';
import React,{useId,useState,type CSSProperties} from 'react';
import PositionEvidenceReview from './PositionEvidenceReview';
import {POSITION_INDUSTRIES,type PositionCategory} from '@/lib/industryPositioning';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildCompetitorPositioning,POSITION_AXES,POSITION_NOTE,POSITION_CRITERIA,positioningActions,positioningBrief,positionCoordinates,positionDiameter,POSITION_SIZE_NOTE} from '@/lib/competitorPositioning';
import {COMPETITOR_API_NOTE,COMPETITOR_KEYWORD_NOTE,COMPETITOR_SOURCES} from '@/lib/competitorResearch';
import type {OwnProductContext} from '@/lib/ownProductSchema';
import {safeHttpUrl} from '@/lib/citationMeasurement';

function productSnapshotKey(context:OwnProductContext) {
  return JSON.stringify([context.status,context.discovery,context.attemptedPages,context.note,context.commerce,
    (context.discoveryAttempts||[]).map(a=>[a.provider,a.returnedCount,a.productLinkCount,a.status]),
    context.sources.map(s=>[s.url,s.name,s.description,s.categories,s.kind])]);
}

// Only pair an option link with an unambiguous product path in this snapshot.
// Do not infer a title from a slug or discard a channel's original URL.
function groupProductRoutes(sources:OwnProductContext['sources']){
  const rows=sources.map((source,index)=>{
    const href=safeHttpUrl(source.url);
    const url=href?new URL(href):null;
    const path=url&&!url.search&&!url.hash&&/^\/product\/[^/]+\/\d+(?:\/category\/\d+\/display\/\d+)?\/?$/.test(url.pathname)
      ?url.host.replace(/^www\./,'')+url.pathname.replace(/\/category\/\d+\/display\/\d+\/?$/,'').replace(/\/$/,''):'';
    return {source,index,href,path,option:/^옵션\s*선택$/.test(source.name.trim()),more:[] as number[]};
  });
  return rows.filter(row=>{
    if(!row.option||!row.path)return true;
    const matches=rows.filter(other=>!other.option&&other.source.name.trim()&&other.path===row.path);
    if(matches.length!==1)return true;
    matches[0].more.push(row.index);
    return false;
  });
}

export function ProductCollection({context,defaultOpen=true}:{context?:OwnProductContext;defaultOpen?:boolean}){
  if(!context)return null;
  const groups=groupProductRoutes(context.sources);
  const labels={observed:'자사 상품 원문 확인',not_observed:'공개 경로에서 상품 원문 미확인',unavailable:'상품 원문 추가 수집 제한',blocked:'상품 원문 접근 규칙에 따라 수집 중단'};
  return <details className="position-method" open={defaultOpen}><summary className="report-caption-fold"><span>{labels[context.status]}{context.sources.length?(groups.length<context.sources.length?` · 상품 카드 ${groups.length}개 · 원문 ${context.sources.length}개`:` · 표본 ${context.sources.length}개`):''}</span><ReadingToggle variant="report"/></summary><div>
    <p>{context.discovery==='public_catalog'?'로그인 없이 열린 상품 목록에서 상품명·분류·설명·주소를 읽었습니다. 상세 페이지를 확인한 상품은 구분해 표시합니다. 가격·재고·고객·주문 정보는 저장하지 않습니다.':(context.discovery==='naver_web'||context.discovery==='naver_shop')?(context.sources.length?'네이버 검색 API에서 상품 주소를 찾았습니다. 상품 근거와 AI 분석에는 검색 요약을 제외하고 상품 원문만 사용했습니다.':'네이버 공식 검색 API에서 자사 상품 주소를 찾고, 해당 페이지의 원문을 읽으려 했습니다.'):context.discovery==='public_sitemap'?'사이트맵에서 상품 주소를 찾은 뒤 상세 페이지를 직접 읽었습니다. 상품 설명의 출처는 해당 상세 페이지입니다.':context.discovery==='public_categories'?'홈페이지의 공개 상품 분류나 목록에서 상품을 찾고, 상세 페이지에 접속을 시도했습니다.':context.discovery==='public_links'?'홈페이지에 연결된 상품 페이지에 접속해 공개 원문을 읽으려 했습니다.':'입력한 페이지에서 공개 상품 정보와 구조화 데이터를 읽으려 했습니다.'}</p>
    <CompactText text={context.note}/>{context.discoveryAttempts?.map((a,i)=><p key={i}>{a.provider==='naver_shop'?'쇼핑 검색':'웹문서 검색'} · {a.status==='unavailable'?'API 응답 확인 제한':`응답 ${a.returnedCount}건 중 자사 상품 링크 ${a.productLinkCount}개`}</p>)}
    {context.sources.length?<ul className="own-product-sources">{groups.map(({source:s,href,index:i,option,more})=>{
      const name=option?'옵션 선택 링크 · 상품명 확인 필요':s.name.trim()||('상품 '+(i+1));
      return <li key={`${s.url}-${i}`}>
        <div><strong>{name}</strong>{s.kind==='catalog_product'?' · 공개 상품 목록':''}
          {s.categories.length>0&&<span className="own-product-category">{s.categories.join(' / ')}</span>}
          {more.map(index=>{
            const alternate=context.sources[index],url=safeHttpUrl(alternate.url);
            return url&&<a className="product-option-link" key={index} href={url} title={url} target="_blank" rel="noopener noreferrer"
              aria-label={`옵션 선택 경로 · ${index+1}. ${name}`}>옵션 선택 경로{alternate.categories.length>0?' · '+alternate.categories.join(' / '):''} <span aria-hidden="true">↗</span></a>;
          })}
        </div>
        {href?<p><a href={href} title={href} target="_blank" rel="noopener noreferrer" aria-label={`상품 원문 확인 · ${i+1}. ${name}`}>상품 원문 확인 <span aria-hidden="true">↗</span></a></p>
          :<span className="own-product-unavailable">원문 주소 확인 필요</span>}
      </li>;
    })}</ul>:<p>동적 로딩, 사이트의 접근 규칙, 검색 API 범위 때문에 상품 원문을 읽지 못할 수 있습니다. 상품 유무는 해당 사이트에서 확인하세요.</p>}
  </div></details>;
}

function bubbleStyle(count:number) {
  const mobile=positionDiameter(count,true);
  return {
    '--bubble-size':positionDiameter(count)+'px',
    '--bubble-mobile-size':mobile+'px',
    '--bubble-ratio':mobile/positionDiameter(8,true)
  } as CSSProperties;
}

export default function CompetitorLandscape({report,productContextInScope,linkToCandidateCards=false}:{report:MarketingReport;productContextInScope?:OwnProductContext;linkToCandidateCards?:boolean}) {
  const [selected,setSelected]=useState('own'),[status,setStatus]=useState(''),[fallback,setFallback]=useState('');const id=useId();
  const [industry,setIndustry]=useState<PositionCategory|undefined>();
  const model=buildCompetitorPositioning(report,industry);if(!model)return null;
  const {analysis,rows,groups,own,known}=model,research=analysis.research;
  const product=research?.productContext;
  const sameProductContext=!!product&&!!productContextInScope&&productSnapshotKey(product)===productSnapshotKey(productContextInScope);
  const productEvidence=product&&(sameProductContext
    ? <p className="report-related-link"><ReportJumpLink id="report-scope-product-originals">비교 후보를 고를 때 사용한 자사 상품 페이지</ReportJumpLink></p>
    : <ProductCollection context={product} defaultOpen={false}/>);
  const active=rows.find(r=>r.id===selected)||own,actions=positioningActions(own);
  const choose=(value:string)=>{setSelected(value);setStatus('');setFallback('');};
  async function copy(){const text=positioningBrief(report,own)+'\n\n'+actions.map(a=>guideInstruction(buildSiteGuide(report,{title:a.title,evidence:a.evidence,proposal:a.template}))).join('\n\n');try{await navigator.clipboard.writeText(text);setStatus('자사 개선 작업을 복사했습니다.');setFallback('');}catch{setStatus('아래 내용을 직접 복사하세요.');setFallback(text);}}
  if(!analysis.competitors.length)return <section className="report-card competitor-landscape" aria-label="검색 메시지 포지셔닝"><p className="report-eyebrow">COMPETITOR RELEVANCE</p><h3>경쟁사 선정을 보류했습니다</h3><p className="report-note">{research?.selectionMessage||'대상 상품·서비스와 관련성을 확인한 비교 후보가 없습니다. 관련 없는 업체로 비교표를 채우지 않았습니다.'}</p>{productEvidence}{research?.attemptedKeywords.some(q=>q!==analysis.searchKeyword)&&<p className="report-note">후보를 찾은 검색어: {research.attemptedKeywords.join(' → ')}</p>}{analysis.searchKeyword&&<p>검토한 검색어: <strong>{analysis.searchKeyword}</strong></p>}{(analysis.filtering?.policyVersion??0)<3&&<p className="report-note">이전 선정 기준의 보고서입니다. 채용·기업정보 등 명확히 관련 없는 페이지를 제외했습니다. 최신 상품·서비스 관련성 검증을 적용하려면 URL을 재진단해 주세요.</p>}{!!analysis.filtering?.excluded.length&&<details className="position-method"><summary className="report-caption-fold"><span>제외한 페이지와 이유</span><ReadingToggle variant="report"/></summary><ul>{analysis.filtering.excluded.map((c,i)=><li key={`${c.domain}-${i}`}><strong>{c.domain}</strong> · {c.reason}</li>)}</ul></details>}<p className="report-note">먼저 추가 수집 기록과 읽을 수 있었던 원문을 보세요. 개별 상품이나 서비스 소개 페이지로 다시 진단할 수도 있습니다.</p></section>;
  return <section className="report-card competitor-landscape" aria-label="검색 메시지 포지셔닝">
    <div className="report-card-heading"><p className="report-eyebrow">SEARCH CONTEXT → MESSAGE → ACTION</p><h3>같은 검색어에서, 고객에게 무엇을 설명하고 있나요?</h3><p className="report-note">같은 검색어로 발견한 업체가 고객에게 무엇을 설명하는지 비교하고, 자사 페이지에 보강할 정보를 고르세요.</p></div>
    {analysis.ourSite?.scope&&<p className="report-note">비교 기준: <strong>{competitionScopeLabel(analysis.ourSite.scope)}</strong></p>}
    <div className="position-query"><div><span>{research?.productContext?.sources.length?'확인한 상품군의 비교 키워드':'이번 비교의 대표 키워드'}</span><strong>{analysis.searchKeyword||'미저장'}</strong></div><span className="position-tag" aria-label={`외부 후보 ${analysis.competitors.length}곳 중 제목과 설명을 모두 확인해 비교 가능한 곳 ${known.length}곳`}>원문 비교 가능 {known.length}/{analysis.competitors.length}곳</span></div>

    {productEvidence}
    <CompactText className="position-lead" text={COMPETITOR_API_NOTE} summary="네이버 웹문서 API의 비교 후보입니다. 실제 검색 순위·직접 경쟁 여부는 별도 확인하세요."/>
    {(analysis.filtering?.policyVersion??0)<3&&<p className="report-note">이 보고서는 이전 기준으로 후보를 골랐습니다. 현재 기준으로 상품·서비스가 일치하는지 확인하려면 다시 진단하세요.</p>}
    <ReadingDisclosure title="검색 결과에서 비교 후보를 고른 과정" className="report-position-selection"><ol className="position-selection-flow" aria-label="경쟁사 선정 과정">
      <li><span>01 · 키워드 선정</span><strong>페이지의 주제</strong><p>주력 상품·서비스 표현에서 선택</p></li>
      <li><span>02 · 검색 응답</span><strong>{research?`${research.returnedCount}건`:analysis.filtering?`${analysis.filtering.reviewedCount}건`:'기록 미저장'}</strong><p>네이버 웹문서 API 응답</p></li>
      <li><span>03 · 관련성 검증</span><strong>{analysis.filtering?`${analysis.filtering.excluded.length}건 제외`:'상세 기록 미저장'}</strong><p>업무·분야·지역과 원문 일치 확인</p></li>
      <li><span>04 · 비교 후보</span><strong>{analysis.competitors.length}개</strong><p>원문을 확보해 도표에 표시 가능 {known.length}개</p></li>
    </ol><div className="report-position-method">
      <p>{research?.keywordReason||'이전 보고서에는 키워드 선정 근거와 검색 시각이 저장되지 않았습니다. 현재 저장된 키워드와 후보만 비교하며, 새 기준의 선정 기록은 재진단 시 추가됩니다.'}</p><p>{COMPETITOR_KEYWORD_NOTE}</p>
      {research&&<><p>검색 시각: {new Date(research.capturedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} (한국시간) · 요청 {research.requestedCount}건 · 시작 위치 {research.apiStart}</p><dl className="report-purpose-overview">
        <div><dt>1차 검토 통과</dt><dd>{research.eligibleCount}개 후보</dd></div>
        <div><dt>페이지 수집</dt><dd>{analysis.filtering?`시도 ${analysis.filtering.metadataCheckedCount}개 · `:''}응답 성공 {research.successfulPages}개</dd></div>
        <div><dt>수집 한도로 보류</dt><dd>{research.budgetDeferredCount}개</dd></div>
      </dl><p>‘응답 성공’은 서버가 응답한 페이지 수입니다. 제목과 설명까지 확보한 수는 ‘비교 가능’에서 확인하세요. 관련 표현과 검색 응답 순서로 최대 5곳을 보여 줍니다.</p>
        {(research.attemptedKeywords.length>1||research.attemptedKeywords.some(q=>q!==analysis.searchKeyword))&&<p>시도한 검색어는 {research.attemptedKeywords.join(' → ')}입니다. 도표에는 마지막 검색어의 결과를 사용했습니다.{(product?.commerce||product?.discovery==='public_catalog')?' 판매처를 찾으려고 구매 의도가 담긴 검색어를 포함했습니다.':''}</p>}
        <h4>대표 검색어를 고른 근거 문구</h4>{research.keywordEvidence.map((e,i)=><blockquote key={i}><strong>{e.field} · {e.matched.join(' · ')}</strong><p>{e.text}</p></blockquote>)}
        {!!research.alternatives.length&&<><h4>원문에 있는 다른 비교 키워드 후보</h4><ul>{research.alternatives.map(a=><li key={a.keyword}><strong>{a.keyword}</strong> · {a.fields.join(' / ')}</li>)}</ul><p>아직 검색하지 않은 후보입니다. 표시 순서로 검색량이나 경쟁 적합성을 판단할 수 없습니다.</p></>}
      </>}
      <p>후보의 제목·설명·대표 제목(H1)과 자사 본문을 대조합니다. 업무·판매 방식·분야·지역이 맞고 원문 근거가 충분한 후보를 남깁니다.</p>
      {analysis.filtering?.excluded.length?<><h4>제외한 페이지와 이유</h4><ul>{analysis.filtering.excluded.map((c,i)=><li key={`${c.domain}-${i}`}><strong>{c.domain}</strong> · {c.reason}<p>{c.title}</p></li>)}</ul></>:null}
      <div className="position-sources">{COMPETITOR_SOURCES.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>)}</div>
    </div></ReadingDisclosure>

    <div className="position-map-heading"><p className="report-eyebrow">MESSAGE POSITIONING</p><h4>업종에 맞춰 비교하는 설명과 근거</h4><CompactText text={POSITION_NOTE} summary="제목·설명에 나타난 정보 단서의 비교입니다. 성과·가격·품질 점수가 아닙니다."/></div>
    <div className="position-industry"><label>도표에서 비교할 업종<select value={model.profile.id} onChange={e=>{setIndustry(e.target.value as PositionCategory);choose('own');}}>{Object.entries(POSITION_INDUSTRIES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><p>{model.industryBasis}. 모든 업체에 같은 업종 기준을 적용합니다. 업종 선택은 이 화면에만 반영되며 PDF·공유에는 기본 업종을 사용합니다.</p></div>
    <div className="position-axis-cards"><article><span>가로축 · 어떤 상품·서비스인가요?</span><h5>{model.profile.criteria.slice(0,2).map(c=>c.label).join(' · ')}</h5><p>오른쪽에 있는 사이트일수록 제공 내용과 이용 조건을 설명하는 표현이 많습니다.</p></article><article><span>세로축 · 무엇을 확인하고 이용하나요?</span><h5>{model.profile.criteria.slice(2).map(c=>c.label).join(' · ')}</h5><p>위쪽에 있는 사이트일수록 선택 근거와 이용 방법을 설명하는 표현이 많습니다.</p></article></div>
    <div className="position-size-guide"><div><span className="report-eyebrow">BUBBLE SIZE</span><h5>원이 클수록 선택에 도움이 되는 표현이 많습니다</h5><CompactText text={POSITION_SIZE_NOTE}/></div><div className="position-size-samples" aria-label="버블 크기 예시">{[0,4,8].map(n=><div key={n}><i aria-hidden="true" style={bubbleStyle(n)}/><span>{n}개{n===8?' 이상':''}</span></div>)}</div></div>
    <figure className="position-figure"><div className="position-y-caption"><strong>Y · {POSITION_AXES.y}</strong><span>상단: 근거·이용 단서가 더 많음</span></div>
      <div className="position-chart-grid">
      <div className="position-y-scale" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
      <div className="position-plot" aria-label="검색 메시지 비교 도표">
        <div className="position-quadrants" aria-hidden="true"><div/><div/><div/><div/></div>
        <div className="position-grid-lines" aria-hidden="true"/>
        {groups.map(g=>{
          const point=positionCoordinates(g.x,g.y);
          const index=g.rows.findIndex(row=>row.id===active.id);
          const next=g.rows[(index+1)%g.rows.length];
          return <button type="button" key={`${g.x}:${g.y}`} className={`position-dot ${g.rows.some(r=>r.own)?'is-own':''} ${index>=0?'is-active':''}`}
            style={{...bubbleStyle(g.signalCount),'--point-x':point.left+'%','--point-y':point.top+'%',
              '--compact-x':(10+.8*g.x)+'%','--compact-y':(90-.8*g.y)+'%'} as CSSProperties}
            aria-pressed={index>=0} aria-controls={`${id}-evidence`}
            aria-label={`${g.rows.map(r=>r.own?'자사':r.name).join(', ')} · X ${g.x} · Y ${g.y} · 선택 정보 단서 ${g.signalCount.toFixed(1)}개${g.rows.length>1?` · 같은 위치, 누르면 ${next.own?'자사':next.name} 선택`:''}`}
            onClick={()=>choose(next.id)}>{g.rows.length>1?`${g.rows.length}곳`:g.rows[0].own?'자사':g.rows[0].id.split('-')[1]}</button>;
        })}
        {!groups.length&&<p className="position-empty">같은 기준으로 비교할 원문이 없어<br/>좌표를 표시하지 않습니다.</p>}
      </div>
      <div className="position-x-scale" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>
      </div><div className="position-x-caption"><strong>X · {POSITION_AXES.x}</strong><span>오른쪽: 제공 정보·조건 단서가 더 많음</span></div>
      <div className="position-quadrant-key" aria-label="도표의 영역 안내"><span>왼쪽 위 · 제공 내용 보완</span><span>오른쪽 위 · 설명·근거 함께 확인</span><span>왼쪽 아래 · 설명·근거 함께 보완</span><span>오른쪽 아래 · 선택·이용 근거 보완</span></div>
      <figcaption>도표의 원이나 아래 업체명을 누르면 원문 근거를 볼 수 있습니다.{groups.some(g=>g.rows.length>1)&&' 같은 위치의 원을 다시 누르면 다음 업체로 바뀝니다.'}</figcaption>
    </figure>
    <div className="position-site-list" role="group" aria-label="도표에서 근거를 확인할 사이트">{rows.map((r,i)=><button type="button" key={r.id} aria-pressed={active.id===r.id} aria-controls={`${id}-evidence`} onClick={()=>choose(r.id)}><span className={r.own?'is-own':''}>{r.own?'자사':i}</span><strong>{r.name}</strong><small>{r.x===null?'판정 보류':`X ${r.x} · Y ${r.y} · 단서 ${r.signalCount}`}</small></button>)}</div>
    <article id={`${id}-evidence`} className="position-evidence"><div className="position-evidence-heading"><div><span>{active.own?'자사 원문 확인':'비교 후보 원문 확인'}</span><h4 aria-live="polite">{active.name}</h4></div><strong>{active.x===null?'판정 보류':`X ${active.x} / Y ${active.y}`}</strong></div>
      {active.x===null?<p><ReadingText>{active.reason}</ReadingText></p>:<dl className="report-purpose-overview">
        <div><dt>검색어에 포함된 단어</dt><dd>제목 {active.termFields[0].matched.length}/{active.terms.length}개 · 설명 {active.termFields[1].matched.length}/{active.terms.length}개</dd></div>
        <div><dt>확인한 정보 단서</dt><dd>정보 유형 {active.checks.filter(c=>c.found).length}/4개 · 표현 {active.signalCount}/8개</dd></div>
      </dl>}
      {active.searchRank&&<p>네이버 웹문서 API 응답의 {active.searchRank}번째 항목 · 비교 번호와 별개</p>}
      <div className="position-terms"><strong>비교 검색어 포함 여부 · 좌표와 별도 확인</strong>{active.terms.map(t=><span key={t} data-found={active.matched.includes(t)}>{active.x===null?'—':active.matched.includes(t)?'확인':'미탐지'} · {t}</span>)}</div>
      <PositionEvidenceReview row={active}/>
      {linkToCandidateCards&&!active.own&&<p className="report-related-link"><ReportJumpLink id={`report-competitor-page-${active.id.split('-')[1]}`}>후보의 대표 제목·버튼 문구와 저장된 해석 보기</ReportJumpLink></p>}
    </article>
    <details className="position-method"><summary className="report-caption-fold"><span>좌표 계산 기준</span><ReadingToggle variant="report"/></summary><div><p>선택한 업종의 네 가지 정보 기준으로 계산합니다. 가로축은 앞의 두 기준, 세로축은 뒤의 두 기준에서 찾은 표현 수를 각각 0~100으로 환산합니다. 각 기준은 다른 표현을 최대 2개까지 반영합니다. 분석용 비교 규칙이며 업종 평균이나 성과 지표가 아닙니다.</p><ul>{model.profile.criteria.map(c=><li key={c.id}><strong>{c.label}</strong> · <ReadingText mode="step">{c.action}</ReadingText></li>)}</ul><p>{POSITION_SIZE_NOTE} 같은 기준의 표현은 서로 달라도 최대 2개만 반영합니다. 단서가 0개인 업체도 선택할 수 있도록 작은 원으로 표시합니다.</p><p>제목과 설명을 모두 수집한 업체만 표시합니다. 정보가 부족한 업체는 도표에서 제외합니다. 좌표는 본문·이미지·실제 가격·품질을 평가하지 않습니다.</p></div></details>
    <div className="position-actions"><p className="report-eyebrow">NEXT EDIT FOR YOUR PAGE</p><h4>자사에서 바로 검토할 작업</h4><p>고객이 선택하기 전에 실제로 알아야 할 조건을 골라 페이지에 보완하세요.</p>{actions.map((a,i)=><article key={a.title}><span className="position-step">{String(i+1).padStart(2,'0')}</span><div><h5>{a.title}</h5><EvidenceFlow label={`${a.title} 근거와 실행`} items={[{label:'확인한 근거',role:'current',kicker:'AS-IS',content:a.evidence},{label:'실행 방향',role:'proposal',content:a.action},{label:'확인할 지표',role:'verify',content:a.metric}]}/><div className="position-template"><strong>수정 문구 초안 · 실제 정보 확인 후 사용</strong><p><DraftText text={a.template}/></p></div><Guidebook compact title={a.title} evidence={a.evidence} proposal={a.template}/></div></article>)}<button type="button" className="report-secondary-button" onClick={copy}>자사 개선 작업 복사</button><span role="status">{status}</span>{fallback&&<label className="growth-copy-fallback">선택해서 복사할 작업 지시서<textarea readOnly value={fallback} rows={10}/></label>}</div>
  </section>;
}
