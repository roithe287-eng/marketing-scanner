'use client';
import React,{useEffect,useRef,useState} from 'react';

export function CopyWork({text,label='작업 지시서 복사',disabled=false}:{text:string|(()=>string);label?:string;disabled?:boolean}) {
 const [status,setStatus]=useState<'idle'|'copied'|'manual'>('idle'),[fallback,setFallback]=useState('');
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 async function copy(){
  clearTimeout(timer.current);
  const value=typeof text==='function'?text():text;
  try{
   await navigator.clipboard.writeText(value);
   setStatus('copied');setFallback('');
   timer.current=setTimeout(()=>setStatus('idle'),2200);
  }
  catch{setStatus('manual');setFallback(value);}
 }
 return <div className="work-copy"><button type="button" className="report-secondary-button" disabled={disabled} onClick={copy}>
  {status==='copied'?'✓ 복사 완료':label}</button><span role="status" className={status==='manual'?undefined:'reading-sr-only'}>{status==='copied'?'복사했습니다.':status==='manual'?'아래 내용을 직접 선택해 복사하세요.':''}</span>
  {fallback&&<label>직접 복사할 내용<textarea readOnly value={fallback} rows={Math.min(10,Math.max(2,fallback.split('\n').length+1))} onFocus={e=>e.currentTarget.select()}/></label>}</div>;
}
