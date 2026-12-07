'use client';
import EvidenceSource from './EvidenceSource';
import {repairAreaLabel} from '@/lib/homeRepair';
import React,{useState} from 'react';
import {LOCAL_PLACE_TITLE,LOOKUP_LABELS,PLACE_SCOPE,type LocalPlaceReview} from '@/lib/localPlaceReview';
import SeasonalPlacePanel from './SeasonalPlacePanel';
import {areaLabel,areaRelation,observedArea} from '@/lib/localArea';
import {policyPhase} from '@/lib/localPlaceCatalog';
const groups=['상품·서비스','방문·이용 조건','고객·목적','지역·지점'] as const;
const norm=(v:string)=>v.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();

export default function LocalPlacePanel({review}:{review:LocalPlaceReview}){
  const [registered,setRegistered]=useState('');
  const entries=registered.split(/[,，、;；\n]+/u).map(s=>s.trim()).filter(Boolean);
  const unique=new Set(entries.map(norm)),duplicates=entries.length-unique.size;
  const matched=review.terms.filter(t=>unique.has(norm(t.term)));
  const {evidence,lookup,sector}=review;
  return <section className="local-place" aria-label={LOCAL_PLACE_TITLE}>
    <header className="lp-heading">
      <div className="lp-api-heading">
        <span className="lp-api-mark" aria-hidden="true">N</span>
        <div><h3>네이버 플레이스</h3><span>네이버 지역 검색 <b>OPEN API</b></span></div>
      </div>
      <p>홈페이지에서 확인한 업체 정보와 업종별 운영 제안</p>
    </header>
    <div className="lp-identity"><div><small>{review.location?(evidence.repair?'사업장 주소 지역 · ':'기준 지역 · ')+areaLabel(review.location):'홈페이지에서 식별한 업체'}</small><h4>{evidence.name}</h4><p>{evidence.repair?.services.join(' · ')||sector.label}{!evidence.branch&&evidence.franchise?' · 본사·가맹점 구분':''}</p>{evidence.address&&<p>{evidence.address}</p>}
      <div className="lp-links"><a href={review.page.url} target="_blank" rel="noopener noreferrer">업체 홈페이지 ↗</a>
        {!evidence.repair&&review.mapQuery&&<a href={'https://map.naver.com/p/search/'+encodeURIComponent(review.mapQuery)} target="_blank" rel="noopener noreferrer">{review.mapQuery} 지도 검색 ↗</a>}</div>
    </div></div>
    {evidence.repair&&<div className="lp-repair">
      <h4>지역별 추천 검색어</h4>
      <p>{evidence.repair.areas.map(a=>repairAreaLabel(a)+' ('+a.source+')').join(' · ')||'지역 근거 미확인 · 홈페이지에 출장 가능한 시·군·구를 안내해 주세요.'}</p>
      <div className="lp-links">{review.localQueries.map(query=><a key={query} aria-label={query+' 네이버 지도 검색'} href={'https://map.naver.com/p/search/'+encodeURIComponent(query)} target="_blank" rel="noopener noreferrer">{query} ↗</a>)}</div>
    </div>}
    <div className="lp-stats"><div><span>업체 조회</span><strong>{LOOKUP_LABELS[lookup.status]}</strong></div><div><span>조회 결과 표본</span><strong>{lookup.status==='observed'||lookup.status==='empty'?lookup.items.length+'개':'미조회'}</strong></div><div><span>적용 조건 검토 공지</span><strong>{review.policies.length}개</strong></div></div>
    <p className="lp-note">{lookup.note}</p>
    {!!lookup.items.length&&<div className="lp-candidates">{lookup.items.map((item,i)=><details className="lp-fold" key={item.name+item.roadAddress+item.address} open={i===0?true:undefined}>
      <summary><span>{item.name}</span><small>{item.match==='consistent'?'동일 업체 근거 일치':'업체·지점 확인 필요'}{review.location&&' · '+areaRelation(review.location,observedArea(item.roadAddress||item.address))}</small></summary>
      <div className="lp-fold-body"><p className="lp-source">네이버 지역 검색 API 조회값</p><dl className="lp-facts"><div><dt>업종</dt><dd>{item.category||'응답에 없음'}</dd></div><div><dt>도로명 주소</dt><dd>{item.roadAddress||'응답에 없음'}</dd></div><div><dt>지번 주소</dt><dd>{item.address||'응답에 없음'}</dd></div><div><dt>소개</dt><dd>{item.description||'API 응답에 없음'}</dd></div></dl><p>{item.reasons.join(' · ')}</p><div className="lp-links"><a href={item.mapUrl} target="_blank" rel="noopener noreferrer">지도에서 상호·주소 검색 ↗</a>{item.link&&<a href={item.link} target="_blank" rel="noopener noreferrer">API가 반환한 업체 링크 ↗</a>}</div></div>
    </details>)}</div>}
    {!!evidence.links.length&&<div className="lp-links">{evidence.links.map((link,i)=><a href={link.url} key={link.url} target="_blank" rel="noopener noreferrer">홈페이지 연결 {link.kind==='place'?'플레이스':'네이버 단축 링크 · 목적지 확인'}{evidence.links.length>1?' '+(i+1):''} ↗</a>)}</div>}
    {review.seasonal&&<SeasonalPlacePanel review={review.seasonal}/>}
    <div className="report-pair-grid lp-guide-pairs">
      <details className="lp-fold"><summary><span>우리 업종에서 먼저 채울 정보</span><small>{sector.label}</small></summary><div className="lp-fold-body"><div className="lp-field-grid">{sector.fields.map((field,i)=><article key={field}><b>{String(i+1).padStart(2,'0')}</b><h4>{field}</h4></article>)}</div><p className="lp-note">업종 분류는 수집한 홈페이지에 근거한 후보입니다. 실제 업종은 스마트플레이스 관리 화면에서 확인하세요.</p></div></details>
      <details className="lp-fold"><summary><span>홈페이지와 플레이스 대조할 내용</span><small>6개 점검</small></summary><div className="lp-fold-body lp-checks">{review.checks.map(check=><article key={check.key}><header><h4>{check.label}</h4><span>{check.status}</span></header><p className="lp-evidence">{check.excerpt}</p><p><b>실행</b> {check.action}</p>{check.status==='홈페이지 확인'?<EvidenceSource shown visible partial anchor={check.anchor} mobileAnchor={check.mobileAnchor} anchorScope={check.anchorScope} url={check.url} text={check.excerpt} locator={check.label}/>:check.status==='네이버 API 확인'&&<a href={check.url} target="_blank" rel="noopener noreferrer">네이버 지도에서 확인 ↗</a>}</article>)}</div></details>
      {sector.id!=='medical'&&<details className="lp-fold"><summary><span>홈페이지 표현·등록 키워드 대조</span><small>관측 표현 {review.terms.length}개</small></summary><div className="lp-fold-body"><p>아래는 홈페이지에 있는 표현입니다. 제공 서비스·대표키워드의 등록 후보로 적합한지 실제 운영 범위를 확인하세요.</p><div className="lp-term-grid">{groups.map(group=><article key={group}><h4>{group}</h4><div className="lp-chips">{review.terms.filter(t=>t.group===group).length?review.terms.filter(t=>t.group===group).map(t=><EvidenceSource key={t.term} term={t.term} url={t.url} text={t.term} locator={t.group}/>):<span>표본에서 미확인</span>}</div></article>)}</div><label className="lp-input"><span>관리 화면에서 직접 확인한 등록 키워드</span><textarea value={registered} maxLength={1800} rows={3} placeholder="쉼표 또는 줄바꿈으로 구분" onChange={e=>setRegistered(e.target.value)}/></label><p role="status">{entries.length?'입력 '+entries.length+'개 · 중복 '+duplicates+'개 · 홈페이지 표현과 일치 '+matched.length+'개':'입력 전 · 등록 상태는 자동 조회되지 않습니다.'}</p><p className="lp-note">적합성·등록 가능 개수는 해당 업종 관리 화면 기준입니다. 입력 내용은 이 화면에서만 대조하며 저장·PDF에 포함되지 않습니다.</p></div></details>}
      <details className="lp-fold"><summary><span>사진·설명·고객 질문 준비</span><small>방문 전 정보</small></summary><div className="lp-fold-body"><p><b>홈페이지 관측</b> 이미지 {evidence.media.images}개 · 설명 있는 이미지 {evidence.media.described}개 · 영상 요소 {evidence.media.videos}개</p><p>플레이스에 등록된 사진·영상 개수는 미조회입니다. 실제 입구와 시설, 대표 상품·서비스가 구분되는 자체 이미지를 준비하고 해당 지점의 설명과 연결하세요.</p><h4>홈페이지 메타 설명</h4><p className="lp-evidence">{review.page.description||'수집 표본에서 미확인'}</p><h4>답변을 준비할 고객 질문</h4>{sector.questions.map(q=><p key={q}>{q}</p>)}<p>실제 서비스 범위 → 가격·조건 → 방문·예약 순서로 답변하고, 홈페이지와 플레이스의 정보를 일치시키세요. 실제 AI 답변이나 노출을 확인한 결과는 아닙니다.</p></div></details>
      <details className="lp-fold"><summary><span>네이버 공식 공지 → 우리 업체 실행</span><small>{review.reviewedOn} 검토</small></summary><div className="lp-fold-body lp-policies">{review.policies.map(policy=><article key={policy.id}><header><h4>{policy.title}</h4><span>{policyPhase(policy,lookup.observedAt)}</span></header><p className="lp-source">공지 {policy.published}{policy.effective?' · 시행 '+policy.effective:''}</p><p><b>적용 조건</b> {policy.scope}</p><p><b>실행</b> {policy.action}</p><a href={policy.url} target="_blank" rel="noopener noreferrer">네이버 공식 원문 ↗</a></article>)}</div></details>
      <details className="lp-fold"><summary><span>실행 순서</span><small>식별 → 정보 → 사진 → 전환</small></summary><ol className="lp-steps lp-fold-body">{review.steps.map((step,i)=><li key={step.title}><span>{i+1}</span><div><h4>{step.title}</h4><p>{step.text}</p></div></li>)}</ol></details>
      <details className="lp-fold lp-scope"><summary><span>조회 기준·확인 범위</span></summary><div className="lp-fold-body"><p>{PLACE_SCOPE}</p><p>최대 2개 검색어, 검색어당 최대 5개를 조회해 중복을 제거한 5개 표본을 표시합니다. API 응답 순서를 일반검색 순위나 전체 지점 목록으로 해석하지 않습니다.</p>{lookup.queries.length>0&&<p>검색어: {lookup.queries.join(' / ')}</p>}<p>조회 시각: {lookup.observedAt} · 공식 공지 검토: {review.reviewedOn}</p><div className="lp-links"><a href={review.apiDoc} target="_blank" rel="noopener noreferrer">지역 검색 API 제공 범위 ↗</a><a href="https://new.smartplace.naver.com/" target="_blank" rel="noopener noreferrer">스마트플레이스 관리 ↗</a></div></div></details>
    </div>
  </section>;
}
