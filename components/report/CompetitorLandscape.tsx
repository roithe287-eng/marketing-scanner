'use client';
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

export function ProductCollection({context,defaultOpen=true}:{context?:OwnProductContext;defaultOpen?:boolean}){
  if(!context)return null;
  const labels={observed:'자사 상품 원문 확인',not_observed:'공개 경로에서 상품 원문 미확인',unavailable:'상품 원문 추가 수집 제한',blocked:'상품 원문 접근 규칙에 따라 수집 중단'};
  return <details className="position-method" open={defaultOpen}><summary className="report-caption-fold"><span>{labels[context.status]}{context.sources.length?` · 표본 ${context.sources.length}개`:''}</span><ReadingToggle variant="report"/></summary><div>
    <p>{context.discovery==='public_catalog'?'홈페이지 화면을 채우는 공개 상품 목록을 로그인 없이 읽었습니다. 공개 목록과 확인된 상품 상세를 구분하며, 상품명·분류·설명·상품 URL을 사용합니다. 가격·재고·고객·주문 데이터는 저장하지 않습니다.':(context.discovery==='naver_web'||context.discovery==='naver_shop')?(context.sources.length?'네이버 공식 검색 API로 자사 상품 URL을 찾고, 해당 사이트에서 상품 원문을 직접 읽었습니다. 검색 요약은 상품 근거나 AI 입력으로 사용하지 않았습니다.':'네이버 공식 검색 API를 통한 자사 상품 URL 검색과 상품 원문 수집을 시도했습니다.'):context.discovery==='public_sitemap'?'공개 사이트맵에서 자사 상품 URL을 찾고, 해당 상품 페이지의 원문을 직접 확인했습니다. 사이트맵 자체는 상품 설명의 근거로 쓰지 않습니다.':context.discovery==='public_categories'?'홈페이지에 연결된 공개 상품 분류·목록에서 상품을 확인하고 상세 원문 수집을 시도했습니다.':context.discovery==='public_links'?'홈페이지에 연결된 공개 상품 페이지의 원문 수집을 시도했습니다.':'입력 페이지의 공개 구조화 데이터와 상품 정보를 수집하도록 시도했습니다.'}</p>
    <CompactText text={context.note}/>{context.discoveryAttempts?.map((a,i)=><p key={i}>{a.provider==='naver_shop'?'쇼핑 검색':'웹문서 검색'} · {a.status==='unavailable'?'API 응답 확인 제한':`응답 ${a.returnedCount}건 중 자사 상품 링크 ${a.productLinkCount}개`}</p>)}
    {context.sources.length?<ul>{context.sources.map((s,i)=><li key={`${s.url}-${i}`}><strong>{s.name}</strong>{s.kind==='catalog_product'?' · 공개 상품 목록':''}{s.categories.length?` · ${s.categories.join(' / ')}`:''}{safeHttpUrl(s.url)&&<p><a href={safeHttpUrl(s.url)!} target="_blank" rel="noopener noreferrer">상품 원문 확인</a></p>}</li>)}</ul>:<p>상품이 없다는 뜻이 아닙니다. 동적 로딩·접근 규칙·검색 API 범위 때문에 원문을 확인하지 못할 수 있습니다.</p>}
  </div></details>;
}

