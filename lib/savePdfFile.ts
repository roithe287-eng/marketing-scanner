import type { PdfPhase } from './saas/activityTypes';
import { requestJson, RequestError } from './client/request';

export type SavePicker = (options:{suggestedName:string;types:{description:string;accept:Record<string,string[]>}[]})=>Promise<{createWritable:()=>Promise<{write:(blob:Blob)=>Promise<void>;close:()=>Promise<void>;abort:()=>Promise<void>}>}>;

/** Idempotent activity events only. Never replay a diagnosis or open a second picker. */
export async function requestPdfActivity(body:unknown, signal?:AbortSignal) {
  const payload=JSON.stringify(body);
  const send=()=>requestJson<{ticket?:string;showWatermark?:boolean}>('/api/activity',{
    method:'POST',headers:{'Content-Type':'application/json'},body:payload,signal,keepalive:!signal,
  },8000);
  try {
    return await send();
  } catch (error) {
    if (signal?.aborted || !(error instanceof RequestError) || (error.status!==0 && error.status<500)) throw error;
    return send();
  }
}

/** Operates on an already authorized, generated Blob. Only a closed stream confirms a save. */
export async function savePdfFile({blob,filename,picker,handoff,record}:{blob:Blob;filename:string;picker?:SavePicker;handoff:()=>void;record:(phase:PdfPhase)=>Promise<unknown>}){
  if(!picker){
    handoff();
    try{await record('save');}catch{throw Error('다운로드를 전달했지만 이용 기록을 전송하지 못했습니다.');}
    return 'requested' as const;
  }
  // Open the picker synchronously in the click gesture. Record the attempt in parallel:
  // a slow or expired activity receipt must not block writing an already prepared file.
  const select=async()=>picker({suggestedName:filename,types:[{description:'PDF 문서',accept:{'application/pdf':['.pdf']}}]});
  const selection=select();
  const recordAttempt=async()=>{
    try{await record('save_started');return true;}catch{return false;}
  };
  const started=recordAttempt();
  async function outcome(phase:'saved'|'save_cancelled'|'save_failed'){
    if(!await started)return false;
    try{await record(phase);return true;}catch{return false;}
  }
  let handle:Awaited<ReturnType<SavePicker>>;
  try{
    handle=await selection;
  }catch(error){
    if(error instanceof Error && error.name==='AbortError'){
      await outcome('save_cancelled');
      return 'cancelled' as const;
    }
    await outcome('save_failed');
    throw Error('저장 창을 열 수 없습니다. 브라우저로 다운로드를 선택해 주세요.');
  }
  let stream:Awaited<ReturnType<typeof handle.createWritable>>|undefined;
  try{
    stream=await handle.createWritable();
    await stream.write(blob);
    await stream.close();
  }catch{
    if(stream)await stream.abort().catch(()=>{});
    await outcome('save_failed');
    throw Error('PDF 파일을 저장하지 못했습니다. 저장 위치와 여유 공간을 확인해 주세요.');
  }
  if(!await outcome('saved'))throw Error('PDF 파일은 저장됐지만 완료 기록을 전송하지 못했습니다.');
  return 'saved' as const;
}
