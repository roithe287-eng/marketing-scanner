'use client';
import React,{useState,useRef} from 'react';
import {planReply} from '@/lib/planGuide';
import ScannerIcon from '@/components/report/ScannerIcon';

export default function InquiryReply({planId}:{planId:string}){
  const text=useRef<HTMLTextAreaElement>(null);
  const [feedback,setFeedback]=useState('');
  async function copy(){
    const field=text.current;
    if(!field)return;
    const value=field.value;
    try{
      await navigator.clipboard.writeText(value);
      if(field.value===value)setFeedback('회신 문구를 복사했습니다.');
    }catch{
      field.focus();field.select();setFeedback('선택한 내용을 직접 복사해 주세요.');
    }
  }
  return <details className="ad-reply">
    <summary>이용권 안내 문구 미리보기</summary>
    <label>회신 초안<textarea ref={text} rows={5} defaultValue={planReply(planId)} onChange={()=>setFeedback('')}/></label>
    <div><span role="status">{feedback||'수정 내용은 저장되거나 발송되지 않습니다.'}</span>
      <button type="button" className="access-secondary" onClick={copy}><ScannerIcon name="copy" size={17}/> 문구 복사</button>
    </div>
  </details>;
}
