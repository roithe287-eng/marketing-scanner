'use client';
import React,{useState} from 'react';
import {verifyHeadline} from '@/lib/reportChanges';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import ReadImage from './ReadImage';
import ReviewCopy from './ReviewCopy';

export default function HeadlineReview({url,before,proposal,after,matched,canRead}:{
  canRead?:boolean;
  url:string;before:string;proposal:string;after:string;matched:boolean
}){
  const [screen,setScreen]=useState('');
  const [blocked,setBlocked]=useState(false);
  const href=safeHttpUrl(url);
  if(!href||!proposal)return null;
  const html=verifyHeadline(before,proposal,after,matched);
  const live=blocked?'접근 실패 · 판정 보류':!screen.trim()?'확인 전':verifyHeadline(before,proposal,screen,matched);
  const disagreement=!blocked&&screen.trim()&&html!=='판정 보류'&&live!=='판정 보류'&&
    screen.normalize('NFKC').trim().replace(/\s+/g,' ')!==after.normalize('NFKC').trim().replace(/\s+/g,' ');
  const record=['대표 제목 재검수 · '+href,'원래 H1 · '+(before||'미확인'),'제안 · '+proposal,
    '수집 HTML · '+html+' / '+(after||'미확인'),'실제 화면 직접 확인 · '+live+(blocked||!screen?'':' / '+screen)];
  return <details className="ms-review" data-hide-on-export>
    <summary>대표 제목 재검수 · HTML {html}</summary>
    <p>원래 H1 · {before||'미확인'}</p><p>제안 · {proposal}</p><p>수집 HTML · {after||'미확인'}</p>
    <p><a target="_blank" rel="noopener noreferrer" href={href}>수정한 페이지 열기 ↗</a></p>
    {canRead&&<ReadImage purpose="headline" onRead={text=>{setScreen(text);setBlocked(false);}}/>}
    <p className="ms-sub">이미지에서 읽은 제목만으로는 HTML의 H1 태그를 확인할 수 없습니다.</p>
    <label>실제 화면에서 확인한 H1
      <textarea rows={2} maxLength={1000} autoComplete="off" disabled={blocked} value={screen} onChange={e=>setScreen(e.target.value)} placeholder="화면에 보이는 제목을 붙여 넣으세요. 여러 개면 한 줄에 하나씩 입력하세요."/>
    </label>
    <label><input type="checkbox" checked={blocked} onChange={e=>{setBlocked(e.target.checked);setScreen('');}}/>페이지 접근 실패</label>
    <div className="ms-result" role="status">HTML · {html}<br/>실제 화면 · {live}
      {disagreement&&<p>두 문구가 다릅니다. 화면 로딩 후 제목이 바뀌는지 확인하세요.</p>}</div>
    <p className="ms-sub">제목이 여러 개이거나 자료가 불충분하면 판정을 보류합니다. 이 화면에서만 대조하며 AI 인용 여부는 별도로 측정합니다.</p>
    <ReviewCopy key={record.join('\n')} value={record.join('\n')} label="검수 내역 복사"/>
  </details>;
}
