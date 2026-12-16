'use client';

import React,{useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';

type Props={hash:string;label:string;message?:string};
export default function PublicCopy({hash,label,message}:Props){
  const [state,setState]=useState('');
  async function copy(){
    const text=[message,location.origin+'/sample#public-'+hash].filter(Boolean).join('\n');
    try{await navigator.clipboard.writeText(text);setState('copied');}
    catch{setState(text);}
  }
  return <div className="mp-copy">
    <button type="button" onClick={copy}>
      <ScannerIcon name={state==='copied'?'check':message?'copy':'link'} size={17}/>
      <span aria-live="polite">{state==='copied'?'복사 완료':label}</span>
    </button>
    {state&&state!=='copied'&&<label>아래 내용을 직접 복사하세요.
      <textarea rows={message?5:2} readOnly value={state} onFocus={e=>e.target.select()}/>
    </label>}
  </div>;
}
