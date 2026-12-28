'use client';

import ReadingText from './ReadingText';
import HeadlineReview from './HeadlineReview';
import {gates,states} from '@/lib/studio';
import ScoreExplorer from './ScoreExplorer';
import ScannerIcon from './ScannerIcon';
import React, {useId, useEffect, useMemo, useRef, useState} from 'react';
import {changedText} from '@/lib/reportExecution';
import { comparisonGroups } from '@/lib/diagnosisComparison';
import { requestJson } from '@/lib/client/request';
import type { MarketingReport } from '@/lib/reportSchema';
import { retentionTime } from '@/lib/reportRetention';
import { compareSnapshot, pageIdentity, type ChangeChoice, type PreviousSnapshot } from '@/lib/reportChanges';

function changesRequest<T>(body:object, signal:AbortSignal) {
  return requestJson<T>('/api/report-changes', {
    method:'POST', cache:'no-store', credentials:'same-origin', signal,
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body),
  }, 26000);
}
function time(stamp: string) {
  return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(stamp));
}
const status = {pass:'통과', warning:'보완', fail:'미통과', review:'확인 필요', not_applicable:'해당 없음'};

function ObservedCopy({value,other,highlight}:{value:string;other:string;highlight:boolean}){
  // Preserve long sources intact without constructing a large edit matrix.
  const parts=useMemo(()=>highlight&&value.length+other.length<4000?changedText(other,value):[],[highlight,value,other]);
  if(!value)return <p>수집되지 않음</p>;
  return <p>{parts.length?parts.map((part,i)=>part.changed?<mark key={i}>{part.text}</mark>:part.text):value}</p>;
}

