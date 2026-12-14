'use client';
import React,{useId,useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildSourceLibrary,buildContentFacets,type ContentFacetId,type SourceLibrary} from '@/lib/reportContent';
import {focusPaths,readingFocus,type ReadingFocus} from '@/lib/reportReadingFocus';
import ReportEmphasis from './ReportEmphasis';
import {SourceSketch} from './ReportVisualSummary';
import type {PageSketchKind} from '@/lib/reportPlainLanguage';
import DiagnosisIcon from './DiagnosisIcon';

import {CopyWork} from './CopyWork';
import ReportJumpLink from './ReportJumpLink';
import {PagePatternGrid} from './PagePatternGuide';
import type {PagePattern} from '@/lib/reportPlainLanguage';

const examples:Record<ContentFacetId,{where:string;patterns:PagePattern[]}>= {
 offer:{where:'첫 화면 → 상품·서비스 소개',patterns:[{kind:'hero',title:'무엇을 제공하나요?',detail:'[상품·서비스명]을 한 문장으로'},{kind:'cost',title:'포함되는 내용',detail:'[제공 범위] / [별도 확인 항목]'},{kind:'action',title:'다음 행동',detail:'내용을 읽은 다음 문의·신청'}]},
 audience:{where:'상품·서비스 소개 → 대상·지역 안내',patterns:[{kind:'hero',title:'이용 대상',detail:'[대상 고객] · [필요한 자격]'},{kind:'cost',title:'이용 지역',detail:'[가능한 지역] / [제외 지역]'}]},
 process:{where:'이용 안내 → 신청 버튼 근처',patterns:[{kind:'action',title:'문의·신청',detail:'어떤 버튼으로 시작하는지'},{kind:'faq',title:'조건 확인',detail:'필요한 정보와 준비사항'},{kind:'flow',title:'이용 시작',detail:'신청 후 진행 순서를 안내'}]},
 conditions:{where:'가격·일정 문구 바로 아래',patterns:[{kind:'cost',title:'비용을 나누기',detail:'[기본 비용] / [별도 비용]'},{kind:'flow',title:'일정 표시',detail:'[시작 기준] → [소요 기간]'},{kind:'faq',title:'조건 함께 쓰기',detail:'[적용 대상] · [변경·제외 조건]'}]},
 proof:{where:'경력·성과·사례를 소개한 문구 옆',patterns:[{kind:'proof',title:'어떤 사례인가요?',detail:'[대상] · [시점] · [진행 내용]'},{kind:'faq',title:'확인할 자료',detail:'해당 주장에 맞는 출처 연결'}]},
 support:{where:'혜택·지원 안내 문구 바로 아래',patterns:[{kind:'cost',title:'지원 범위',detail:'[지원하는 것] / [별도 확인할 것]'},{kind:'flow',title:'지원 기간',detail:'[시작 시점] → [종료 시점]'},{kind:'faq',title:'이용 조건',detail:'[대상] · [신청 방법] · [제외 조건]'}]},
};

