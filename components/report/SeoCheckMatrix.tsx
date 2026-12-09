import React from 'react';
import type {OfficialSeoCheck,OfficialSeoEngine} from '@/lib/officialSeoSchema';
import {OFFICIAL_SEO_STATUS} from '@/lib/officialSeoKnowledge';

const statuses=['action','observed','manual','not_applicable'] as const;
const scopes=[['all','전체'],['naver','네이버'],['google','Google']] as const;
type Scope='all'|OfficialSeoEngine;
type Status=OfficialSeoCheck['status'];

export default function SeoCheckMatrix({checks,engine,status,onSelect}:{checks:OfficialSeoCheck[];engine:Scope;status:string;onSelect:(engine:Scope,status:Status)=>void}){
  if(!checks.length)return null;
  return <figure className="seo-check-matrix" id="seo-engine-status-matrix" data-reading-topic="검색엔진별 점검 결과" data-reading-terms="네이버 구글 Google 공식 검색 기준" data-reading-graphic="engine-status-matrix">
    <figcaption><strong>검색엔진별 점검 결과</strong><span>숫자를 선택하면 해당 상태의 점검 목록이 열립니다.</span></figcaption>
    <table role="table"><caption className="sr-only">전체 고유 점검과 각 검색엔진에 적용된 점검 항목 수</caption>
      <thead role="rowgroup"><tr role="row"><th scope="col">엔진</th>{statuses.map(key=><th key={key} scope="col">{OFFICIAL_SEO_STATUS[key]}</th>)}</tr></thead>
      <tbody role="rowgroup">{scopes.map(([key,name])=>{
        const eligible=key==='all'?checks:checks.filter(c=>c.engines.includes(key));
        return <tr key={key} role="row"><th role="rowheader" scope="row">{name}<small className="matrix-row-total">점검 {eligible.length}개</small></th>{statuses.map(state=>{
          const count=eligible.filter(c=>c.status===state).length;
          return <td key={state} role="cell" data-status-label={OFFICIAL_SEO_STATUS[state]}>{count>0?<button type="button" data-state={state} aria-controls="official-seo-results"
            aria-pressed={engine===key&&status===state} aria-label={`${count}개 · ${name} ${OFFICIAL_SEO_STATUS[state]} 항목 보기`}
            onClick={()=>onSelect(key,state)}>{count}개</button>:<span className="seo-zero" aria-label="해당 항목 0개">0</span>}</td>;
        })}</tr>;
      })}</tbody>
    </table>
    <p>두 엔진에 적용되는 항목은 각 엔진 행에 표시하고, 전체에서는 한 번만 셉니다.</p>
  </figure>;
}