function ChangeSummary({report,snapshot,canRead}: {canRead?:boolean;report:MarketingReport; snapshot:PreviousSnapshot}) {
  const diff = useMemo(() => compareSnapshot(report,snapshot), [report,snapshot]);
  const [filter,setFilter]=useState('전체');
  const [axis,setAxis]=useState<number>();
  const id=useId();
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const node=ref.current;
    if (!node) return;
    node.focus({preventScroll:true});
    if (node.getBoundingClientRect().top>window.innerHeight*.5)
      node.scrollIntoView({block:'start',behavior:'instant'});
  },[]);
  if (!diff) return <p role="alert">두 결과의 주소나 수집 시각을 확인할 수 없습니다. 이전 진단을 다시 선택해 주세요.</p>;
  const index=axis??diff.axes.reduce((best,v,i,axes)=>Math.abs(v.delta)>Math.abs(axes[best].delta)?i:best,0);
  const current=diff.axes[index];
  const evidence=report.evidenceReview?.axes.find(item=>item.key===current?.key);
  const fields=diff.fields.filter(row=>filter==='전체'||row.state===filter);
  return <div className="msc-diff" tabIndex={-1} ref={ref} role="region" aria-label="이전 진단과 비교 결과">
    <div className="msc-dates">
      <span>이전 <b>{time(snapshot.baseline.capturedAt!)}</b></span>
      <span>현재 <b>{time(report.pageEvidence!.capturedAt)}</b></span>
    </div>
    <div className="studio-checks">
      <h4>이전 시안의 문구가 반영됐나요?</h4>
      <p>같은 진단 방식일 때 현재 수집한 HTML과 대조합니다. 실제 노출과 클릭은 직접 확인해 주세요.</p>
      {diff.applied.map(row=><div key={row.label}><strong>{row.label} · {row.state}</strong><p>{row.proposal||'이전 제안 없음'}</p></div>)}
      <HeadlineReview canRead={canRead} key={snapshot.baseline.reportId+report.pageEvidence!.capturedAt} url={report.pageEvidence!.finalUrl}
        before={snapshot.fields['대표 제목']} proposal={snapshot.proposed?.hero||''} after={report.pageEvidence!.h1.join('\n')} matched={diff.methodMatched}/>
      {!!snapshot.events?.length&&<details><summary>이전 결과의 직접 검수 이력 · {snapshot.events.length}건</summary>
        {snapshot.events.map((row,i)=><p key={i}>{time(new Date(row.at).toISOString())} · {gates[row.gate]} · {states[row.state]}</p>)}</details>}
    </div>
    {current?<div className="msc-assessment">
      <h4>8개 영역의 AI 참고 평가</h4>
      <p className="msb-hint">같은 기준으로 분석한 두 결과입니다. 점수 변화는 실제 방문이나 전환 성과와 다를 수 있습니다.</p>
      <ScoreExplorer values={diff.axes.map(a=>a.after)} previous={diff.axes.map(a=>a.before)} active={index}
        onSelect={setAxis} detailId={id}/>
      <div className="msc-reading" id={id} aria-live="polite" aria-atomic="true">
        <div><strong>{current.label}</strong>
          <span>{current.before}점 <ScannerIcon name="arrow" size={16}/> {current.after}점</span>
          <b data-delta={Math.sign(current.delta)}>{current.delta?Math.abs(current.delta)+'점 '+(current.delta>0?'상승':'하락'):'변동 없음'}</b>
        </div>
        <p>{evidence?.status==='unmeasured'?'직접 확인이 필요합니다. ':''}{evidence?.nextStep||current.action}</p>
      </div>
    </div>:<p className="msb-hint msc-hold">두 결과의 진단 기준이나 HTML 판정 기록이 일치하지 않아 점수 비교를 보류했습니다.</p>}
    <h4>페이지에서 수집한 문구</h4>
    <p className="msb-hint">수집하지 못한 문구는 실제 화면에서 확인하세요. 검색 순위와 전환 성과는 별도로 점검해야 합니다.</p>
    <div className="msc-filters" role="group" aria-label="문구 비교 필터">
      {['전체','문구 변경','확인 필요','동일'].map(label=>{
        const count=diff.fields.filter(f=>label==='전체'||f.state===label).length;
        return <button key={label} type="button" className="msb-btn" aria-pressed={filter===label} disabled={count===0}
          onClick={()=>setFilter(label)}>{label} <b>{count}</b></button>;
      })}
    </div>
    <div className="msc-fields">
      {fields.map(field=><div key={field.label} className="msc-pair">
        <div><strong>{field.label}</strong><span data-state={field.state}>{field.state}</span></div>
        <div><b>이전</b><ObservedCopy value={field.before} other={field.after} highlight={field.state==='문구 변경'}/></div>
        <div><b>현재</b><ObservedCopy value={field.after} other={field.before} highlight={field.state==='문구 변경'}/></div>
      </div>)}
    </div>
    {diff.screen.length>0&&<section aria-label="화면과 기능의 변화" className="screen-change">
      <h4>화면·기능 보완 내역</h4>
      <p>양쪽 원문에서 비교할 수 있는 항목만 표시합니다. 실제 기기에서의 동작까지 확인한 결과는 아닙니다.</p>
      <div className="msc-groups">{([['resolved','보완 해소'],['kept','보완 유지'],['new','새로 발견']] as const).map(([id,label])=>{
        const rows=diff.screen.filter(v=>v.group===id);
        return rows.length>0?<details key={id} data-group={id}>
          <summary><span>{label}</span><strong>{rows.length}건</strong></summary>
          <ul>{rows.map(v=><li key={v.id}><strong>{v.title}</strong><p><ReadingText mode="step">{v.action}</ReadingText></p></li>)}</ul>
        </details>:<div key={id}><span>{label}</span><strong>0건</strong></div>;
      })}</div>
    </section>}
    <h4>점검 항목의 변화</h4>
    {!diff.methodMatched && <p className="msb-hint">진단 기준이 다르거나 기록이 없어 기본 체크리스트와 핵심 이슈의 판정을 보류했습니다.</p>}
    <div className="msc-groups">
      {comparisonGroups.map(group=>{
        const items=diff.items.filter(i=>i.group===group.id);
        const heading=<><span>{group.label}</span><strong>{items.length}건</strong></>;
        return items.length ? <details key={group.id} data-group={group.id}>
          <summary>{heading}</summary>
          <ul>{items.map(item=><li key={item.key}>
            <strong>{item.label}</strong>
            <p>{item.before ? status[item.before.status] : '관측 없음'} → {item.after ? status[item.after.status] : '관측 없음'}</p>
            <small>{item.reason || (item.after || item.before)?.source}</small>
          </li>)}</ul>
        </details> : <div key={group.id}>{heading}</div>;
      })}
    </div>
    <p className="msb-hint">건수가 있는 항목을 누르면 내역이 열립니다. 두 번 모두 통과한 항목은 제외했습니다.</p>
  </div>;
}

