'use client';
import React,{useEffect,useRef,useState} from 'react';
import {takeTab} from '@/lib/takeTab';
import {compressImage,message,postLab} from '@/lib/labClient';

export default function ReadImage({purpose,onRead}:{purpose:'product'|'headline';onRead:(text:string)=>void}){
  const [file,setFile]=useState<File>(),[busy,setBusy]=useState(false),[feedback,say]=useState('');
  const running=useRef(false);
  const [preview,setPreview]=useState(''),[capturable,enable]=useState(false);
  const picker=useRef<HTMLInputElement>(null);
  useEffect(()=>enable(typeof navigator.mediaDevices?.getDisplayMedia==='function'),[]);
  useEffect(()=>{
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){
      setPreview('');if(file)say('8MB 이하의 JPG, PNG 또는 WebP 이미지를 선택하세요.');return;
    }
    const src=URL.createObjectURL(file);setPreview(src);
    return ()=>URL.revokeObjectURL(src);
  },[file]);
  async function capture(){
    if(running.current)return;
    running.current=true;setBusy(true);say('');
    if(picker.current)picker.current.value='';
    setFile(undefined);
    try{setFile(await takeTab());}
    catch{say('탭 하나만 선택하거나 이미지 파일을 이용하세요.');}
    finally{running.current=false;setBusy(false);}
  }
  const name=purpose==='product'?'상품 라벨':'화면 대표 제목';
  async function read(){
    if(!file||running.current)return;
    running.current=true;setBusy(true);say('이미지에서 글자를 읽고 있습니다.');
    try{
      const image=await compressImage(file);
      const {lines}=await postLab<{lines:string[]}>({action:'read',purpose,image,consent:true});
      const value=lines.join('\n').trim();
      if(!value||value.length>(purpose==='product'?160:500))throw Error('판독 범위가 넓습니다. 필요한 부분만 잘라 확인하세요.');
      onRead(value);setFile(undefined);if(picker.current)picker.current.value='';say('인식한 글자를 채웠습니다. 원본과 대조하세요.');
    }catch(e){say(message(e));}
    finally{running.current=false;setBusy(false);}
  }
  return <div className="ms-import">
    <label>{name} 이미지로 자동 입력
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]);say('');}}/>
    </label>
    {capturable&&<button type="button" disabled={busy} onClick={capture}>공개 탭 한 장 캡처</button>}
    <p className="ms-sub">사용 권한이 있는 공개 이미지 · 8MB 이하. 개인정보와 다른 상품은 제외하세요. 전송에 동의하면 선택한 이미지 전체가 OpenAI로 전송됩니다.</p>
    {file&&preview&&<><img className="ms-preview" src={preview} alt="전송 전 확인할 이미지"/>
      <button type="button" disabled={busy} onClick={()=>{setFile(undefined);if(picker.current)picker.current.value='';say('');}}>선택 취소</button></>}
    {file&&preview&&<button type="button" disabled={busy} onClick={read}>{busy?'판독 중…':'전송에 동의하고 읽기 · 상세 분석 1회 사용'}</button>}
    <span role="status">{feedback}</span>
  </div>;
}
