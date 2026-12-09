'use client';
import React,{useMemo,useState} from 'react';
import type {MarketingReport} from '@/lib/reportSchema';
import {buildSourceLibrary,buildContentFacets,type ContentFacetId,type SourceLibrary} from '@/lib/reportContent';
import ReadingDisclosure from '../ReadingDisclosure';
import DiagnosisIcon from './DiagnosisIcon';
import {RoleBox,RoleLabel} from './ReportRole';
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

export default function SiteContentOverview({report,sources}:{report:MarketingReport;sources?:SourceLibrary}){
 const library=useMemo(()=>sources??buildSourceLibrary(report),[report,sources]);
 const facets=useMemo(()=>buildContentFacets(library),[library]);
 const [selected,setSelected]=useState<ContentFacetId>(()=>facets.find(f=>f.count)?.id||'offer');
 const active=facets.find(f=>f.id===selected)!;
 const example=examples[active.id];
 const label=report.sitePurpose?.kind==='commerce'?'상품':report.sitePurpose?.kind==='content'?'콘텐츠':report.sitePurpose?.kind==='organization'?'사업':'서비스';
 const quote=(e:typeof active.evidence[number])=><blockquote key={e.id}><span>{e.kinds.includes('description')?'검색 설명':e.kinds.includes('title')?'검색 제목':e.heading||'홈페이지 본문'}</span><p>{e.excerpt}</p>{(e.truncated||e.excerpted)&&<small>{e.truncated?'일부만 수집했습니다. 전체 문장은 실제 페이지에서 확인하세요.':'일부만 표시했습니다. 원문 모음에서 저장된 문장을 읽을 수 있습니다.'}</small>}<ReportJumpLink id={`report-source-${e.id}`}>이 문구의 수집 원문 보기</ReportJumpLink></blockquote>;
 return <section className="report-card site-content-overview" id="report-content-evidence" aria-label="홈페이지 내용과 진단 이유">
  <p className="report-note facet-intro">{label} 항목을 고르면 홈페이지의 어떤 문구를 근거로 삼았는지 볼 수 있습니다.</p>
  <div className="content-facet-tabs" role="group" aria-label="확인할 홈페이지 내용">{facets.map(f=><button type="button" key={f.id} aria-pressed={selected===f.id} onClick={()=>setSelected(f.id)}><DiagnosisIcon axis={f.icon}/><strong>{f.id==='offer'&&report.sitePurpose?.kind==='commerce'?'상품·주제':f.label}</strong><small>{f.count?`관련 문구 ${f.count}개`:'수집 문구 0개'}</small></button>)}</div>
  <div className="content-evidence-heading"><h4>{active.question}</h4></div>
  <p className="content-action-lead">{active.action}</p>
  <ReadingDisclosure key={active.id} title={`현재 홈페이지 문구와 진단 근거 · ${active.evidence.length}개`} className="content-reading">
  <div className="content-evidence-layout"><div className="content-evidence-quotes"><RoleLabel role="current" label="현재 홈페이지 문구" kicker="원문"/>{active.evidence.length?<>{quote(active.evidence[0])}{active.evidence.length>1&&<details className="source-extra-quotes"><summary className="simple-report-summary"><span>추가 근거 {active.evidence.length-1}개</span></summary>{active.evidence.slice(1).map(quote)}</details>}</>:<p className="report-empty">수집한 페이지에서 이 항목의 근거를 찾지 못했습니다. 홈페이지에서 확인하세요.</p>}</div>
   <div className="content-evidence-reason"><RoleBox role="review" label="이 문구를 고른 이유"><p>{active.why}</p></RoleBox></div></div>
  </ReadingDisclosure>
  <PagePatternGrid patterns={example.patterns} label={`이렇게 배치하세요 · ${example.where}`}/>
  <footer className="content-evidence-footer"><ReportJumpLink id="report-site-guide">전체 원문·링크 확인</ReportJumpLink><CopyWork key={active.id} label={`${active.label} 근거·수정안 복사`} text={()=>[active.label,...active.evidence.map(e=>`원문: ${e.text}`),`해석: ${active.why}`,`수정: ${active.action}`].join('\n\n')}/></footer>
  <p className="report-note content-evidence-scope">후기·경력·수상은 홈페이지에 적힌 내용입니다. 외부에서 검증한 결과는 아닙니다.</p>
 </section>;
}
