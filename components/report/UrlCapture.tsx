'use client';
import React,{useEffect,useState} from 'react';
import {requestJson} from '@/lib/client/request';
import {reviewCapture} from '@/lib/captureQuality';
import {inlineRaster} from '@/lib/pastedImage';
import {labelFacts} from '@/lib/productLabel';
import {message} from '@/lib/labClient';
import ReadImage from './ReadImage';
import ReviewCopy from './ReviewCopy';

export default function UrlCapture({url,product,unlimited}:{url:string;product:boolean;unlimited:boolean}){
  const [capture,set]=useState<File>(),[error,say]=useState(''),[retry,again]=useState(0);
  const [partial,mark]=useState(false);
  const [mode,change]=useState<'product'|'headline'>(product?'product':'headline');
  const [result,read]=useState(''),[busy,lock]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const timer=setTimeout(()=>{
      requestJson<{image:string;partial?:boolean}>('/api/site-capture',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url}),signal:ctrl.signal,
      },40000).then(async data=>{
        const file=inlineRaster(data.image);
        if(!file)throw Error('캡처 형식을 확인할 수 없습니다.');
        const check=data.partial||await reviewCapture(file).catch(()=>true);
        if(!ctrl.signal.aborted){set(file);mark(check)}
      }).catch(e=>{if(!ctrl.signal.aborted)say(message(e))});
    },200);
    return ()=>{clearTimeout(timer);ctrl.abort()};
  },[url,retry]);
  const facts=mode==='product'?labelFacts(result):[];
  return <details className="ms-review ms-quick ms-live-shot" data-hide-on-export>
    <summary>첫 화면 자동 캡처 · {capture?(partial?'화면 확인 필요':'보기'):error?'직접 확인':'불러오는 중'}</summary>
    {error&&<><p role="status">{error}</p><button type="button" disabled={busy} onClick={()=>{say('');again(n=>n+1);read('')}}>다시 캡처</button></>}
    {capture&&partial&&<p role="status">본문이 보이지 않으면 실제 화면을 선택하세요.</p>}
    {(capture||error)&&<>
      <div className="ms-switch" role="group" aria-label="인식 항목">
        {(['headline','product'] as const).map(k=><button type="button" disabled={busy} key={k} aria-pressed={k===mode}
          onClick={()=>{if(mode!==k){read('');change(k)}}}>{k==='headline'?'대표 제목':'상품 정보'}</button>)}
      </div>
      <ReadImage key={mode+retry} initial={capture} offerTab={partial} purpose={mode} onRead={read} onBusy={lock} onChange={()=>read('')} unlimited={unlimited}/>
      {result&&<div className="ms-result">
        <p>{result}</p>{!!facts.length&&<ul className="ms-facts">{facts.map(v=><li key={v}>{v}</li>)}</ul>}
        <ReviewCopy label="결과 복사" value={[result,...facts].join('\n')}/>
      </div>}
    </>}
    {!capture&&!error&&<p role="status">진단한 페이지를 불러오고 있습니다.</p>}
  </details>;
}
