import ReadingText from './ReadingText';
import React from 'react';
import {LOCAL_PLACE_TITLE,type LocalPlaceReview} from '@/lib/localPlaceReview';
import {HIRA_LICENSE,type SourceRow} from '@/lib/localSourceRows';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {websiteDisplay} from '@/lib/websiteDisplay';

function SourceRows({rows}:{rows:(SourceRow&{status?:string})[]}){
  return <dl className="lp-facts">{rows.map(row=>{
    const unconfirmed=row.status==='수집된 근거 없음';
    let source=row.source;
    if(unconfirmed)source='직접 확인 · '+row.source;
    else if(source.startsWith('저작자 · 건강보험심사평가원'))source='건강보험심사평가원';
    else if(source.startsWith('소상공인시장진흥공단 ·'))source='소상공인시장진흥공단';
    const valueClass=row.label==='대표전화'?'lp-phone':row.label==='등록 홈페이지'?'lp-address-url':undefined;
    return <div key={row.label} data-unconfirmed={unconfirmed||undefined}><dt>{row.label}</dt>
      <dd><strong className={valueClass}>{row.label==='대표전화'&&/^[0-9()+ -]{7,22}$/.test(row.value)&&/\d{3}/.test(row.value)?<a href={'tel:'+row.value.replace(/[^+0-9]/g,'')}>{row.value}</a>:row.value}</strong><small className="lp-source">{row.url?<a href={row.url} title={row.source} aria-label={row.label+' · '+(unconfirmed?source:row.source)} target="_blank" rel="noopener noreferrer">{source} ↗</a>:source}</small></dd></div>;
  })}</dl>;
}
export default function LocalPlacePanel({review:r}:{review:LocalPlaceReview}){
  const confirmed=r.checks.filter(c=>c.status==='홈페이지 확인').length;
  const source=r.medical?'병원 공식 홈페이지':'업체 홈페이지';
  const target=r.medical?safeHttpUrl(r.page.url):null;
  const address=target?new URL(target):null;
  const display=address&&websiteDisplay(address,r.evidence.name,r.page.title);
  return <section className="local-place" aria-label={LOCAL_PLACE_TITLE}>
    <header className="lp-heading"><h3>{r.medical?'병의원 기본정보와 진료·예약 동선':LOCAL_PLACE_TITLE}</h3><p>{[r.evidence.name,r.sector.label].filter(Boolean).join(' · ')}</p></header>
    <div className="lp-stats"><div><span>기관명·주소 출처</span><strong>{r.medical?(r.hospitalMatched?'심평원':'심평원 미확인'):r.storeCredit?'소상공인시장진흥공단':r.permitRecord?'행정안전부':'업체 홈페이지'}</strong></div>
      <div><span>홈페이지 안내 확인</span><strong>{r.checks.length?`${r.checks.length}개 중 ${confirmed}개`:'점검 항목 없음'}</strong></div>
      <div><span>플레이스 원문</span><strong>{r.place[0].value==='원문 열기'?'링크 확인':'링크 미확인'}</strong></div></div>
    {!r.medical&&r.storeStatus&&!r.storeCredit&&!r.permitRecord&&<p className="lp-directory-credit">{r.storeStatus==='unavailable'?'상가정보 조회 응답을 기다렸으나 확인하지 못함':'상가정보에서 같은 지점인지 확인하지 못함'} · 업체명과 주소는 아래 홈페이지 출처를 확인하세요.</p>}
    {r.storeCredit&&<p className="lp-directory-credit"><a href={r.storeCredit.url} target="_blank" rel="noopener noreferrer">{r.storeCredit.source} ↗</a></p>}
    {r.medical&&<aside className="lp-identity lp-credit" aria-label="공공데이터 저작자 표시"><div><small>{r.hospitalMatched?'공공데이터 저작자 표시':'조회 대상 자료 · 저작자 표시'}</small><h4>건강보험심사평가원</h4>
      <p className="lp-dataset"><span>{r.credit.title}</span> <span>{r.credit.date}</span></p>{r.credit.note&&<p className="lp-credit-note">{r.credit.note}</p>}<div className="lp-links"><a href={r.credit.url} target="_blank" rel="noopener noreferrer">심평원 공공데이터 원문 ↗</a><a href={HIRA_LICENSE} target="_blank" rel="noopener noreferrer">공공누리 제1유형 · 출처표시 ↗</a></div></div></aside>}
    <div className="report-pair-grid lp-guide-pairs">
      <article className="lp-fold lp-fold-body"><h4>{r.medical?'병의원 기본정보':'업체 기본정보'}</h4><SourceRows rows={r.basic}/>
        {target&&display&&<a className="lp-target" href={target} title={target} target="_blank" rel="noopener noreferrer">
          <span>진단한 홈페이지</span>
          <bdi>{display.host}{display.suffix}</bdi>
          <span aria-hidden="true">↗</span>
        </a>}
        {r.permitRows.length>0&&<><h5 className="lp-permit-heading">일반음식점 인허가 기록</h5><SourceRows rows={r.permitRows}/><p className="lp-source">영업 상태는 인허가 대장 기준입니다. 오늘 방문할 수 있는 시간은 업체 안내에서 확인하세요.</p></>}
        {r.permitNote&&<p className="lp-source">{r.permitNote} <a href={r.permitCredit.url} target="_blank" rel="noopener noreferrer">일반음식점 인허가 자료 열기 ↗</a></p>}
      </article>
      <article className="lp-fold lp-fold-body"><h4>{r.medical?'진료·예약 동선':'방문·예약 동선'}</h4><SourceRows rows={r.checks}/></article>
      <article className="lp-fold lp-fold-body"><h4>네이버 플레이스 원문</h4><SourceRows rows={r.place}/></article>
      <article className="lp-fold lp-fold-body"><h4>{confirmed===r.checks.length&&confirmed>0?'홈페이지에 계속 안내할 내용':'홈페이지에서 보완할 안내'}</h4>
        <p className="lp-source">마케팅스캐너 자체 진단 · {source} 기준</p>
        <ol>{(confirmed===r.checks.length?r.checks:r.checks.filter(c=>c.status!=='홈페이지 확인')).slice(0,3).map(c=><li key={c.key}><ReadingText mode="step">{c.action}</ReadingText></li>)}</ol>
        {!!r.regional.length&&<p>출장 지역별 페이지 주제 · {r.regional.join(' · ')}</p>}
        {r.seasonal&&<p>시즌 방문 안내 · {r.seasonal.profiles.map(p=>p.label).join(' · ')}</p>}
      </article>
    </div>
  </section>;
}
