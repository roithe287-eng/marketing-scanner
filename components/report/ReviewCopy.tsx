'use client';
import React,{useState} from 'react';
import './ReviewTools.css';

export default function ReviewCopy({value,label}:{value:string;label:string}){
  const [result,setResult]=useState<'copied'|'manual'>();
  return <>
    <button type="button" onClick={async()=>{
      try{await navigator.clipboard.writeText(value);setResult('copied');}
      catch{setResult('manual');}
    }}>{label}</button>
    <div role="status">{result==='copied'?'복사했습니다.':result==='manual'&&
      <label>직접 선택해서 복사하세요<textarea readOnly rows={4} value={value} onFocus={e=>e.target.select()}/></label>}</div>
  </>;
}
