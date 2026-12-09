'use client';
import {useEffect,useRef,useState} from 'react';
import {DIRECTORY_REGIONS,SEMAS_API,SEMAS_FILE,type DirectoryEntry,type DirectoryResult} from '@/lib/localDirectoryFields';

export default function LocalDirectory({selectWebsite}:{selectWebsite:(url:string)=>void}){
  const [kind,setKind]=useState('store'),[region,setRegion]=useState(''),[query,setQuery]=useState('');
  const [result,setResult]=useState<DirectoryResult>(),[note,setNote]=useState(''),[loading,setLoading]=useState(false);
  const [detail,setDetail]=useState<(DirectoryEntry&{id:string;live:boolean;period:string})>();
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  function reset(){pending.current?.abort();setResult(undefined);setDetail(undefined);setNote('');setLoading(false);}
  async function search(){
    reset();if(!region||query.trim().length<2){setNote('지역과 두 글자 이상의 검색어를 입력해 주세요.');return;}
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
    pending.current?.abort();const controller=new AbortController();pending.current=controller;setNote('최신 등록정보 조회 중');setDetail(undefined);
    try{
      const res=await fetch('/api/local-directory?'+new URLSearchParams({kind:'store',region,district:row.district,storeId:row.storeId}),{signal:controller.signal,cache:'no-store'});
      const data=await res.json();if(controller.signal.aborted)return;
      if(!res.ok)throw Error(data.message||'조회하지 못했습니다.');
      setDetail({...data,id:row.storeId});setNote('');
    }catch(err){if(!controller.signal.aborted)setNote(err instanceof Error?err.message:'조회하지 못했습니다.');}
  }
  return <details className="scanner-advanced local-directory"><summary className="scanner-option-heading"><span>지역 매장·병의원 찾기</span></summary>
    <div className="ld-body"><div className="ld-filters">
      <select aria-label="검색 대상" value={kind} onChange={e=>{reset();setKind(e.target.value);}}><option value="store">매장·사업장</option><option value="hospital">병의원</option><option value="restaurant">일반음식점 인허가</option></select>
      <select aria-label="검색 지역" value={region} onChange={e=>{reset();setRegion(e.target.value);}}><option value="">지역 선택</option>{DIRECTORY_REGIONS.map(r=><option key={r}>{r}</option>)}</select>
      <input aria-label="지역 업체 검색어" placeholder={kind==='restaurant'?'인허가 등록 상호':'상호·진료과·업종·도로명'} maxLength={80} value={query} onChange={e=>{reset();setQuery(e.target.value);}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void search();}}}/>
      <button type="button" className="jm-button" onClick={search} disabled={loading}>{loading?'조회 중':'검색'}</button>
    </div><p className="ld-note" role="status">{note}</p>
    {result&&<><ul>{result.rows.map((row,i)=><li key={i}><div><strong>{row.name} {row.branch}</strong><small>{row.category}</small></div><p>{row.address}</p>{row.licensedOn&&<small>인허가일 {row.licensedOn}</small>}{row.updatedOn&&<small>자료 갱신일 {row.updatedOn}</small>}{row.phone&&<small>{row.phone}</small>}{row.storeId&&<button type="button" onClick={()=>void latest(row)}>최신 등록정보 확인</button>}{detail?.id&&detail.id===row.storeId&&<p role="status" className="ld-detail"><strong>{detail.live?'공단 API 응답 확인':'실시간 응답 미확인 · '+detail.period+' 분기 자료'}</strong><br/>{detail.name} {detail.branch} · {detail.category}<br/>{detail.address} · <a href={detail.live?SEMAS_API:SEMAS_FILE} target="_blank" rel="noreferrer">공단 원문 ↗</a></p>}{row.url&&<button type="button" onClick={()=>selectWebsite(row.url!)}>등록 홈페이지로 진단 준비</button>}</li>)}</ul>
    <p className="ld-source"><a href={result.source} target="_blank" rel="noreferrer">{kind==='restaurant'?'행정안전부 · 일반음식점 조회서비스':kind==='hospital'?'저작자 · 건강보험심사평가원 · 전국 병의원 및 약국 현황 · 공공누리 제1유형':'소상공인시장진흥공단 · 상가(상권)정보'} · {result.period} {kind==='restaurant'?'조회':'기준'} ↗</a></p></>}</div>
  </details>;
}
