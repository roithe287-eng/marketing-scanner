'use client';
import React,{createContext,useContext,useEffect,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {reviewDefaults} from '@/lib/reviewDefaults';
import {requestJson} from '@/lib/client/request';
import type {NaverPair,SurfaceReading} from '@/lib/naverObservation';

type Live={query:string;status:'loading'|'manual'|'failed'|'done';result?:NaverPair};
const Reading=createContext<Live|undefined>(undefined);
export const useNaverRun=()=>useContext(Reading);

export function NaverRun({report,children}:{report:MarketingReport;children:React.ReactNode}){
  const url=report.pageEvidence?.finalUrl||report.url;
  const {brand}=reviewDefaults(report);
  const sector=report.industryDecision?.status==='matched'?report.industryDecision.label:'';
  const query=[brand,sector].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  const [live,set]=useState<Live>();
  useEffect(()=>{
    if(!brand||query.length>120||query.length<2||/@|https?:|\d[\d -]{7,}\d/i.test(query))return;
    const ctrl=new AbortController();
    const timer=setTimeout(()=>{
      set({query,status:'loading'});
      requestJson<{available:boolean;pair?:NaverPair}>('/api/naver-surfaces',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,
        body:JSON.stringify({url,question:query,brand}),
      },55000).then(r=>{
        if(!ctrl.signal.aborted)set({query,status:r.available&&r.pair?'done':'manual',result:r.pair});
      }).catch(()=>{if(!ctrl.signal.aborted)set({query,status:'failed'})});
    },300);
    return ()=>{clearTimeout(timer);ctrl.abort()};
  },[query,url,brand]);
  return <Reading.Provider value={live}>{children}</Reading.Provider>;
}

const words={cited:'자사 인용',mentioned:'언급만 확인',absent:'언급·인용 없음',hidden:'AI 영역 미출현',incomplete:'출처 확인 필요',failed:'조회 실패'};
function Surface({name,reading}:{name:string;reading:SurfaceReading}){
  return <div><strong>{name} · {words[reading.state]}</strong>
    {['cited','mentioned','absent'].includes(reading.state)&&<p>출처 {reading.total}개 중 자사 {reading.links.length}개</p>}
    {reading.links.map(path=><div key={path}>{path}</div>)}
  </div>;
}
export function NaverReading(){
  const live=useNaverRun();
  if(!live)return null;
  if(live.status==='manual')return <p className="ms-sub">네이버 자동 조회 미연결 · 아래에서 두 화면을 확인하세요.</p>;
  if(!live.result)return <p role="status">{live.status==='loading'?'네이버 출처 확인 중':'네이버 조회 실패 · 직접 확인하세요.'}</p>;
  return <div className="ms-result" role="status">
    <p>{live.query} · PC · {new Date(live.result.observedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</p>
    <Surface name="AI 브리핑" reading={live.result.brief}/><Surface name="AI 탭" reading={live.result.tab}/>
  </div>;
}
