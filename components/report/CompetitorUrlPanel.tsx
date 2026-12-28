import {recoverySummary} from '@/lib/competitorSchema';
import React from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {areaLabel,areaRelation} from '@/lib/localArea';
import {competitionScopeLabel} from '@/lib/competitionScope';
import {sharedCompetitorOffering} from '@/lib/competitorSelection';
import {competitorDisplay} from '@/lib/competitorDisplay';
import ReportJumpLink from './ReportJumpLink';

type Comparison=NonNullable<MarketingReport['competitorAnalysis']>;
export default function CompetitorUrlPanel({analysis:stored,linkToDetails=false}:{analysis:Comparison;linkToDetails?:boolean}){
  const analysis=competitorDisplay(stored);
  const research=analysis.research;
  const scope=analysis.ourSite?.scope;
  const official=research?.provider==='official_wig_stores';
  const confirmed=official||(analysis.filtering?.policyVersion||0)>=3;
  const candidates=analysis.competitors.flatMap(candidate=>{
    const url=safeHttpUrl(candidate.link);
    return url?[{...candidate,url}]:[];
  });
  const excluded=analysis.filtering?.excluded||[];
  const exclusions=new Map<string,typeof excluded>();
  for(const item of excluded){
    const group=exclusions.get(item.reason);
    if(group)group.push(item);else exclusions.set(item.reason,[item]);
  }
  const lookupIncomplete=research?.selectionStatus==='lookup_unavailable';
  const regional=scope?.area&&!scope.nationwide?scope:undefined;
  if(lookupIncomplete&&!excluded.length&&!regional&&!research?.recovery)return null;
  const basis=scope?competitionScopeLabel(scope):analysis.searchKeyword;
  const checked=analysis.filtering?.metadataCheckedCount;
  const steps=[
    {label:'비교 기준',value:basis||'저장 근거 확인'},
    {label:'원문 조회를 시도한 곳',value:typeof checked==='number'?`${checked}곳`:'시도 수 기록 없음'},
    {label:'비교 후보',value:lookupIncomplete||research?.selectionStatus==='insufficient_source'?'판정 보류':`${candidates.length}곳`},
  ];
  return <section className="report-card report-competitor-urls" data-page-model="competitor-urls" aria-label={official?'가발·헤어피스 경쟁사':'경쟁사 원문 URL'}>
    <header><h3>{!candidates.length?'경쟁사 후보 확인 결과':official?'같은 상품군을 판매하는 공식몰':confirmed?'원문으로 확인한 경쟁사':'저장된 경쟁사 후보'}</h3></header>
    {!!research?.officialSources?.length&&scope?.kind==='commerce'&&<p className="report-note">같은 품목을 판매하는 쇼핑몰의 상품 상세 주소도 확인했습니다.</p>}
    {!!research?.officialSources?.length&&scope?.kind!=='commerce'&&<p className="report-note">
      {research.webLookupFailed?'웹 검색 응답을 받지 못해 등록된 학원 공식 주소를 조회했습니다.':'웹 검색 결과와 등록된 학원 공식 주소를 함께 조회했습니다.'} 양쪽 원문에서 공통 과목과 수강 정보를 확인한 학원만 표시합니다.
    </p>}
    {regional&&<div className="competitor-local-area"><div><span>비교 기준 지역</span><strong>{areaLabel(regional)}</strong></div>
      <p>{regional.district?'같은 구·군의 업체부터 보여 줍니다. 후보의 지역 표시에서 같은 도시의 다른 구·군도 확인할 수 있습니다.':'같은 지역에서 해당 상품·서비스를 제공하는 업체를 비교합니다.'}</p></div>}
    <ol className="report-competitor-flow" aria-label="경쟁사 선정 과정">
      {steps.map(({label,value})=><li key={label}><span>{label}</span><strong>{value}</strong></li>)}
    </ol>
    {research?.recovery&&<p className="report-note"><strong>추가 탐색</strong> · {recoverySummary(research)}</p>}
    {candidates.length?<ul className={`report-competitor-url-grid${official?' wig-store-list':''}`}>
      {candidates.map((candidate,index)=>{
        const name=(official?candidate.title:candidate.metaTitle||candidate.h1||candidate.domain).trim()||candidate.domain;
        const common=candidate.matchedOffer?.length?candidate.matchedOffer:sharedCompetitorOffering(scope,candidate.scope);
        const terms=[...new Set(common.length?common:candidate.matchedTerms||[])];
        const source=candidate.sourceExcerpt||candidate.metaDescription;
        const url=new URL(candidate.url);
        // Keep the exact destination. Omit advertising parameters only in the readable caption.
        const visibleQuery=url.search.slice(1).split('&').filter(part=>part&&!/^(?:utm_[^=]*|fbclid|gclid|msclkid)=/i.test(part)).join('&');
        const path=(url.pathname==='/'?'':url.pathname)+(visibleQuery?'?'+visibleQuery:'')+url.hash;
        return <li key={candidate.url} className="report-competitor-url-card">
          {regional&&<span className="competitor-area-tag" data-near={!!regional.district&&regional.area===candidate.scope?.area&&regional.district===candidate.scope?.district}>{[areaLabel(candidate.scope),areaRelation(regional,candidate.scope)].filter(Boolean).join(' · ')}</span>}
          <h4><small>후보 {index+1} / {candidates.length}</small>{name}</h4>
          {terms.length>0?<div className="candidate-terms"><strong>{common.length?'공통 상품·서비스':'두 사이트에서 확인한 표현'}</strong><ul className="report-competitor-common" aria-label={common.length?'공통 상품·서비스':'두 사이트에서 확인한 표현'}>{terms.slice(0,4).map(term=><li key={term}>{term}</li>)}</ul>{terms.length>4&&<details><summary>표현 {terms.length-4}개 더 보기</summary><ul className="report-competitor-common">{terms.slice(4).map(term=><li key={term}>{term}</li>)}</ul></details>}</div>:null}
          <a className="report-competitor-original" href={candidate.url} title={candidate.url} target="_blank" rel="noopener noreferrer" aria-label={`${official?candidate.title:candidate.domain} ${official?'공식몰':'원문'} 열기`}>
            <span className="candidate-address"><b>{url.host}</b>{path&&<small>{path}</small>}</span> <span aria-hidden="true">↗</span>
          </a>
          {source&&source!==name&&!candidate.fetchError&&<details className="report-competitor-excerpt"><summary className="simple-report-summary"><span>원문에서 확인한 문구{source.length>240?' · 발췌':''}</span></summary><blockquote>{source.length>240?source.slice(0,240)+'…':source}</blockquote></details>}
          {linkToDetails&&<ReportJumpLink id={`report-competitor-page-${index+1}`} ariaLabel={`후보 ${index+1} 상세 보기 · ${candidate.domain}`}>후보 {index+1} 상세 보기</ReportJumpLink>}
        </li>;
      })}
    </ul>:!lookupIncomplete&&<p className="report-note">{research?.selectionMessage||'같은 상품·서비스를 확인한 URL이 없습니다.'}</p>}
    {!!excluded.length&&<details className="report-competitor-exclusions"><summary className="simple-report-summary"><span>제외한 URL과 이유 · {excluded.length}건</span></summary><ul>
      {Array.from(exclusions,([reason,items])=><li key={reason}><strong>{reason} · {items.length}건</strong><ul>{items.map((item,i)=><li key={item.link+i}>{item.link||item.domain}</li>)}</ul></li>)}
    </ul></details>}
  </section>;
}
