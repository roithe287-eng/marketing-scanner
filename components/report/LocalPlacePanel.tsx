import React from 'react';
import {LOCAL_PLACE_TITLE,type LocalPlaceReview} from '@/lib/localPlaceReview';
import {HIRA_LICENSE,type SourceRow} from '@/lib/localSourceRows';

function SourceRows({rows}:{rows:SourceRow[]}){
  return <dl className="lp-facts">{rows.map(row=><div key={row.label}><dt>{row.label}</dt>
    <dd><strong>{row.value}</strong><small className="lp-source">{row.url?<a href={row.url} target="_blank" rel="noopener noreferrer">{row.source} ↗</a>:row.source}</small></dd></div>)}</dl>;
}

export default function LocalPlacePanel({review:r}:{review:LocalPlaceReview}){
  const confirmed=r.checks.filter(c=>c.status==='홈페이지 확인').length;
  const source=r.medical?'병원 공식 홈페이지':'업체 홈페이지';
  return <section className="local-place" aria-label={LOCAL_PLACE_TITLE}>
    <header className="lp-heading"><h3>{r.medical?'병의원 기본정보와 진료·예약 동선':LOCAL_PLACE_TITLE}</h3><p>{r.evidence.name} · {r.sector.label}</p></header>
    <div className="lp-stats"><div><span>기본정보 출처</span><strong>{r.medical?'심평원':r.storeCredit?'소상공인시장진흥공단':'업체 홈페이지'}</strong></div>
      <div><span>홈페이지 안내 확인</span><strong>{confirmed} / {r.checks.length}</strong></div>
      <div><span>플레이스 원문</span><strong>{r.place[0].value==='원문 열기'?'링크 확인':'미확인'}</strong></div></div>
    {!r.medical&&r.storeStatus&&!r.storeCredit&&<p className="lp-directory-credit">{r.storeStatus==='unavailable'?'상가 공공자료 조회 지연':'상가 공공자료에서 같은 지점 확인 보류'} · 아래 기본정보는 업체 홈페이지 기준입니다.</p>}
    {r.storeCredit&&<p className="lp-directory-credit"><a href={r.storeCredit.url} target="_blank" rel="noopener noreferrer">{r.storeCredit.source} ↗</a></p>}
    {r.medical&&<aside className="lp-identity lp-credit" aria-label="공공데이터 저작자 표시"><div><small>공공데이터 저작자 표시</small><h4>건강보험심사평가원</h4>
      <p>{r.credit.title} · {r.credit.date}</p>{r.credit.note&&<p>{r.credit.note}</p>}<div className="lp-links"><a href={r.credit.url} target="_blank" rel="noopener noreferrer">공공데이터 원문 ↗</a><a href={HIRA_LICENSE} target="_blank" rel="noopener noreferrer">공공누리 제1유형 · 출처표시 ↗</a></div></div></aside>}
    <div className="report-pair-grid lp-guide-pairs">
      <article className="lp-fold lp-fold-body"><h4>{r.medical?'병의원 기본정보':'업체 기본정보'}</h4><SourceRows rows={r.basic}/></article>
      <article className="lp-fold lp-fold-body"><h4>{r.medical?'진료·예약 동선':'방문·예약 동선'}</h4><SourceRows rows={r.checks}/></article>
      <article className="lp-fold lp-fold-body"><h4>네이버 플레이스 원문</h4><SourceRows rows={r.place}/></article>
      <article className="lp-fold lp-fold-body"><h4>홈페이지 보완 제안</h4>
        <p className="lp-source">마케팅스캐너 자체 진단 · {source} 기준</p>
        <ol>{(confirmed===r.checks.length?r.checks:r.checks.filter(c=>c.status!=='홈페이지 확인')).slice(0,3).map(c=><li key={c.key}>{c.action}</li>)}</ol>
        {!!r.regional.length&&<p>출장 지역별 페이지 주제 · {r.regional.join(' · ')}</p>}
        {r.seasonal&&<p>시즌 방문 안내 · {r.seasonal.profiles.map(p=>p.label).join(' · ')}</p>}
      </article>
    </div>
  </section>;
}