const sketches:Record<Exclude<ReadingFocus,'general'>,PageSketchKind[]>={
 shop:['image','cost','flow'],giving:['hero','action','proof'],course:['faq','hero','action'],solution:['hero','cost','flow']
};
const paths:Record<Exclude<ReadingFocus,'general'>,ContentFacetId[][]>={
 shop:[['offer','audience','proof'],['process','conditions'],['support']],
 giving:[['offer','audience'],['process','conditions'],['proof','support']],
 course:[['audience'],['offer','proof','support'],['process','conditions']],
 solution:[['offer','proof'],['audience','conditions'],['process','support']],
};
export default function SiteContentOverview({report,sources,content}:{report:MarketingReport;sources?:SourceLibrary;content?:ReturnType<typeof buildContentFacets>}){
 const library=useMemo(()=>sources??buildSourceLibrary(report),[report,sources]);
 const focus=useMemo(()=>readingFocus(report,library),[report,library]);
 const facets=useMemo(()=>content??buildContentFacets(library,focus),[content,library,focus]);
 const [selected,setSelected]=useState<ContentFacetId>(()=>facets.find(f=>f.count)?.id||'offer');
 const [position,setPosition]=useState(0);
 const id=useId();
 const active=facets.find(f=>f.id===selected)!;
 const example=examples[active.id];
 const e=active.evidence[position]||active.evidence[0];
 const pick=(facet:ContentFacetId)=>{setSelected(facet);setPosition(0);};
 const profile=focus==='general'?undefined:focusPaths[focus];
 const strongest=Math.max(1,...facets.map(f=>f.count));
 const heading=e&&(e.routeOnly?'페이지의 이동 링크':e.kinds.includes('description')?'메타 설명':e.kinds.includes('title')?'페이지 제목':!e.heading||/제목 없는 구역|본문 발췌/.test(e.heading)?'홈페이지 본문':e.heading);
 const clipped=active.count>active.evidence.length;
 const label=focus==='general'?(report.sitePurpose?.kind==='content'?'콘텐츠':report.sitePurpose?.kind==='organization'?'사업':'홈페이지'):profile!.title;
 return <section className="report-card site-content-overview" id="report-content-evidence" aria-label="홈페이지 내용과 진단 이유">
  {profile&&focus!=='general'&&<div className="source-route">
   <strong>{profile.title}<span>점검 순서</span></strong>
   <ol>{profile.stages.map((stage,i)=>{
    const items=paths[focus][i];
    const target=items.find(k=>facets.find(f=>f.id===k)?.count)||items[0];
    return <li key={stage}><button type="button" aria-pressed={items.includes(active.id)} aria-controls={id} onClick={()=>pick(target)}><SourceSketch type={sketches[focus][i]}/><span><b>{i+1}</b>{stage}</span></button></li>;
   })}</ol>
  </div>}
  <p className="report-note facet-intro">항목을 선택하면 관련 원문과 수정 제안을 볼 수 있습니다. <span>막대 길이는 수집한 문구 수를 나타냅니다.</span></p>
  <div className="content-facet-tabs" role="group" aria-label="확인할 홈페이지 내용">{facets.map(f=><button type="button" key={f.id} id={'report-facet-'+f.id} data-report-tab="true" aria-controls={id} aria-pressed={selected===f.id} onClick={()=>pick(f.id)}>
    <DiagnosisIcon axis={f.icon}/><strong>{f.label}</strong>
    <small>{f.count?<><b>{f.count}</b>개</>:'문구 미확인'}</small>
    <span className="source-bar" aria-hidden="true"><i style={{width:(100*f.count/strongest)+'%'}}/></span>
  </button>)}</div>
  <div id={id} className="source-selection">
   <div className="content-evidence-heading"><h4>{active.question}</h4>
    {active.count>0&&<span>{clipped?'관련 문구 '+active.count+'개 중 대표 근거 '+active.evidence.length+'개':'관련 문구 '+active.count+'개'}</span>}
   </div>
   <div className="content-evidence-layout">
    <div className="content-evidence-quotes">
     <div className="source-facet-caption"><strong>수집한 원문</strong>
      {active.evidence.length>1&&<div role="group" aria-label={active.label+' 근거 선택'}>{active.evidence.map((sample,index)=>
       <button key={sample.id} type="button" aria-pressed={sample===e} aria-controls={id+'-quote'} onClick={()=>setPosition(index)}>근거 {index+1}</button>)}</div>}
     </div>
     <div id={id+'-quote'} aria-live="polite" aria-atomic="true">
      {e?<blockquote key={e.id}>
       <span>{heading}</span>
       <p><ReportEmphasis text={e.excerpt} terms={e.highlights}/></p>
       {(e.truncated||e.excerpted)&&<small>{e.truncated?'일부만 수집했습니다. 전체 문장은 실제 페이지에서 확인하세요.':'긴 문구의 일부입니다. 저장한 전체 문구는 원문에서 볼 수 있습니다.'}</small>}
       <ReportJumpLink id={'report-source-'+e.id} ariaLabel={active.label+' 선택한 근거의 수집 원문 보기'}>이 문구의 수집 원문 보기</ReportJumpLink>
      </blockquote>:<p className="report-empty">수집한 페이지에서 이 항목에 해당하는 문구를 찾지 못했습니다. 실제 화면과 연결된 상세 페이지도 확인하세요.</p>}
     </div>
    </div>
    <div className="content-evidence-reason">
     {e&&<div className="source-why"><strong>이 문구를 고른 이유</strong><p><ReportEmphasis text={e.why} terms={e.highlights}/></p></div>}
     <div className="source-action"><strong>{e?'수정 제안':'확인 후 작성할 내용'}</strong><p>{active.action}</p></div>
    </div>
   </div>
  </div>
  {!profile&&<PagePatternGrid patterns={example.patterns} label={'이렇게 배치하세요 · '+example.where}/>}
  <footer className="content-evidence-footer"><ReportJumpLink id="report-site-guide">전체 원문·링크 확인</ReportJumpLink>
    <CopyWork key={active.id+'-'+(e?.id||'empty')} label={active.label+(e?' 근거·수정안 복사':' 확인 사항 복사')} text={()=>[label+' · '+active.label,...(e?['수집 위치  '+e.sourceUrl,'원문  '+e.text,'선정 이유  '+e.why]:[active.why]),'수정 제안  '+active.action].join('\n\n')}/>
  </footer>
  {e&&<p className="report-note content-evidence-scope">홈페이지에서 수집한 문구입니다. 외부에서 검증한 결과는 아닙니다.</p>}
 </section>;
}
