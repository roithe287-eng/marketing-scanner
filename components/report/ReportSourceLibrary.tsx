'use client';
import {safeHttpUrl} from '@/lib/citationMeasurement';
import {groupLocations} from '@/lib/reportContent';
import React,{useId,useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildSourceLibrary,type SourceGroup,type SourceLibrary} from '@/lib/reportContent';
import {useReportLocator} from './ReportJumpLink';
import {RoleLabel} from './ReportRole';
import ReportChoice from './ReportChoice';

const kindLabel:Record<string,string>={title:'검색 제목',description:'검색 설명',heading:'제목',text:'본문',cta:'링크·버튼',image:'이미지 설명',form:'입력 양식'};
const linkLabel={page:'분석한 페이지',action:'상담·신청',internal:'사이트 내 안내',external:'외부 사이트'};
function inView(g:SourceGroup,view:string){
 if(view==='all')return true;
 if(view==='metadata')return g.kinds.some(k=>['title','description'].includes(k));
 if(view==='content')return !g.chrome&&g.kinds.some(k=>['text','heading'].includes(k));
 return view==='controls'&&g.kinds.some(k=>['cta','form'].includes(k));
}
function RangeLabel({page,total,unit}:{page:number;total:number;unit:string}){
 const start=page*8+1;
 return <span aria-live="polite">{total ? `${unit} ${start}–${Math.min(start+7,total)} / 전체 ${total}개` : `${unit} 0개`}</span>;
}
export default function ReportSourceLibrary({report,sources}:{report:MarketingReport;sources?:SourceLibrary}){
 const choiceId=useId();
 const library=useMemo(()=>sources??buildSourceLibrary(report),[report,sources]);
 const [view,setView]=useState('content'),[query,setQuery]=useState(''),[selected,setSelected]=useState(''),[page,setPage]=useState(0),[message,setMessage]=useState(''),[fallback,setFallback]=useState(''),[linkScope,setLinkScope]=useState<string[]>([]);
 const filtered=library.groups.filter(g=>inView(g,view)&&g.text.toLowerCase().includes(query.trim().toLowerCase()));
 const pages=Math.max(1,Math.ceil(filtered.length/8)),current=Math.min(page,pages-1),shown=filtered.slice(current*8,current*8+8),focus=shown.find(g=>g.id===selected)||shown[0];
 const links=library.links.filter(l=>(!linkScope.length||linkScope.includes(l.id))&&[l.url,...l.labels,linkLabel[l.category],...(l.references||[]).map(r=>r.heading+' '+r.text)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const linkPages=Math.max(1,Math.ceil(links.length/8)),linkCurrent=Math.min(page,linkPages-1),shownLinks=links.slice(linkCurrent*8,linkCurrent*8+8);
 function chooseGroup(id:string){
   setSelected(id);
   setMessage('');
   setFallback('');
 }
 function resetSearch(){choose(view==='links'?'links':'all');setQuery('');}
 const duplicates=library.groups.reduce((n,g)=>n+g.occurrences-1,0);
 function choose(next:string){setView(next);setLinkScope([]);setPage(0);setSelected('');setMessage('');setFallback('');}
 useReportLocator('report-site-guide',id=>{
  if(!id.startsWith('report-source-'))return false;
  const index=library.groups.findIndex(group=>`report-source-${group.id}`===id);
  if(index<0)return false;
  choose('all');setQuery('');setPage(Math.floor(index/8));setSelected(library.groups[index].id);
  return true;
 });
 async function copy(group:SourceGroup){try{await navigator.clipboard.writeText(group.text);setMessage('원문을 복사했습니다.');setFallback('');}catch{setMessage('원문을 선택해 복사하세요.');setFallback(group.text);}}
 return <section className="report-card source-library" id="report-site-guide" aria-label="원문과 링크 모음">
  <header className="report-card-heading"><h3>원문과 링크, 한곳에서</h3><p className="report-note">본문·검색 설정·버튼 중 하나를 고르세요. 문구를 선택하면 원문과 수집 위치가 열립니다.</p></header>
  <div className="source-library-stats"><span><b>{library.groups.length}</b>개 고유 문구</span><span><b>{duplicates}</b>건 중복 정리</span><span><b>{library.links.length}</b>개 이동 주소</span></div>
  <div className="source-library-toolbar"><div role="group" aria-label="찾을 원문 유형">{[['content','본문·제목'],['metadata','검색 설정'],['controls','버튼·양식'],['all','전체 원문'],['links','링크 모음']].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>choose(id)}>{label} <small>{id==='links'?library.links.length:library.groups.filter(g=>inView(g,id)).length}</small></button>)}</div><label className="source-search-label"><span>{view==='links'?'링크 검색':'원문 검색'}</span><input type="search" placeholder={view==='links'?'링크 이름이나 주소 입력':'찾을 문구 입력'} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);setSelected('');setMessage('');setFallback('');}}/></label></div>
  {view==='links'?<div className="source-links-directory">{linkScope.length>0&&<button type="button" className="report-secondary-button" onClick={()=>{setLinkScope([]);setQuery('');setPage(0);}}>연결 주소 필터 해제 · 모든 링크 보기</button>}{(['page','action','internal','external'] as const).map(category=>{const rows=shownLinks.filter(l=>l.category===category);return rows.length>0&&<section key={category}><h4>{linkLabel[category]} <span>이 목록 {rows.length}개</span></h4>{rows.map(l=><article key={l.id}><span className="source-id">{l.id}</span><div><strong>{(l.labels[0]||linkLabel[category]).slice(0,80)}{(l.labels[0]?.length||0)>80?'…':''}</strong><small>{l.url}</small>{l.labels.length>1&&<p>{l.labels.slice(1,4).map(label=>label.length>60?label.slice(0,60)+'…':label).join(' · ')}{l.labels.length>4?` 외 ${l.labels.length-4}개 문구`:''}</p>}</div><a href={l.url} target="_blank" rel="noopener noreferrer" aria-label={`${l.labels[0]||linkLabel[category]} 열기`}>열기 ↗</a>{l.references?.length&&<details className="source-references"><summary className="simple-report-summary"><span>참고 자료 {l.references.length}개</span></summary>{l.references.map(r=><div key={r.heading+' '+r.text}><strong>{r.heading}</strong><p>{r.text}</p></div>)}</details>}</article>)}</section>;})}{!links.length&&<p className="report-empty">{library.links.length?<>조건에 맞는 주소가 없습니다. <button type="button" className="report-secondary-button" onClick={resetSearch}>전체 링크 보기</button></>:'저장된 이동 주소가 없습니다.'}</p>}<nav className="source-pagination" aria-label="링크 목록 페이지">{linkPages>1&&<button type="button" disabled={linkCurrent===0} onClick={()=>setPage(linkCurrent-1)}>이전</button>}<RangeLabel page={linkCurrent} total={links.length} unit="주소"/>{linkPages>1&&<button type="button" disabled={linkCurrent+1>=linkPages} onClick={()=>setPage(linkCurrent+1)}>다음</button>}</nav><p className="report-note">버튼이나 메뉴가 연결되는 주소입니다. 문구가 나온 위치는 원문을 선택하면 볼 수 있습니다.</p></div>:
   <><div className="source-browser">
   {shown.length>0&&focus&&<label className="source-mobile-choice" htmlFor={choiceId}>원문 선택
     <ReportChoice id={choiceId} value={focus.id} onSelect={chooseGroup} choices={shown.map((group,index)=>({
       value:group.id,label:(current*8+index+1)+'. '+group.text
     }))}/>
   </label>}
   <div className="source-browser-list" data-has-choices={shown.length>0||undefined} role="group" aria-label="원문 선택">{shown.map(g=><button type="button" key={g.id} aria-pressed={focus?.id===g.id} onClick={()=>chooseGroup(g.id)}><span>{g.kinds.map(k=>kindLabel[k]).join(' · ')}{g.occurrences>1&&<b>총 {g.occurrences}회 수집</b>}</span><strong>{g.text}</strong></button>)}{!shown.length&&<p className="report-empty">{library.groups.length?<>조건에 맞는 문구가 없습니다. <button type="button" className="report-secondary-button" onClick={resetSearch}>전체 원문 보기</button></>:'저장된 문구가 없습니다.'}</p>}</div>
   {focus&&<article id={`report-source-${focus.id}`} tabIndex={-1} className="source-browser-detail" aria-label="선택한 원문"><RoleLabel role="current" label={focus.kinds.map(k=>kindLabel[k]).join(' · ')}/><blockquote>{focus.text}</blockquote>
      {groupLocations(focus).length>0&&<div className="source-detail-actions">{groupLocations(focus).map((href,index,rows)=><a key={href} href={href} target="_blank" rel="noopener noreferrer" className="report-secondary-button">{rows.length>1?`원문 위치 ${index+1} / ${rows.length}`:'원문 위치 보기'} ↗</a>)}</div>}<small className="source-capture-url">수집 위치 {safeHttpUrl(focus.sourceUrl)?<a href={safeHttpUrl(focus.sourceUrl)!} target="_blank" rel="noopener noreferrer">{focus.sourceUrl} ↗</a>:focus.sourceUrl}</small>{focus.truncated&&<p className="report-note">저장한 내용은 긴 원문의 일부입니다. 수집 위치 링크에서 전체 문장을 확인하세요.</p>}<div className="source-detail-actions"><button type="button" className="report-secondary-button" onClick={()=>copy(focus)}>원문 복사</button>{focus.linkIds.length>0&&<button type="button" className="report-secondary-button" onClick={()=>{choose('links');setQuery('');setLinkScope(focus.linkIds);}}>연결 주소 {focus.linkIds.length}개 보기</button>}</div>{message&&<p role="status">{message}</p>}{fallback&&<textarea readOnly aria-label="선택해서 복사할 원문" onFocus={event=>event.currentTarget.select()} value={fallback} rows={4}/>}</article>}</div>
   <nav className="source-pagination" aria-label="원문 목록 페이지">{pages>1&&<button type="button" disabled={current===0} onClick={()=>{setPage(current-1);setSelected('');setMessage('');setFallback('');}}>이전</button>}<RangeLabel page={current} total={filtered.length} unit="문구"/>{pages>1&&<button type="button" disabled={current+1>=pages} onClick={()=>{setPage(current+1);setSelected('');setMessage('');setFallback('');}}>다음</button>}</nav></>}
 </section>;
}
