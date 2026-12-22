'use client';
import {useEffect,useRef,useState} from 'react';
import {DIRECTORY_REGIONS,SEMAS_API,SEMAS_FILE,type DirectoryEntry,type DirectoryResult} from '@/lib/localDirectoryFields';
import {websiteDisplay} from '@/lib/websiteDisplay';
import {safeHttpUrl} from '@/lib/citationMeasurement';

export default function LocalDirectory({selectWebsite,inline=false}:{selectWebsite:(url:string)=>void;inline?:boolean}){
  const [kind,setKind]=useState('store'),[region,setRegion]=useState(''),[query,setQuery]=useState('');
  const [result,setResult]=useState<DirectoryResult>(),[note,setNote]=useState(''),[loading,setLoading]=useState(false);
  const [detail,setDetail]=useState<(DirectoryEntry&{id:string;live:boolean;period:string})>();
  const [checking,setChecking]=useState('');
  const regionInput=useRef<HTMLSelectElement>(null),queryInput=useRef<HTMLInputElement>(null);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  function reset(){pending.current?.abort();setChecking('');setResult(undefined);setDetail(undefined);setNote('');setLoading(false);}
  async function search(){
    reset();
    if(!region){setNote('먼저 검색할 지역을 선택하세요.');regionInput.current?.focus();return;}
    if(query.trim().length<2){setNote('검색어를 두 글자 이상 입력하세요.');queryInput.current?.focus();return;}
    const controller=new AbortController();pending.current=controller;setLoading(true);
    try{
      const res=await fetch('/api/local-directory?'+new URLSearchParams({kind,region,q:query.trim()}),{signal:controller.signal,cache:'no-store'});
      const data=await res.json();if(controller.signal.aborted)return;
      if(!res.ok)throw Error(data.message||'조회하지 못했습니다.');
      setResult(data);
      if(kind==='restaurant'){
        setNote(data.more?'조회 범위가 넓습니다. 상호를 더 구체적으로 입력해 주세요.':data.rows.length?'':'이 지역과 상호로 확인된 일반음식점 인허가 기록이 없습니다.');return;
      }
      setNote(data.rows.length?data.more?'검색 범위가 넓어 12곳까지 표시합니다. 구·동이나 지점명을 함께 입력해 보세요.':'':'일치하는 등록 자료가 없습니다. 상호 일부나 도로명을 입력해 보세요.');
    }catch(err){if(!controller.signal.aborted)setNote(err instanceof Error?err.message:'잠시 후 다시 검색해 주세요.');}
    finally{if(!controller.signal.aborted)setLoading(false);}
  }
  async function latest(row:DirectoryEntry){
    if(!row.storeId||!row.district)return;
    pending.current?.abort();const controller=new AbortController();pending.current=controller;setChecking(row.storeId);setNote('');setDetail(undefined);
    try{
      const res=await fetch('/api/local-directory?'+new URLSearchParams({kind:'store',region,district:row.district,storeId:row.storeId}),{signal:controller.signal,cache:'no-store'});
      const data=await res.json();if(controller.signal.aborted)return;
      if(!res.ok)throw Error(data.message||'조회하지 못했습니다.');
      setDetail({...data,id:row.storeId});setNote('');
    }catch(err){if(!controller.signal.aborted)setNote(err instanceof Error?err.message:'조회하지 못했습니다.');}
    finally{if(!controller.signal.aborted)setChecking('');}
  }
  return <details className="scanner-advanced local-directory">
    <summary className="scanner-option-heading">
      <span>
        {inline && <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M17 8c0 5-7 10.5-7 10.5S3 13 3 8a7 7 0 1 1 14 0Z" />
          <circle cx="10" cy="8" r="2.5" />
        </svg>}
        지역 매장·병의원 찾기
      </span>
    </summary>
    <div className="ld-body"><div className="ld-filters">
      <label><span>업체 유형</span><select aria-label="찾을 업체 유형" value={kind} onChange={e=>{reset();setKind(e.target.value);}}><option value="store">매장·사업장</option><option value="hospital">병의원</option><option value="restaurant">일반음식점 인허가</option></select></label>
      <label><span>시·도</span><select ref={regionInput} aria-label="검색 지역" value={region} onChange={e=>{reset();setRegion(e.target.value);}}><option value="">지역 선택</option>{DIRECTORY_REGIONS.map(r=><option key={r}>{r}</option>)}</select></label>
      <label className="ld-query"><span>{kind==='restaurant'?'음식점 상호':'검색어'}</span><input ref={queryInput} enterKeyHint="search" aria-label="상호·업종·도로명 검색어" placeholder={kind==='restaurant'?'인허가 대장에 등록된 음식점 이름':'상호·진료과·업종·도로명'} maxLength={80} value={query} onChange={e=>{reset();setQuery(e.target.value);}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void search();}}}/></label>
      <button type="button" className="jm-button" onClick={search} disabled={loading}>{loading?'조회 중':'검색'}</button>
    </div>
    <p className="ld-note" role="status">{result?.rows.length?<><strong>{region} · {query.trim()}</strong> 검색 결과 {result.rows.length}곳 표시{note?' · ':''}</>:null}{note}</p>
    {result&&<>{result.rows.length>0&&<ul aria-label="업체 검색 결과">{result.rows.map((row,index)=>{
      const target=safeHttpUrl(row.url||row.website?.url);
      const address=target?new URL(target):null;
      const display=address&&websiteDisplay(address,row.name,row.name.replace(/의원$/,''));
      return <li key={row.storeId||[row.name,row.branch,row.address,row.category,row.licensedOn,index].join('|')}>
      <header className="ld-result-heading"><strong>{row.name}</strong>{row.branch&&<span>{row.branch}</span>}</header>
      {row.category&&<p className="ld-category">{row.category}</p>}
      <dl className="ld-meta">
        {row.address&&<div><dt>주소</dt><dd>{row.address}</dd></div>}
        {row.phone&&<div><dt>전화</dt><dd><bdi>{row.phone}</bdi></dd></div>}
        {target&&display&&<div><dt>홈페이지</dt><dd>
          <a href={target} target="_blank" rel="noopener noreferrer" title={target}><bdi>{display.host}{display.suffix}</bdi> ↗</a>
          {row.website&&!row.url&&<small>마케팅스캐너 별도 확인 · <time dateTime={row.website.checked}>{row.website.checked}</time></small>}
        </dd></div>}
        {row.licensedOn&&<div><dt>인허가일</dt><dd><time dateTime={row.licensedOn}>{row.licensedOn}</time></dd></div>}
        {row.updatedOn&&<div><dt>자료 갱신일</dt><dd><time dateTime={row.updatedOn}>{row.updatedOn}</time></dd></div>}
      </dl>
      {row.storeId&&<button type="button" disabled={checking===row.storeId} onClick={()=>void latest(row)}>{checking===row.storeId?'최신 등록정보 조회 중…':'최신 등록정보 확인'}</button>}
      {detail?.id&&detail.id===row.storeId&&<section role="status" className="ld-detail">
        <strong>{detail.live?'공단 최신 등록정보 확인':'실시간 응답 미확인 · '+detail.period+' 분기 자료'}</strong>
        <p>{[detail.name,detail.branch,detail.category].filter(Boolean).join(' · ')}</p>
        <p>{detail.address}</p><a href={detail.live?SEMAS_API:SEMAS_FILE} target="_blank" rel="noreferrer">공단 상가정보 출처 열기 ↗</a>
      </section>}
      {target&&<button type="button" className="ld-use-url" aria-label={row.name+' 홈페이지 주소로 진단 준비'} onClick={()=>selectWebsite(target)}>이 홈페이지 주소로 진단 준비</button>}
    </li>})}</ul>}
    <p className="ld-source"><a href={result.source} target="_blank" rel="noreferrer">{kind==='restaurant'?'행정안전부 · 일반음식점 조회서비스':kind==='hospital'?'저작자 · 건강보험심사평가원 · 전국 병의원 및 약국 현황 · 공공누리 제1유형':'소상공인시장진흥공단 · 상가(상권)정보'} · {result.period} <span className="ld-source-end">{kind==='restaurant'?'조회':'기준'} ↗</span></a></p></>}</div>
  </details>;
}
