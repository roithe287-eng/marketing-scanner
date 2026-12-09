"use client";
import { useEffect, useRef, useState } from 'react';
import LeadModal, { type LeadFormData } from './LeadModal';
import { savePdfFile, type SavePicker } from '@/lib/savePdfFile';
import type {PdfPhase, PdfMetrics} from '@/lib/saas/activityTypes';
import type {PdfScope} from '@/lib/exportReportPdf';
import type { MarketingReport } from '@/lib/reportSchema';
import {requestJson,RequestError} from '@/lib/client/request';
type Props={targetId?:string;report:MarketingReport;direct?:boolean;pending?:boolean;recordActivity?:boolean};
export default function DownloadReportButton({report,direct=false,pending=false,recordActivity=true}:Props) {
  const [scope,setScope]=useState<PdfScope>('full');
  const [open,setOpen]=useState(false);
  const [downloading,setDownloading]=useState(false);
  const [saving,setSaving]=useState(false);const saveBusy=useRef(false);
  const [progress,setProgress]=useState('');
  const [error,setError]=useState('');
  const [prepared,setPrepared]=useState<{url:string;blob:Blob;filename:string;pages:number;source:MarketingReport;scope:PdfScope;ticket:string}|null>(null);
  const busy=useRef(false);
  const task=useRef<AbortController|null>(null);
  useEffect(()=>{setPrepared(null);setProgress('');setError('');return()=>task.current?.abort();},[report,scope]);
  useEffect(()=>()=>{if(prepared)URL.revokeObjectURL(prepared.url);},[prepared]);
  const ready=prepared?.source===report&&prepared.scope===scope&&!pending?prepared:null;
  async function event(body:unknown,signal?:AbortSignal){
    // Retry the identical event ID; the server commits it at most once.
    for(let attempt=0;attempt<2;attempt++){
      try{
        return await requestJson<{ticket?:string;showWatermark?:boolean}>('/api/activity',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,keepalive:!signal,
        },8000);
      }catch(error){if(attempt||signal?.aborted||(error instanceof RequestError&&error.status<500))throw error;}
    }
    throw Error('이용 기록을 전송하지 못했습니다.');
  }
  async function pdfEvent(ticket:string,phase:PdfPhase,signal?:AbortSignal,metrics?:PdfMetrics,eventId=crypto.randomUUID()){
    if(recordActivity)await event({action:'pdf_event',ticket,phase,eventId,...(metrics?{metrics}:{})},signal);
  }
  async function trackClick(ticket:string,phase:'open'){
    try{await pdfEvent(ticket,phase);}catch{setError('파일은 열리지만 이용 기록 전송에 실패했습니다.');}
  }
  async function saveFile(){
    if(!ready||saveBusy.current)return;
    saveBusy.current=true;setSaving(true);setError('');
    const eventId=crypto.randomUUID();
    const picker=(window as Window&{showSaveFilePicker?:SavePicker}).showSaveFilePicker;
    try{
      const state=await savePdfFile({blob:ready.blob,filename:ready.filename,picker:picker?.bind(window),
        handoff:()=>{const a=document.createElement('a');a.href=ready.url;a.download=ready.filename;document.body.append(a);a.click();a.remove();},
        record:phase=>pdfEvent(ready.ticket,phase,undefined,undefined,eventId)});
      setProgress(state==='saved'?'PDF 파일 저장 완료':state==='cancelled'?'저장을 취소했습니다. 다시 저장할 수 있습니다.':'브라우저에 PDF 다운로드를 전달했습니다. 다운로드 목록을 확인해 주세요.');
    }catch(error){setError(error instanceof Error?error.message:'PDF 저장에 실패했습니다.');}
    finally{saveBusy.current=false;setSaving(false);}
  }
  async function runDownload() {
    if(busy.current || pending)return;
    busy.current=true;setDownloading(true);setError('');setProgress('PDF 준비 중...');
    const started=Date.now();
    const controller=new AbortController();task.current=controller;
    let ticket='',showWatermark=true;
    try {
      // Public recipients export the report already delivered to their browser.
      // Account activity endpoints remain authenticated and are never a public gate.
      if(recordActivity){
        const permit=await event({action:'pdf_start',eventId:crypto.randomUUID(),scope,url:report.url,...(report.sharedRetention?.reportId?{reportId:report.sharedRetention.reportId}:{})},controller.signal);
        if(typeof permit.ticket!=='string')throw new Error('PDF 이용 권한을 확인하지 못했습니다.');
        ticket=permit.ticket;
        showWatermark=permit.showWatermark!==false;
      }
      const {exportReportPdf}=await import('@/lib/exportReportPdf');
      const result=await exportReportPdf(report,text=>{if(!controller.signal.aborted)setProgress(text);},controller.signal,scope,showWatermark);
      controller.signal.throwIfAborted();
      await pdfEvent(ticket,'ready',controller.signal,{pages:result.pages,bytes:result.blob.size,durationMs:Date.now()-started});
      controller.signal.throwIfAborted();
      setPrepared({url:URL.createObjectURL(result.blob),blob:result.blob,filename:result.filename,pages:result.pages,source:report,scope,ticket});
      setProgress('PDF 생성 완료');
    } catch(e) {if(ticket)void pdfEvent(ticket,'failed').catch(()=>{});if(!controller.signal.aborted){setError(e instanceof Error?e.message:'PDF 생성에 실패했습니다. 잠시 후 다시 시도해주세요.');setProgress('');}}
    finally {busy.current=false;setDownloading(false);}
  }
  async function handleLeadSubmit(form:LeadFormData) {
    setOpen(false);
    // Explicit form submission only. Export is not held up by lead delivery.
    void fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,url:report.url,overallScore:report.overallScore}),signal:AbortSignal.timeout(5000)}).catch(()=>{});
    await runDownload();
  }
  return <div className="report-download flex flex-col gap-2 max-w-md" data-hide-on-export>
    <div className="report-pdf-scope" role="group" aria-label="PDF 범위"><span className="pdf-scope-label">PDF에 담을 내용</span><button type="button" disabled={downloading||saving||pending} aria-pressed={scope==='full'} onClick={()=>setScope('full')}>전체 상세</button><button type="button" disabled={downloading||saving||pending} aria-pressed={scope==='summary'} onClick={()=>setScope('summary')}>한 장 요약</button></div>
    {!ready&&<button type="button" className="jm-button" disabled={downloading || pending} onClick={()=>direct?void runDownload():setOpen(true)}>{pending?'추가 분석이 끝나면 PDF 생성 가능':downloading?'PDF 생성 중…':scope==='summary'?'한 장 요약 PDF 만들기':'PDF 리포트 다운로드'}</button>}
    <p role="status" aria-live="polite" className={ready && progress==='PDF 생성 완료'?'sr-only':'text-xs text-jm-gray'}>{progress}</p>
    {ready&&<div className="report-pdf-ready">
      <p className="pdf-file-facts"><strong>{ready.filename.split(/(?<=_)/).map((part,i)=><span key={i}>{i>0&&<wbr/>}{part}</span>)}</strong><span>{ready.pages.toLocaleString('ko-KR')}쪽 · {(ready.blob.size/1048576).toLocaleString('ko-KR',{maximumFractionDigits:2})} MB</span></p>
      <div className="report-pdf-actions"><button type="button" className="jm-button" disabled={saving} onClick={()=>void saveFile()}>{saving?'PDF 저장 중…':'PDF 파일 저장'}</button><a className="report-secondary-button" href={ready.url} target="_blank" rel="noopener noreferrer" onClick={()=>void trackClick(ready.ticket,'open')}>PDF 열어보기</a></div>
      <details className="pdf-save-help"><summary>파일 저장이 시작되지 않나요?</summary><p>‘PDF 열어보기’를 누른 뒤 열린 PDF의 저장 또는 공유 메뉴를 선택하세요.</p></details>
    </div>}
    {error && <p role="alert" className="text-xs text-jm-red">{error}</p>}
    {!direct && <LeadModal open={open} onClose={()=>setOpen(false)} onSubmit={handleLeadSubmit} title="진단 결과를 PDF로 받기" description={scope==='summary'?'정보를 입력하면 핵심 진단과 대표 수정 예시를 한 장에 담습니다.':'정보를 입력하면 상세 보고서를 PDF로 만듭니다. 다음 화면에서 파일을 저장하세요.'} submitLabel="PDF 만들기" />}
  </div>;
}
