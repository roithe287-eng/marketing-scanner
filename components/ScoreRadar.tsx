"use client";
import ReadingText from './report/ReadingText';
import ReportJumpLink,{revealReportTarget} from './report/ReportJumpLink';
import type {ExecutionPlan} from '@/lib/reportExecution';
import React,{useId,useState,type CSSProperties} from 'react';
import DiagnosisIcon from './report/DiagnosisIcon';
import DiagnosisRadarGraphic from './DiagnosisRadarGraphic';
import type {MarketingReport} from '@/lib/reportSchema';
import {diagnosisScores,scoreGrade} from '@/lib/diagnosisVisuals';
import type {EvidenceReview} from '@/lib/evidenceReview';

export default function ScoreRadar({diagnosis,plan,review,featured=false,siteName}:{diagnosis:MarketingReport['diagnosis'];plan?:ExecutionPlan;review?:EvidenceReview;featured?:boolean;siteName?:string}) {
  const unmeasured=!!review&&review.assessed===0;
  const scores=diagnosisScores(diagnosis),ordered=[...scores].sort((a,b)=>a.score-b.score);
  const [selected,setSelected]=useState<string>(ordered[0].key);
  const current=scores.find(s=>s.key===selected)||ordered[0];
  const selectedIndex=scores.findIndex(s=>s.key===current.key);
  const detailId=useId();
  const currentReview=review?.axes.find(axis=>axis.key===current.key);
  const patterns:Record<string,RegExp>={firstView:/첫|제목|헤드라인/,cta:/CTA|버튼|문의/,copywriting:/카피|문구|본문|중복/,trust:/신뢰|후기|사례|인증/,conversionFlow:/전환|폼|문의/,adLanding:/랜딩|광고|CTA/,mobileUx:/모바일|속도|성능/,seo:/SEO|검색|메타|title/i};
  const task=plan?.tasks.find(t=>patterns[current.key]?.test(t.title));
  const target=unmeasured&&featured?'report-view-search-scope':task?.anchor||(['seo','mobileUx'].includes(current.key)?'report-growth-plan':'report-page-edits');
  const selectAndShow=(key:string)=>{setSelected(key);revealReportTarget(detailId);};
  return <section className={`report-card report-radar${featured?' report-radar-featured':''}`} aria-label="8개 영역 진단 인포그래픽">
    <div className="report-card-heading">
      <p className="report-eyebrow">{unmeasured?'평가 보류':'AI 참고 평가'}</p>
      <h3>{featured?'8개 영역 진단':'강점과 빈틈, 다음 행동까지'}</h3>
      {featured&&siteName&&<p className="report-radar-site">{siteName}</p>}
      <p className="report-note">{unmeasured?'원문 부족으로 점수와 등급을 보류했습니다. 미측정은 낮은 점수를 뜻하지 않습니다.':'수집 문서 기준입니다. 실제 전환율과 모바일 동작은 별도로 확인하세요.'}</p>
    </div>
    <div className="report-radar-layout">
      <div className="report-radar-chart">
        <DiagnosisRadarGraphic scores={scores.map(s=>s.score)} selected={selectedIndex} reference unmeasured={unmeasured} controlsId={detailId} onAxisSelect={index=>setSelected(scores[index].key)}/>
        <p className="report-note">{unmeasured?'영역을 선택해 점검 방법을 확인하세요.':'중앙은 평균 점수입니다. 영역을 눌러 개선 방법을 보세요.'}</p>
      </div>
    <div className="report-axis-grid" role="group" aria-label="진단 영역 선택">{scores.map(s=><button type="button" key={s.key} aria-pressed={current.key===s.key} aria-controls={detailId} onClick={()=>setSelected(s.key)} className="report-axis" style={{'--axis-color':s.color,'--axis-surface':s.surface} as CSSProperties}>
      <span className="report-axis-icon" aria-hidden="true"><DiagnosisIcon axis={s.key}/></span><span className="report-axis-title">{s.label}</span>
      <span className="report-axis-scoreline"><strong>{unmeasured?'미측정':s.score}{!unmeasured&&<small>/100</small>}</strong><span className="report-axis-grade">{unmeasured?'평가 보류':scoreGrade(s.score)}</span></span>
      {!unmeasured&&<span className="report-meter" aria-hidden="true"><i style={{width:`${s.score}%`,background:s.color}}/></span>}
    </button>)}</div>
      <div className="report-axis-detail" id={detailId} style={{'--axis-color':current.color,'--axis-surface':current.surface} as CSSProperties}>
        <div className="report-axis-detail-heading"><div><h4 aria-live="polite">{current.label} <span className="axis-help">{unmeasured?'확인 방법':'개선 방법'}</span></h4></div><strong className="report-selected-score">{unmeasured?'미측정':current.score}{!unmeasured&&<small>/100</small>}</strong></div>
        {currentReview?.status==='unmeasured'&&<p className="report-radar-scope">실제 화면과 동작은 별도로 확인하세요.</p>}
        <div key={current.key} className="report-guide-enter"><p><ReadingText mode="step">{current.action}</ReadingText></p><div className="report-completion-check"><span>완료 확인</span><p><ReadingText mode="check">{current.check}</ReadingText></p></div></div>
        <ReportJumpLink className="report-next-action" id={target} ariaLabel={task&&!(unmeasured&&featured)?`${task.title} · 작업 상세 보기`:undefined}>{unmeasured&&featured?'수집 범위 보기':task?'관련 작업 보기':'수정안 보기'}</ReportJumpLink>
      </div>
    </div>
    {!featured&&!unmeasured&&<><div className="report-priority-heading"><h4>먼저 검토할 3개 영역</h4><span>점수가 낮은 순서 · 동점은 표시 순서 기준</span></div>
    <ol className="report-priority-trio">{ordered.slice(0,3).map((s,i)=><li key={s.key}><span>{String(i+1).padStart(2,'0')}</span><div><strong>{s.label} · {s.score}점</strong><p><ReadingText mode="step">{s.action}</ReadingText></p></div><button type="button" onClick={()=>selectAndShow(s.key)} aria-controls={detailId} aria-label={`${s.label} 개선 방법 열기`}>개선 방법 열기 →</button></li>)}</ol></>}
  </section>;
}
