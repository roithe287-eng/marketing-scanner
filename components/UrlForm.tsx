"use client";

import {useEffect,useState, type ReactNode} from 'react';
import {isSmartstoreUrl,parseSmartstoreUrl,storePlatformLabel,SMARTSTORE_NOTICE} from '@/lib/smartstore';
import ScannerIcon from './report/ScannerIcon';
import LocalDirectory from './LocalDirectory';

type Props = {
  onSubmit:(url:string, geoQuestions?:string[])=>void;
  loading:boolean;
  submittedUrl?:string;
  singleUse?:boolean;
  showOptions:boolean;
  feedback?:ReactNode;
};
export default function UrlForm({onSubmit,loading,submittedUrl,feedback,singleUse=false,showOptions}:Props) {
  const [url,setUrl]=useState(submittedUrl ?? '');
  useEffect(()=>{
    if(submittedUrl||location.hash!=='#scanner-start')return;
    try{
      const pending=JSON.parse(sessionStorage.getItem('ms:lab:rescan')||'null');
      sessionStorage.removeItem('ms:lab:rescan');
      if(pending?.until>Date.now()&&typeof pending.url==='string'&&/^https?:\/\//i.test(pending.url)){
        setUrl(value=>value||pending.url);
      }
    }catch{}
  },[submittedUrl]);
  const smartstore=isSmartstoreUrl(url);
  const unsupportedStore=smartstore && singleUse;
  const submitLabel=loading?'분석 중...':unsupportedStore?'일반 웹사이트 주소를 입력하세요':smartstore?'스토어 제한 분석 시작':'진단 시작';
  const compactStore=smartstore&&!loading&&!showOptions;
  const [questions,setQuestions]=useState('');
  useEffect(()=>{
    if(!showOptions||loading||smartstore)return;
    function apply(e:Event){
      const list=(e as CustomEvent<unknown>).detail;
      const field=document.querySelector<HTMLTextAreaElement>('.scanner-retry textarea#geo-questions');
      if(!field||!Array.isArray(list)||list.length!==3||!list.every(v=>typeof v==='string'&&v.length<=250&&v.length>=5&&!/[\r\n]/.test(v)))return;
      const next=list.join('\n');
      if(questions.trim()&&questions!==next&&!window.confirm('지금 입력한 질문을 선택한 업종의 질문으로 바꿀까요?'))return;
      setQuestions(next);setQuestionError('');
      field.closest('.scanner-retry')?.setAttribute('open','');
      field.closest('details')?.setAttribute('open','');
      requestAnimationFrame(()=>{field.focus({preventScroll:true});field.scrollIntoView({block:'center'});});
    }
    document.addEventListener('scanner:questions',apply);
    return ()=>document.removeEventListener('scanner:questions',apply);
  },[showOptions,loading,smartstore,questions]);
  const [message,setMessage]=useState('');
  const [questionError,setQuestionError]=useState('');
  const entries=questions.split('\n').map(line=>line.trim()).filter(Boolean);
  function handleSubmit(e:React.FormEvent) {
    e.preventDefault();if (loading) return;
    if (!url.trim()) {setMessage('분석할 URL을 입력해 주세요.');return;}
    if(unsupportedStore)return;
    if(smartstore){try{parseSmartstoreUrl(url);}catch(error){setMessage(error instanceof Error?error.message:'스토어 주소를 확인해 주세요.');return;}setMessage('');onSubmit(url.trim());return;}
    const invalid=questions.split('\n').findIndex(line=>line.trim()&&(line.trim().length<5||line.trim().length>250));
    if(entries.length>5||invalid>=0){
      setQuestionError(entries.length>5?'질문을 5개 이하로 줄여 주세요.':`${invalid+1}번째 줄 질문을 5~250자로 입력해 주세요.`);
      const field=e.currentTarget.querySelector<HTMLTextAreaElement>('#geo-questions');
      const fold=field?.closest('details');
      if(fold)fold.open=true;
      field?.focus();
      return;
    }
    setMessage('');onSubmit(url.trim(),entries.length?entries:undefined);
  }
  return <form onSubmit={handleSubmit} className="scanner-url-form">
    <label htmlFor="scanner-url" className="scanner-url-label">진단할 웹사이트 URL</label>
    <div className="scanner-url-row">
      {!showOptions && <ScannerIcon name="link" size={22}/>}
      <input id="scanner-url" value={url} onChange={e=>{setUrl(e.target.value);setMessage('');}} placeholder={showOptions ? "예: https://example.com" : "진단할 URL 입력"} aria-label="분석할 웹사이트 URL" className="scanner-url-input" required disabled={loading} inputMode="url" enterKeyHint="go" autoComplete="url" autoCapitalize="none" spellCheck={false} aria-describedby={smartstore?'scanner-url-help smartstore-url-notice':'scanner-url-help'}/>
      <button type="submit" disabled={loading||unsupportedStore} className={`jm-button scanner-submit${smartstore?' scanner-submit-store':''}`} aria-describedby={compactStore?'smartstore-url-notice':undefined}>
        {compactStore ? unsupportedStore?'지원 불가':'제한 분석' : submitLabel}<span aria-hidden="true">→</span>
      </button>
    </div>
    {url.trim() === submittedUrl && feedback}
    <p id="scanner-url-help" className="scanner-url-help">
      {showOptions
        ? singleUse ? '홈페이지, 서비스 소개 또는 광고 랜딩 페이지의 주소를 입력하세요.'
          : <>홈페이지, 광고 랜딩, 서비스 소개 페이지 또는{' '}<span>스마트스토어·브랜드스토어 주소를 입력하세요.</span></>
        : singleUse ? '홈페이지 · 광고 랜딩 · 서비스 소개' : '홈페이지 · 광고 랜딩 · 스마트스토어 · 브랜드스토어'}
    </p>
    {!loading&&<LocalDirectory inline={!showOptions} selectWebsite={value=>{setUrl(value);setMessage('');document.getElementById('scanner-url')?.focus();}}/>}
    {unsupportedStore&&<aside id="smartstore-url-notice" className="smartstore-notice" role="status"><strong>1회 진단권은 일반 웹사이트용입니다.</strong><p>1회 진단에는 홈페이지나 자사몰 주소를 입력하세요. 스토어 제한 분석은 월정액에 포함됩니다.</p></aside>}
    {smartstore&&!singleUse&&<aside id="smartstore-url-notice" className="smartstore-notice" role="status"><strong><span aria-hidden="true">⚠️ </span>{storePlatformLabel(url)} · 콘텐츠 분석 대부분 제한</strong><p>{SMARTSTORE_NOTICE}</p><p>주소 입력 예: {storePlatformLabel(url)==='브랜드스토어'?'brand.naver.com/dongwon':'smartstore.naver.com/wodkq'} · 상품 주소도 분석 범위는 동일하게 제한됩니다.</p></aside>}
    {showOptions&&!smartstore&&<details className="scanner-advanced">
      <summary className="scanner-option-heading"><span>AI에 물어볼 고객 질문 <small>(선택)</small></span></summary>
      <div className="scanner-option-body">
        <label htmlFor="geo-questions">질문마다 줄을 바꿔 5~250자로 입력하세요. 비워두면 사이트에 맞는 질문을 만듭니다.</label>
        <textarea id="geo-questions" value={questions} onChange={e=>{setQuestions(e.target.value);setQuestionError('');}} aria-invalid={!!questionError} aria-describedby={questionError?'scanner-question-count scanner-question-error':'scanner-question-count'} disabled={loading} rows={4} maxLength={1254} className="w-full rounded-xl border p-3" placeholder="예를 들어 첫 상담 전에 고객이 자주 묻는 내용을 적으세요."/>
        <small id="scanner-question-count" className="scanner-question-count">질문 {entries.length} / 5개</small>
        {questionError&&<p id="scanner-question-error" role="alert">{questionError}</p>}
      </div>
    </details>}
    {message && <p role="alert" className="px-4 py-2 text-left text-sm text-red-700">{message}</p>}
  </form>;
}
