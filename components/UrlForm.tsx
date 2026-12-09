"use client";

import {useState, type ReactNode} from 'react';
import {isSmartstoreUrl,parseSmartstoreUrl,storePlatformLabel,SMARTSTORE_NOTICE} from '@/lib/smartstore';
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
  const smartstore=isSmartstoreUrl(url);
  const unsupportedStore=smartstore && singleUse;
  const [questions,setQuestions]=useState('');
  const [message,setMessage]=useState('');
  function handleSubmit(e:React.FormEvent) {
    e.preventDefault();if (loading) return;
    if (!url.trim()) {setMessage('분석할 URL을 입력해 주세요.');return;}
    if(unsupportedStore)return;
    if(smartstore){try{parseSmartstoreUrl(url);}catch(error){setMessage(error instanceof Error?error.message:'스토어 주소를 확인해 주세요.');return;}setMessage('');onSubmit(url.trim());return;}
    const rows=questions.split('\n').map(s=>s.trim()).filter(Boolean);
    if (rows.length>5||rows.some(s=>s.length<5||s.length>250)) {setMessage('질문은 한 줄에 하나씩 최대 5개, 각 5~250자로 입력해 주세요.');return;}
    setMessage('');onSubmit(url.trim(),rows.length?rows:undefined);
  }
  return <form onSubmit={handleSubmit} className="scanner-url-form">
    <label htmlFor="scanner-url" className="scanner-url-label">진단할 웹사이트 URL</label>
    <div className="scanner-url-row">
      <input id="scanner-url" value={url} onChange={e=>{setUrl(e.target.value);setMessage('');}} placeholder="예: https://example.com" aria-label="분석할 웹사이트 URL" className="scanner-url-input" required disabled={loading} inputMode="url" enterKeyHint="go" autoComplete="url" autoCapitalize="none" spellCheck={false} aria-describedby={smartstore?'scanner-url-help smartstore-url-notice':'scanner-url-help'}/>
      <button type="submit" disabled={loading||unsupportedStore} className={`jm-button scanner-submit${smartstore?' scanner-submit-store':''}`}>{loading?'분석 중...':unsupportedStore?'일반 웹사이트 URL 필요':smartstore?'스토어 제한 분석 시작':'진단 시작'}<span aria-hidden="true">→</span></button>
    </div>
    {url.trim() === submittedUrl && feedback}
    <p id="scanner-url-help" className="scanner-url-help">{singleUse?'홈페이지·서비스 소개·광고 랜딩 URL을 입력해 주세요.':'홈페이지·서비스 소개·광고 랜딩·스마트스토어·브랜드스토어 URL을 입력해 주세요.'}</p>
    {showOptions&&!loading&&<LocalDirectory selectWebsite={value=>{setUrl(value);setMessage('');document.getElementById('scanner-url')?.focus();}}/>}
    {unsupportedStore&&<aside id="smartstore-url-notice" className="smartstore-notice" role="status"><strong>1회 진단권은 일반 웹사이트용입니다.</strong><p>업체 홈페이지나 자사몰 주소를 입력해 주세요. 스토어 제한 분석은 월정액에서 이용할 수 있습니다.</p></aside>}
    {smartstore&&!singleUse&&<aside id="smartstore-url-notice" className="smartstore-notice" role="status"><strong><span aria-hidden="true">⚠️ </span>{storePlatformLabel(url)} · 콘텐츠 분석 대부분 제한</strong><p>{SMARTSTORE_NOTICE}</p><p>주소 입력 예: {storePlatformLabel(url)==='브랜드스토어'?'brand.naver.com/dongwon':'smartstore.naver.com/wodkq'} · 상품 주소도 분석 범위는 동일하게 제한됩니다.</p></aside>}
    {showOptions&&!smartstore&&<details className="scanner-advanced">
      <summary className="scanner-option-heading"><span>GEO 고객 질문 직접 입력 <small>(선택)</small></span></summary>
      <div className="scanner-option-body">
        <label htmlFor="geo-questions">한 줄에 질문 하나씩 최대 5개까지 입력하세요. 비워두면 사이트에 맞춰 생성합니다.</label>
        <textarea id="geo-questions" value={questions} onChange={e=>setQuestions(e.target.value)} disabled={loading} rows={4} maxLength={1254} className="w-full rounded-xl border p-3" placeholder="고객이 실제 상담에서 물어보는 질문을 입력하세요."/>
      </div>
    </details>}
    {message && <p role="alert" className="px-4 py-2 text-left text-sm text-red-700">{message}</p>}
  </form>;
}
