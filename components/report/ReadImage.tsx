'use client';
import React,{useEffect,useRef,useState} from 'react';
import {labelFacts} from '@/lib/productLabel';
import {inlineRaster} from '@/lib/pastedImage';
import ReviewCopy from './ReviewCopy';
import {takeTab} from '@/lib/takeTab';
import {compressImage,message,postLab} from '@/lib/labClient';

export default function ReadImage({purpose,onRead,unlimited=false,onChange,onBusy,initial,offerTab}:{offerTab?:boolean;initial?:File;unlimited?:boolean;onChange?:()=>void;onBusy?:(state:boolean)=>void;purpose:'product'|'headline';onRead:(text:string)=>void}){
  const [file,setFile]=useState<File|undefined>(initial),[busy,setBusy]=useState(false),[feedback,say]=useState('');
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
  function choose(next?:File){
    if(running.current)return;
    if(picker.current)picker.current.value='';
    setPreview('');say('');setFile(next);onChange?.();
  }
  async function capture(){
    if(running.current)return;
    choose();running.current=true;setBusy(true);onBusy?.(true);
    if(picker.current)picker.current.value='';
    setFile(undefined);
    try{setFile(await takeTab());}
    catch{say('탭 하나만 선택하거나 이미지 파일을 이용하세요.');}
    finally{running.current=false;setBusy(false);onBusy?.(false);}
  }
  const name=purpose==='product'?'상품 라벨':'화면 대표 제목';
  async function read(){
    if(!file||running.current)return;
    running.current=true;setBusy(true);onBusy?.(true);say('글자를 읽고 있습니다.');
    try{
      const image=await compressImage(file,false,true);
      const {lines}=await postLab<{lines:string[]}>({action:'read',purpose,image,consent:true});
      const value=lines.join('\n').trim();
      if(!value||value.length>(purpose==='product'?160:500))throw Error('판독 범위가 넓습니다. 필요한 부분만 잘라 확인하세요.');
      onRead(value);if(!initial)setFile(undefined);if(picker.current)picker.current.value='';say('원본과 대조하세요.');
    }catch(e){say(message(e));}
    finally{running.current=false;setBusy(false);onBusy?.(false);}
  }
  return <div className="ms-import ms-picture" aria-busy={busy}
    onDragOver={e=>e.preventDefault()}
    onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files.length===1)choose(e.dataTransfer.files[0]);}}
    onPaste={e=>{
      const files=e.clipboardData.files;
      e.preventDefault();
      const image=files.length===1?files[0]:!files.length?inlineRaster(e.clipboardData.getData('text/plain')):undefined;
      if(!busy&&image?.type.startsWith('image/'))choose(image);
      else if(!busy)say('이미지 한 장을 복사해 붙여 넣으세요.');
    }}>
    {!file&&<>
      <textarea className="ms-paste" rows={1} aria-label={name+' 이미지 붙여넣기'} disabled={busy}
        value="" onChange={()=>{}} placeholder="캡처 붙여넣기 · 끌어놓기"/>
      <div className="ms-toolbar">
        <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
          aria-label={name+' 파일'} onChange={e=>choose(e.currentTarget.files?.[0])}/>
        <button type="button" disabled={busy} onClick={()=>picker.current?.click()}>이미지 선택</button>
        {capturable&&<button type="button" disabled={busy} onClick={capture}>탭 캡처</button>}
      </div>
      <p className="ms-sub">JPG · PNG · WebP, 최대 8MB</p>
    </>}
    {file&&<>{preview&&<><img className="ms-preview" src={preview} alt="전송 전 확인할 이미지"/>
      <p className="ms-sub">이미지 전체를 OpenAI에 전송합니다. 개인정보가 없는 사용 가능한 공개 이미지만 선택하세요.</p></>}
      <div className="ms-toolbar">
        <button type="button" className="ms-secondary" disabled={busy} onClick={()=>choose()}>다시 선택</button>
        {offerTab&&file===initial&&capturable&&<button type="button" className="ms-secondary" disabled={busy} onClick={capture}>실제 화면 선택</button>}
        {preview&&<button type="button" disabled={busy} onClick={read}>{busy?'인식 중…':unlimited?'동의하고 인식하기':'동의하고 인식 · 상세 분석 1회'}</button>}
      </div></>}
    <span role="status">{feedback}</span>
  </div>;
}

export function QuickImage({unlimited=false}:{unlimited?:boolean}){
  const [mode,change]=useState<'headline'|'product'>('headline');
  const [value,set]=useState(''),[busy,lock]=useState(false);
  const facts=mode==='product'?labelFacts(value):[];
  return <details className="ms-review ms-quick">
    <summary>이미지에서 제목·상품 정보 읽기</summary>
    <div className="ms-switch" role="group" aria-label="이미지 유형">
      {(['headline','product'] as const).map(key=><button type="button" key={key} disabled={busy} aria-pressed={mode===key}
        onClick={()=>{if(mode!==key){change(key);set('');}}}>{key==='product'?'상품 정보':'대표 제목'}</button>)}
    </div>
    <ReadImage key={mode} purpose={mode} onChange={()=>set('')} onBusy={lock} onRead={set} unlimited={unlimited}/>
    {value&&<div className="ms-result"><strong>인식 결과</strong><p>{value}</p>
      {!!facts.length&&<ul className="ms-facts">{facts.map(v=><li key={v}>{v}</li>)}</ul>}
      <div className="ms-toolbar ms-image-actions"><ReviewCopy key={value} label="결과 복사" value={[value,...facts].join('\n')}/>
      <button className="ms-secondary" type="button" onClick={()=>set('')}>지우기</button></div></div>}
  </details>;
}