export default function CompetitorLandscape({report,productContextInScope,linkToCandidateCards=false}:{report:MarketingReport;productContextInScope?:OwnProductContext;linkToCandidateCards?:boolean}) {
  const [selected,setSelected]=useState('own'),[status,setStatus]=useState(''),[fallback,setFallback]=useState('');const id=useId();
  const [industry,setIndustry]=useState<PositionCategory|undefined>();
  const model=buildCompetitorPositioning(report,industry);if(!model)return null;
  const {analysis,rows,groups,own,known}=model,research=analysis.research;
  const product=research?.productContext;
  const sameProductContext=!!product&&!!productContextInScope&&productSnapshotKey(product)===productSnapshotKey(productContextInScope);
  const productEvidence=product&&(sameProductContext
    ? <p className="report-related-link"><ReportJumpLink id="report-scope-product-originals">후보 선정에 사용한 자사 상품 원문 보기</ReportJumpLink></p>
    : <ProductCollection context={product} defaultOpen={false}/>);
  const active=rows.find(r=>r.id===selected)||own,actions=positioningActions(own);
  const choose=(value:string)=>{setSelected(value);setStatus('');setFallback('');};
  async function copy(){const text=positioningBrief(report,own)+'\n\n'+actions.map(a=>guideInstruction(buildSiteGuide(report,{title:a.title,evidence:a.evidence,proposal:a.template}))).join('\n\n');try{await navigator.clipboard.writeText(text);setStatus('자사 개선 작업을 복사했습니다.');setFallback('');}catch{setStatus('아래 내용을 직접 복사하세요.');setFallback(text);}}
  if(!analysis.competitors.length)return <section className="report-card competitor-landscape" aria-label="검색 메시지 포지셔닝"><p className="report-eyebrow">COMPETITOR RELEVANCE</p><h3>경쟁사 선정을 보류했습니다</h3><p className="report-note">{research?.selectionMessage||'대상 상품·서비스와 관련성을 확인한 비교 후보가 없습니다. 관련 없는 업체로 비교표를 채우지 않았습니다.'}</p>{productEvidence}{research?.attemptedKeywords.some(q=>q!==analysis.searchKeyword)&&<p className="report-note">후보 검색에 사용한 질의: {research.attemptedKeywords.join(' → ')}</p>}{analysis.searchKeyword&&<p>검토한 검색어: <strong>{analysis.searchKeyword}</strong></p>}{(analysis.filtering?.policyVersion??0)<3&&<p className="report-note">이전 선정 기준의 보고서입니다. 채용·기업정보 등 명확히 관련 없는 페이지를 제외했습니다. 최신 상품·서비스 관련성 검증을 적용하려면 URL을 재진단해 주세요.</p>}{!!analysis.filtering?.excluded.length&&<details className="position-method"><summary className="report-caption-fold"><span>제외한 페이지와 이유</span><ReadingToggle variant="report"/></summary><ul>{analysis.filtering.excluded.map((c,i)=><li key={`${c.domain}-${i}`}><strong>{c.domain}</strong> · {c.reason}</li>)}</ul></details>}<p className="report-note">추가 수집 기록과 확인한 원문을 먼저 검토하세요. 접근 가능한 상품·서비스 상세 URL로도 재진단할 수 있습니다.</p></section>;
  return <section className="report-card competitor-landscape" aria-label="검색 메시지 포지셔닝">
    <div className="report-card-heading"><p className="report-eyebrow">SEARCH CONTEXT → MESSAGE → ACTION</p><h3>같은 검색어에서, 고객에게 무엇을 설명하고 있나요?</h3><p className="report-note">검색에서 발견한 후보와 자사의 설명을 비교해 다음 수정 작업을 정합니다.</p></div>
    {analysis.ourSite?.scope&&<p className="report-note">비교 기준: <strong>{competitionScopeLabel(analysis.ourSite.scope)}</strong></p>}
    <div className="position-query"><div><span>{research?.productContext?.sources.length?'확인한 상품군의 비교 키워드':'이번 비교의 대표 키워드'}</span><strong>{analysis.searchKeyword||'미저장'}</strong></div><span className="position-tag" aria-label={`외부 후보 ${analysis.competitors.length}곳 중 제목과 설명을 모두 확인해 비교 가능한 곳 ${known.length}곳`}>원문 비교 가능 {known.length}/{analysis.competitors.length}곳</span></div>

    {productEvidence}
    <CompactText className="position-lead" text={COMPETITOR_API_NOTE} summary="네이버 웹문서 API의 비교 후보입니다. 실제 검색 순위·직접 경쟁 여부는 별도 확인하세요."/>
    {(analysis.filtering?.policyVersion??0)<3&&<p className="report-note">이전 선정 기준의 보고서입니다. 최신 상품·서비스 관련성 검증을 적용하려면 재진단해 주세요.</p>}
    <ReadingDisclosure title="검색 결과에서 비교 후보를 고른 과정" className="report-position-selection"><ol className="position-selection-flow" aria-label="경쟁사 선정 과정">
      <li><span>01 · 키워드 선정</span><strong>페이지의 주제</strong><p>주력 상품·서비스 표현에서 선택</p></li>
      <li><span>02 · 검색 응답</span><strong>{research?`${research.returnedCount}건`:analysis.filtering?`${analysis.filtering.reviewedCount}건`:'기록 미저장'}</strong><p>네이버 웹문서 API 응답</p></li>
      <li><span>03 · 관련성 검증</span><strong>{analysis.filtering?`${analysis.filtering.excluded.length}건 제외`:'상세 기록 미저장'}</strong><p>업무·분야·지역과 원문 일치 확인</p></li>
      <li><span>04 · 비교 후보</span><strong>{analysis.competitors.length}개</strong><p>원문으로 좌표 계산 가능 {known.length}개</p></li>
    </ol><div className="report-position-method">
      <p>{research?.keywordReason||'이전 보고서에는 키워드 선정 근거와 검색 시각이 저장되지 않았습니다. 현재 저장된 키워드와 후보만 비교하며, 새 기준의 선정 기록은 재진단 시 추가됩니다.'}</p><p>{COMPETITOR_KEYWORD_NOTE}</p>
      {research&&<><p>검색 시각: {new Date(research.capturedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} (한국시간) · 요청 {research.requestedCount}건 · 시작 위치 {research.apiStart}</p><dl className="report-purpose-overview">
        <div><dt>1차 검토 통과</dt><dd>{research.eligibleCount}개 후보</dd></div>
        <div><dt>페이지 수집</dt><dd>{analysis.filtering?`시도 ${analysis.filtering.metadataCheckedCount}개 · `:''}응답 성공 {research.successfulPages}개</dd></div>
        <div><dt>수집 한도로 보류</dt><dd>{research.budgetDeferredCount}개</dd></div>
      </dl><p>응답 성공은 페이지 서버가 응답한 수입니다. 제목과 설명을 모두 확보했는지는 비교 가능 수에서 확인하세요. 관련 표현과 검색 응답 순서에 따라 최대 5개 후보를 표시합니다.</p>
        {(research.attemptedKeywords.length>1||research.attemptedKeywords.some(q=>q!==analysis.searchKeyword))&&<p>시도한 검색어는 {research.attemptedKeywords.join(' → ')}입니다. 도표에는 마지막 검색어의 결과를 사용했습니다.{(product?.commerce||product?.discovery==='public_catalog')?' 판매처를 찾으려고 구매 의도가 담긴 검색어를 포함했습니다.':''}</p>}
        <h4>자사 원문에서 확인한 키워드 근거</h4>{research.keywordEvidence.map((e,i)=><blockquote key={i}><strong>{e.field} · {e.matched.join(' · ')}</strong><p>{e.text}</p></blockquote>)}
        {!!research.alternatives.length&&<><h4>원문에 있는 다른 비교 키워드 후보</h4><ul>{research.alternatives.map(a=><li key={a.keyword}><strong>{a.keyword}</strong> · {a.fields.join(' / ')}</li>)}</ul><p>대체 후보는 아직 조회하지 않았으며 검색량·경쟁 적합성이 검증된 순위가 아닙니다.</p></>}
      </>}
      <p>후보 홈페이지의 제목·설명·H1·자사 본문을 확인하고, 제공 업무·판매 방식·분야·지역이 맞는 후보를 남깁니다. 원문 근거가 부족한 후보는 제외합니다.</p>
      {analysis.filtering?.excluded.length?<><h4>제외한 페이지와 이유</h4><ul>{analysis.filtering.excluded.map((c,i)=><li key={`${c.domain}-${i}`}><strong>{c.domain}</strong> · {c.reason}<p>{c.title}</p></li>)}</ul></>:null}
      <div className="position-sources">{COMPETITOR_SOURCES.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>)}</div>
    </div></ReadingDisclosure>

    <div className="position-map-heading"><p className="report-eyebrow">MESSAGE POSITIONING</p><h4>업종에 맞춰 비교하는 설명과 근거</h4><CompactText text={POSITION_NOTE} summary="제목·설명에 나타난 정보 단서의 비교입니다. 성과·가격·품질 점수가 아닙니다."/></div>
    <div className="position-industry"><label>이 도표에 적용할 업종 기준<select value={model.profile.id} onChange={e=>{setIndustry(e.target.value as PositionCategory);choose('own');}}>{Object.entries(POSITION_INDUSTRIES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><p>{model.industryBasis}. 모든 업체에 같은 업종 기준을 적용합니다. 업종 선택은 이 화면에만 반영되며 PDF·공유에는 기본 업종을 사용합니다.</p></div>
    <div className="position-axis-cards"><article><span>가로축 · 어떤 상품·서비스인가요?</span><h5>{model.profile.criteria.slice(0,2).map(c=>c.label).join(' · ')}</h5><p>오른쪽일수록 제공 내용과 조건을 설명하는 단서가 많습니다.</p></article><article><span>세로축 · 무엇을 확인하고 이용하나요?</span><h5>{model.profile.criteria.slice(2).map(c=>c.label).join(' · ')}</h5><p>위쪽일수록 선택 근거와 이용 방법을 설명하는 단서가 많습니다.</p></article></div>
    <div className="position-size-guide"><div><span className="report-eyebrow">BUBBLE SIZE</span><h5>클수록 선택 정보 단서가 풍부합니다</h5><CompactText text={POSITION_SIZE_NOTE}/></div><div className="position-size-samples" aria-label="버블 크기 예시">{[0,4,8].map(n=><div key={n}><i aria-hidden="true" style={{'--bubble-size':`${positionDiameter(n)}px`,'--bubble-mobile-size':`${positionDiameter(n,true)}px`} as CSSProperties}/><span>{n}개{n===8?' 이상':''}</span></div>)}</div></div>
    <figure className="position-figure"><div className="position-y-caption"><strong>Y · {POSITION_AXES.y}</strong><span>상단: 근거·이용 단서가 더 많음</span></div>
      <div className="position-chart-grid">
      <div className="position-y-scale" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
      <div className="position-plot" aria-label="검색 메시지 비교 도표">
        <div className="position-quadrants" aria-hidden="true"><div/><div/><div/><div/></div>
        <div className="position-grid-lines" aria-hidden="true"/>
        {groups.map(g=>{const point=positionCoordinates(g.x,g.y);return <button type="button" key={`${g.x}:${g.y}`} className={`position-dot ${g.rows.some(r=>r.own)?'is-own':''} ${g.rows.some(r=>r.id===active.id)?'is-active':''}`} style={{left:`${point.left}%`,top:`${point.top}%`,'--bubble-size':`${positionDiameter(g.signalCount)}px`,'--bubble-mobile-size':`${positionDiameter(g.signalCount,true)}px`} as CSSProperties} aria-pressed={g.rows.some(r=>r.id===active.id)} aria-controls={`${id}-evidence`} aria-label={`${g.rows.map(r=>r.own?'자사':r.name).join(', ')} · X ${g.x} · Y ${g.y} · 선택 정보 단서 ${g.signalCount.toFixed(1)}개${g.rows.length>1?' · 같은 위치, 아래 목록에서 개별 선택':''}`} onClick={()=>choose(g.rows[0].id)}>{g.rows.length>1?`${g.rows.length}곳`:g.rows[0].own?'자사':g.rows[0].id.split('-')[1]}</button>;})}
        {!groups.length&&<p className="position-empty">같은 기준으로 비교할 원문이 없어<br/>좌표를 표시하지 않습니다.</p>}
      </div>
      <div className="position-x-scale" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>
      </div><div className="position-x-caption"><strong>X · {POSITION_AXES.x}</strong><span>오른쪽: 제공 정보·조건 단서가 더 많음</span></div>
      <div className="position-quadrant-key" aria-label="도표의 영역 안내"><span>왼쪽 위 · 제공 내용 보완</span><span>오른쪽 위 · 설명·근거 함께 확인</span><span>왼쪽 아래 · 설명·근거 함께 보완</span><span>오른쪽 아래 · 선택·이용 근거 보완</span></div>
      <figcaption>버블 또는 업체를 선택하면 위치와 크기의 근거를 볼 수 있습니다.</figcaption>
    </figure>
    <div className="position-site-list" role="group" aria-label="포지셔닝 근거를 볼 사이트 선택">{rows.map((r,i)=><button type="button" key={r.id} aria-pressed={active.id===r.id} aria-controls={`${id}-evidence`} onClick={()=>choose(r.id)}><span className={r.own?'is-own':''}>{r.own?'자사':i}</span><strong>{r.name}</strong><small>{r.x===null?'판정 보류':`X ${r.x} · Y ${r.y} · 단서 ${r.signalCount}`}</small></button>)}</div>
    <article id={`${id}-evidence`} className="position-evidence"><div className="position-evidence-heading"><div><span>{active.own?'자사 원문 확인':'비교 후보 원문 확인'}</span><h4 aria-live="polite">{active.name}</h4></div><strong>{active.x===null?'판정 보류':`X ${active.x} / Y ${active.y}`}</strong></div>
      {active.x===null?<p>{active.reason}</p>:<dl className="report-purpose-overview">
        <div><dt>검색어 구성 단어 확인</dt><dd>제목 {active.termFields[0].matched.length}/{active.terms.length}개 · 설명 {active.termFields[1].matched.length}/{active.terms.length}개</dd></div>
        <div><dt>확인한 정보 단서</dt><dd>정보 유형 {active.checks.filter(c=>c.found).length}/4개 · 표현 {active.signalCount}/8개</dd></div>
      </dl>}
      {active.searchRank&&<p>네이버 웹문서 API 응답의 {active.searchRank}번째 항목 · 비교 번호와 별개</p>}
      <div className="position-terms"><strong>비교 검색어 포함 여부 · 좌표와 별도 확인</strong>{active.terms.map(t=><span key={t} data-found={active.matched.includes(t)}>{active.x===null?'—':active.matched.includes(t)?'확인':'미탐지'} · {t}</span>)}</div>
      <PositionEvidenceReview row={active}/>
      {linkToCandidateCards&&!active.own&&<p className="report-related-link"><ReportJumpLink id={`report-competitor-page-${active.id.split('-')[1]}`}>이 후보의 대표 제목·버튼과 저장된 해석 보기</ReportJumpLink></p>}
    </article>
    <details className="position-method"><summary className="report-caption-fold"><span>좌표 계산 기준</span><ReadingToggle variant="report"/></summary><div><p>선택한 업종의 네 가지 정보 기준으로 계산합니다. 가로축은 앞의 두 기준, 세로축은 뒤의 두 기준에서 찾은 표현 수를 각각 0~100으로 환산합니다. 각 기준은 다른 표현을 최대 2개까지 반영합니다. 분석용 비교 규칙이며 업종 평균이나 성과 지표가 아닙니다.</p><ul>{model.profile.criteria.map(c=><li key={c.id}><strong>{c.label}</strong> · {c.action}</li>)}</ul><p>{POSITION_SIZE_NOTE} 서로 다른 숫자·표현도 같은 종류에서는 최대 2개까지만 반영합니다. 도형의 최소 크기는 선택 편의를 위한 것이며 단서 0개도 작은 버블로 표시합니다.</p><p>제목과 설명 두 필드가 모두 있어야 표시합니다. 수집 실패·정보 부족을 0점이나 중앙값으로 대체하지 않습니다. 본문·이미지·실제 가격·품질은 이 좌표의 평가 범위가 아닙니다.</p></div></details>
    <div className="position-actions"><p className="report-eyebrow">NEXT EDIT FOR YOUR PAGE</p><h4>자사에서 바로 검토할 작업</h4><p>점수를 올리기 위해 표현을 채우기보다, 고객이 선택하는 데 필요한 실제 정보를 보완하세요.</p>{actions.map((a,i)=><article key={a.title}><span className="position-step">{String(i+1).padStart(2,'0')}</span><div><h5>{a.title}</h5><EvidenceFlow label={`${a.title} 근거와 실행`} items={[{label:'확인한 근거',role:'current',kicker:'AS-IS',content:a.evidence},{label:'실행 방향',role:'proposal',content:a.action},{label:'확인할 지표',role:'verify',content:a.metric}]}/><div className="position-template"><strong>TO-BE 작성 틀 · 사실 확인 후 사용</strong><p><DraftText text={a.template}/></p></div><Guidebook compact title={a.title} evidence={a.evidence} proposal={a.template}/></div></article>)}<button type="button" className="report-secondary-button" onClick={copy}>자사 개선 작업 복사</button><span role="status">{status}</span>{fallback&&<label className="growth-copy-fallback">직접 복사할 작업 지시서<textarea readOnly value={fallback} rows={10}/></label>}</div>
  </section>;
}