export default function ReportChanges({report, network, pending, saved, onSave, canRead}:{
  canRead?:boolean;
  report:MarketingReport; network:boolean; pending:boolean; saved?:number; onSave:(expiresAt:number,id:string)=>void;
}) {
  const target = useMemo(()=>pageIdentity(report),[report]);
  const url = target?.url, finalUrl = target?.finalUrl, capturedAt = target?.capturedAt;
  const [choices,setChoices] = useState<ChangeChoice[]>([]);
  const [choice,setChoice] = useState('');
  const [previous,setPrevious] = useState<PreviousSnapshot>();
  const [error,setError] = useState('');
  const [revision,setRevision] = useState(0);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState<'save'|'compare'>();
  const controller = useRef<AbortController|null>(null);
  useEffect(()=>{
    if (!url || !finalUrl || !capturedAt) return;
    const active = new AbortController();
    setLoading(true); setError(''); setPrevious(undefined); setChoices([]); setChoice('');
    const load=setTimeout(()=>changesRequest<{choices:ChangeChoice[]}>({action:'list',page:{url,finalUrl,capturedAt}},active.signal)
      .then(({choices:rows})=>{
        if (active.signal.aborted) return;
        const valid = rows.filter(row=>row.expiresAt > Date.now());
        setChoices(valid); setChoice(valid[0]?.id || '');
      })
      .catch(err=>{if (!active.signal.aborted) setError(err.message);})
      .finally(()=>{if (!active.signal.aborted) setLoading(false);}), 60);
    return ()=>{clearTimeout(load);active.abort();controller.current?.abort();controller.current=null;};
  },[url, finalUrl, capturedAt, revision]);
  useEffect(()=>{
    if (!choices.length && !previous) return;
    const check = () => {
      const now=Date.now();
      if ((previous && previous.expiresAt<=now) || choices.some(row=>row.id===choice && row.expiresAt<=now)) {
        setPrevious(undefined); setChoice(''); setError('선택한 이전 진단의 보관 기한이 지났습니다.');
      }
      if (choices.some(row=>row.expiresAt<=now)) setChoices(rows=>rows.filter(row=>row.expiresAt>now));
    };
    const until = Math.min(previous?.expiresAt ?? Infinity,...choices.map(row=>row.expiresAt));
    const timer = setTimeout(check,Math.max(0,Math.min(until-Date.now()+10, 2147483647)));
    window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);
    return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check);};
  },[choice, choices, previous]);

  async function submit(action:'save'|'compare') {
    if (!target || controller.current || (action==='compare' && !choice)) return;
    const active = new AbortController();
    controller.current=active; setBusy(action); setError('');
    try {
      if (action==='save') {
        const data=await changesRequest<{expiresAt:number;id:string}>({action,report,receipt:true},active.signal);
        if (!active.signal.aborted) onSave(data.expiresAt,data.id);
      } else {
        setPrevious(undefined);
        const old=await changesRequest<PreviousSnapshot>({action,page:target,id:choice},active.signal);
        if (active.signal.aborted) return;
        if (old.baseline.reportId !== choice || !compareSnapshot(report,old)) {
          setError('이전 진단을 비교할 수 없습니다. 보관 기간과 수집 시각을 확인해 주세요.');
        } else setPrevious(old);
      }
    } catch(error) { if (!active.signal.aborted) setError((error as Error).message); }
    finally {if (active === controller.current) { controller.current=null; setBusy(undefined); }}
  }

  if (!target) return <p className="msb-hint">수집 시각과 최종 주소가 모두 기록된 결과에서 비교할 수 있습니다.</p>;
  const expiry = saved || report.sharedRetention?.expiresAt;
  return <div className="msc-panel">
    <div className="msc-save">
      <div>
        <strong className="msc-save-label"><ScannerIcon name="storage"/>{expiry ? '보관 중인 결과입니다' : '수정 전이라면 이 결과를 보관하세요'}</strong>
        <p>{expiry ? '열람 종료 · ' + retentionTime(expiry) : '외부 공유 링크를 만들지 않고 최대 7일간 보관합니다.'}</p>
        {saved && <p role="status">비교용 보관을 완료했습니다. 공유 링크는 별도로 발급해야 합니다.</p>}
        {network && <p>현재 등록된 네트워크의 보관함을 함께 사용합니다.</p>}
      </div>
      {expiry ? <a className="msb-btn" href="/account">보관함 열기 <ScannerIcon name="arrow" size={16}/></a> :
        <button className="msb-btn" type="button" disabled={!!busy || pending || loading} onClick={()=>submit('save')}>
          {pending ? '분석 마무리 중' : busy==='save' ? '보관 중…' : '비교용으로 보관'}
        </button>}
    </div>
    <div className="msc-select" aria-busy={loading || busy==='compare'}>
      {choices.length ? <>
        <label>이전 수집 시각 · 한국시간
          <select value={choice} disabled={!!busy} onChange={e=>{setChoice(e.target.value);setPrevious(undefined);setError('');}}>
            {!choice && <option value="">이전 진단 선택</option>}
            {choices.map(row=><option value={row.id} key={row.id}>{time(row.capturedAt)}</option>)}
          </select>
        </label>
        <button type="button" className="msb-btn is-primary" disabled={!choice || !!busy} onClick={()=>submit('compare')}><ScannerIcon name="compare" size={17}/>
          {busy==='compare'?'비교 중…':'변경 내용 보기'}
        </button>
      </> : <div role="status">
        {loading ? '이전 진단을 확인하고 있습니다.' : !error && <>
          <strong>같은 페이지의 이전 진단이 없습니다.</strong>
          <p>수정 후 보관 기간 안에 같은 주소로 다시 진단하면 여기에서 비교할 수 있습니다.</p>
        </>}
      </div>}
      {!loading && <button type="button" className="msb-btn" disabled={!!busy} onClick={()=>setRevision(v=>v+1)}><ScannerIcon name="reset" size={16}/>목록 새로고침</button>}
    </div>
    {error && <p role="alert" className="msc-error">{error}</p>}
    <p className="msb-hint">최근 보관 결과 50개 중 입력 주소와 최종 주소가 같고 먼저 수집된 결과만 표시합니다. 보관과 비교는 진단 횟수를 사용하지 않습니다. 새 진단은 기존 이용 조건이 적용됩니다.</p>
    {previous && <ChangeSummary canRead={canRead} report={report} snapshot={previous}/>}
  </div>;
}
