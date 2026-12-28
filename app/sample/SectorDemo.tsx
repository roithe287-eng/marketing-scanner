'use client';

import React, {useEffect, useState} from 'react';
import {ReportExpanded} from '@/components/report/ReportChapter';
import ScannerIcon from '@/components/report/ScannerIcon';
import {profiles, type SampleId} from '@/lib/sampleProfiles';
import type {Sample} from '@/lib/scannerSamples';
import type {PublicAnalysis, SampleTotals} from '@/lib/sampleReport';
import './sector-demo.css';

type Props = {
  sample: Sample;
  analysis: PublicAnalysis;
  step: number;
  mask: number;
  select: (i: number) => void;
  update: (mask: number) => void;
  start: number;
  go: (id: string) => void;
};

// A closed, local preview. Neither a submission nor an upload takes place here.
type Trial = {
  action: string;
  prompt: string;
  options: [string, string][];
  result: string;
  note: string;
};

const trials: Record<SampleId | 'bedding', Trial> = {
  bedding:{
    action:'크기 선택',prompt:'어떤 크기의 이불이 필요한가요?',
    options:[['SS · 150×200cm','59,000원'],['Q · 200×230cm','79,000원']],
    result:'이불 한 장 가격',note:'단품 가격입니다. 베개커버는 별도 구매입니다.',
  },
  clinic: {
    action: '예약', prompt: '초진 날짜를 골라 보세요.',
    options: [['6일 월요일', '오전 10시'], ['7일 화요일', '오후 2시']],
    result: '예약 확정 전 일정', note: '평일 접수는 오후 5시 30분에 마감합니다.',
  },
  food: {
    action: '주문', prompt: '몇 명이 드시나요?',
    options: [['2인분 · 1팩', '21,900원'], ['4인분 · 2팩', '40,800원']],
    result: '결제 예정 금액', note: '냉장 배송비 3,000원을 포함한 금액입니다.',
  },
  beauty: {
    action: '제품 선택', prompt: '보습 크림 용량을 골라 보세요.',
    options: [['휴대용 20mL', '12,000원'], ['기본 50mL', '24,000원']],
    result: '선택한 크림 1개', note: '세안 후 물기를 닦고 적당량을 펴 바릅니다.',
  },
  property: {
    action: '방문 신청', prompt: '방문 희망일을 골라 보세요.',
    options: [['11일 토요일', '오후 1시'], ['12일 일요일', '오전 11시']],
    result: '신청 전 희망 일정', note: '방문 장소는 공사 현장과 다른 모델하우스입니다.',
  },
  education: {
    action: '수강 문의', prompt: '어느 입문반이 궁금하세요?',
    options: [['평일 저녁', '오후 7시'], ['주말 오전', '오전 10시']],
    result: '문의할 수업 일정', note: '2시간 실습에 노트북과 광고 계정이 필요합니다.',
  },
  b2b: {
    action: '견적 문의', prompt: '시제품 1개를 만들 도면을 고르세요.',
    options: [['case.step', '8MB'], ['cover.stl', '5MB']],
    result: '견적 요청 전 도면', note: '20MB 이내의 STEP·STL 파일을 첨부할 수 있습니다.',
  },
};

export function TryNext({site}: {site: SampleId | 'bedding'}) {
  const [choice, choose] = useState<number | null>(null);
  const trial = trials[site];
  const item = choice === null ? null : trial.options[choice];
  return (
    <div className="sd-trial">
      <div className="sd-path" aria-label="수정한 버튼 다음 화면">
        <span>{site==='bedding' ? '크기별 가격' : profiles[site].next}</span>
        <ScannerIcon name="arrow" size={15} />
        <span data-ready={!!item}>{trial.result}</span>
      </div>
      <strong className="sd-prompt">{trial.prompt}</strong>
      <div className="sd-choices" role="group" aria-label={trial.prompt}>
        {trial.options.map(([label, detail], i) => (
          <button type="button" key={label} aria-pressed={choice === i} onClick={() => choose(i)}>
            <b>{label}</b><span>{detail}</span>
          </button>
        ))}
      </div>
      <div className="sd-receipt" data-ready={!!item} role="status">
        <strong key={choice ?? 'initial'}>{item ? item.join(' · ') : trial.note}</strong>
        <span>{item ? trial.note : '실제 접수나 결제 없이 체험할 수 있어요.'}</span>
      </div>
    </div>
  );
}

// Only shorten the inline rendering. The editor retains the full original and
// suggestion, and exports are always derived from the unabridged sources.
export function inlineCopy(value: string) {
  if (Array.from(value).length <= 72 && value.split(/\r\n?|\n/).length <= 3) return value;
  const text = value.replace(/\s+/g, ' ').trim();
  const chars = Array.from(text);
  return chars.length > 72 ? chars.slice(0, 71).join('').trimEnd() + '…' : text;
}

function FullCopy({title, text}: {title: string; text: string}) {
  return (
    <details className="sd-full-copy">
      <summary>{title} 전체 보기</summary>
      <p tabIndex={0} aria-label={title + ' 전체 문구'}>{text}</p>
    </details>
  );
}

export function SectorPhone({mask, step, select, rows, brand, cover, heading, next, action, badges, live=false}:
  Pick<Props, 'mask' | 'step' | 'select'> & {
    rows: {edit: Sample['edits'][number]; slot: number}[];
    brand: React.ReactNode;
    cover: React.ReactNode;
    heading: string;
    next: React.ReactNode;
    action: string;
    badges: [string, string, string];
    live?: boolean;
  }) {
  const [preview, show] = useState(false);
  // Comparing all suggestions is local to this preview, independent of accepted edits.
  const [layer, change] = useState<'before'|'draft'|'after'>(live&&!mask?'before':'draft');
  const shown = layer === 'before' ? 0 : layer === 'after' ? (1 << rows.length)-1 : mask;
  // Paid reports may only have a CTA or introduction. Slots describe the page
  // layout, but selection and acceptance bits always use the compact row index.
  const title = rows.findIndex(row => row.slot === 0);
  useEffect(() => { show(false); if(!live)change('draft'); }, [step, live]);
  useEffect(() => { show(false); change(live&&!mask?'before':'draft'); }, [mask, live]);
  function pin(i: number) {
    const {edit: [label, original, revision], slot} = rows[i];
    const done = !!(shown & (1 << i));
    const value = inlineCopy(done ? revision : original || label + ' 원문 미확인');
    return (
      <button
        type="button"
        key={label}
        className="sd-target"
        data-field={slot}
        data-edited={done}
        data-missing={live&&!done&&!original||undefined}
        aria-pressed={step === i}
        aria-label={label + ' 수정 위치 보기 · ' + value}
        onClick={() => select(i)}
      >
        <span className="sd-mark" aria-hidden="true">
          {done ? <ScannerIcon name="check" size={14} /> : i + 1}
        </span>
        <span className="sd-value" key={value}>{value}</span>
        {slot === 2 && <ScannerIcon name="arrow" size={17} />}
      </button>
    );
  }
  return (
    <div className="sd-device">
      <div className="sd-switch" role="group" aria-label="고객 화면 보기 방식">
        <button type="button" aria-pressed={!preview} onClick={() => show(false)}>
          <ScannerIcon name="edit" size={15} />수정 위치
        </button>
        <button type="button" aria-pressed={preview} onClick={() => show(true)}>
          {action}<ScannerIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="sd-mobile">
        <div className="sd-brand">
          <b>{brand}</b>
          <span data-applied={preview || !!shown}>{!preview && layer==='after' ? '전체 제안' : badges[preview ? 2 : shown ? 1 : 0]}</span>
        </div>
        {preview ? next : (
          <div className="sd-site">
            <div className="sd-cover">
              {cover}
              <div className="sd-title">
                <small>{heading}</small>
                {title >= 0 ? pin(title) : <strong>{rows.map(row => row.edit[0]).join(' · ')}</strong>}
              </div>
            </div>
            {rows.map((_, i) => i !== title && pin(i))}
          </div>
        )}
        {!preview && <div className="sd-layers" role="group" aria-label="원문과 제안 비교">
          {([['before','원문'],['draft','내 선택'],['after','전체 제안']] as const).map(([id,label])=>
            <button type="button" key={id} aria-pressed={layer===id} disabled={live&&id==='draft'&&!mask} onClick={()=>change(id)}>
              {label}
              {id==='draft' && <b>{rows.filter((_,i)=>mask & (1<<i)).length}/{rows.length}</b>}
            </button>)}
        </div>}
      </div>
    </div>
  );
}

function PagePreview({sample, mask, step, select}: Pick<Props, 'sample' | 'mask' | 'step' | 'select'>) {
  const profile = profiles[sample.id];
  return (
    <SectorPhone {...{mask, step, select}} rows={sample.edits.map((edit, slot) => ({edit, slot}))}
      brand={<><ScannerIcon name={sample.id} size={18} />{profile.name}</>}
      cover={<span className="mss-photo sd-picture" role="img" aria-label={profile.alt} />}
      heading={profile.hero} next={<TryNext site={sample.id} />} action={'수정 후 ' + trials[sample.id].action + ' 체험'}
      badges={['원본', '수정본', '체험용']} />
  );
}

const types = [
  ['check', '보완 후보'], ['seen', '단서 확인'], ['manual', '직접 확인'],
] as const;

// Sparse legacy reports use one arc per observation, preserving the true denominator.
function meterPath(total: number) {
  if (total > 10 || !total) return 'M60 5v10';
  const half = Math.PI / total - 0.125;
  const dx = 50 * Math.sin(half), y = 60 - 50 * Math.cos(half);
  return `M${60 - dx} ${y} A50 50 0 ${total === 1 ? 1 : 0} 1 ${60 + dx} ${y}`;
}

export function SectorMeter({now, metric, set, heading, children, showCounts=false}: {
  showCounts?: boolean;
  now: SampleTotals;
  metric: keyof SampleTotals;
  set: (key: keyof SampleTotals) => void;
  heading: string;
  children: React.ReactNode;
}) {
  const total = now.seen + now.check + now.manual;
  const path = meterPath(total);
  const cells = types.flatMap(([key]) => Array<keyof SampleTotals>(now[key]).fill(key));
  const title = types.find(([key]) => key === metric)![1];
  return (
    <div className="sd-scan" data-counts={showCounts||undefined}>
      <div className="sd-wheel" role="img" aria-label={'전체 ' + total + '개 중 ' + title + ' ' + now[metric] + '개'}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {cells.map((type, i) => (
            <path
              key={i} d={path} transform={'rotate(' + (i * 360 / total) + ' 60 60)'}
              data-type={type} data-lit={metric === type}
              style={{animationDelay: (i * 14) + 'ms', strokeWidth: total <= 10 ? 9 : undefined}}
            />
          ))}
        </svg>
        <div className="sd-counter">
          <strong key={metric + now[metric]}>{now[metric]}<small>개</small></strong>
          <span>{title}</span>
        </div>
      </div>
      <div className="sd-summary">
        <h3><ScannerIcon name="scan" size={18} />{heading}</h3>
        <div className="sd-legend" role="group" aria-label="비교할 진단 기준">
          {types.map(([key, label]) => (
            <button key={key} type="button" data-type={key} aria-pressed={metric === key} onClick={() => set(key)}>
              {showCounts ? <><span><i aria-hidden="true" />{label}</span><b>{now[key]}개</b></> : <><i aria-hidden="true" />{label}</>}
            </button>
          ))}
        </div>
        {showCounts ? <span className="sd-sr" role="status">{title} {now[metric]}개 선택</span> :
        <div className="sd-values" aria-live="polite" aria-atomic="true">
          <span className="sd-sr">{title}</span>
          {children}
        </div>}
      </div>
    </div>
  );
}

function ScanMeter({now, original, full}: {now: SampleTotals; original: SampleTotals; full: SampleTotals}) {
  const [metric, set] = useState<keyof SampleTotals>('check');
  return (
    <SectorMeter now={now} metric={metric} set={set} heading={now.seen + now.check + now.manual + '개 항목 재점검'}>
      <div>원본<b>{original[metric]}개</b></div>
      <div>현재<b key={metric + now[metric]}>{now[metric]}개</b></div>
      <div>전체 적용 시<b>{full[metric]}개</b></div>
    </SectorMeter>
  );
}

export function SectorEditor({edits, editorId, heading, badge, step, mask, select, update}:
  Pick<Props, 'step' | 'mask' | 'select' | 'update'> & {
    edits: Sample['edits']; editorId: string; heading: string; badge: string;
  }) {
  const [label, before, after, why, check] = edits[step];
  const original = inlineCopy(before);
  const proposal = inlineCopy(after);
  const total = edits.length;
  const applied = !!(mask & (1 << step));
  const next = edits.map((_, i) => (step + i + 1) % total)
    .find(i => i !== step && !(mask & (1 << i))) ?? (step + 1) % total;
  return (
    <div className="sd-editor">
      <div className="sv-kicker sd-kicker">
        <ScannerIcon name="scan" size={18} />{heading}
        <span>{badge}</span>
      </div>
      <div className="sd-tabs" role="group" aria-label="수정할 위치">
        {edits.map(([name], i) => {
          const done = !!(mask & (1 << i));
          return (
            <button key={name} type="button" aria-pressed={step === i} data-done={done}
              aria-label={name + (done ? ' · 적용됨' : ' · 미적용')} onClick={() => select(i)}>
              <span>{done ? <ScannerIcon name="check" size={14} /> : i + 1}</span>{name}
            </button>
          );
        })}
      </div>
      <div className="sd-diff" key={editorId + step}>
        <div className="sd-old"><span>수정 전</span>{before ? <del>{original}</del> : <em>수집 원문 미확인</em>}</div>
        {original !== before && <FullCopy title="원문" text={before} />}
        <div className="sd-new"><ScannerIcon name="arrow" size={23} /><strong>{proposal}</strong></div>
        {proposal !== after && <FullCopy title="수정안" text={after} />}
        <div className="sd-length">
          <span>{applied?'미리보기 반영':'수정 제안'}</span>
          {before && <><b>{Array.from(before).length}자</b><ScannerIcon name="arrow" size={13}/></>}
          <b>{Array.from(after).length}자</b>
        </div>
      </div>
      <p className="sd-reason" aria-live="polite">
        <span key={editorId + '-' + step + applied}>{applied ? check : why}</span>
      </p>
      <div className="sd-actions">
        <button type="button" className="sv-primary sd-apply" aria-pressed={applied}
          aria-label={label + (editorId==='report' ? (applied?' 선택 취소':' 이 제안 선택') : (applied ? ' 수정 되돌리기' : ' 수정안 적용하기'))}
          onClick={() => update(mask ^ (1 << step))}>
          <ScannerIcon name={applied ? 'reset' : 'edit'} size={17} />
          {editorId==='report' ? (applied?'선택 취소':'이 제안 선택') : (applied ? '이 수정 되돌리기' : '이 수정안 적용하기')}
        </button>
        {total > 1 && <button type="button" className="sd-next" onClick={() => select(next)}>
          다음 위치<ScannerIcon name="arrow" size={17} />
        </button>}
      </div>
    </div>
  );
}

export default function SectorDemo({sample, analysis, step, mask, select, update, go}: Props) {
  const total = sample.edits.length;
  const all = (1 << total) - 1;
  const count = sample.edits.filter((_, i) => mask & (1 << i)).length;
  const active = analysis.versions[mask].totals;
  return (
    <>
      <div className="sv-hero sd-hero" data-site={sample.id}>
        <div className="sd-layout">
          <SectorEditor edits={sample.edits} editorId={sample.id} heading={sample.sector + ' · ' + sample.goal}
            badge="가상 사례" {...{step, mask, select, update}} />
          <PagePreview key={sample.id} {...{sample, step, mask, select}} />
        </div>
      </div>
      <div className="sd-review">
        <div className="sd-source">
          <ScanMeter key={sample.id} now={active} original={analysis.versions[0].totals} full={analysis.versions[all].totals} />
        </div>
        <div className="sd-settings">
          <h3>
            <span>문구와 함께 바뀌는 설정</span>
            <small>{count}/{total}개 적용</small>
          </h3>
          <p key={sample.id + step}>{analysis.steps[step]}</p>
          <div className="sd-links">
            <button type="button" className="sd-all" onClick={() => update(mask === all ? 0 : all)}>
              <ScannerIcon name={mask === all ? 'reset' : 'check'} size={16} />
              {mask === all ? '원본으로 복원' : '수정안 전체 적용'}
            </button>
            <button type="button" className="sd-more" onClick={() => go('mss-checks')}>
              점검 결과 보기<ScannerIcon name="down" size={15} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

type Observation={
  id:string;
  title:string;
  group:string;
  fact:string;
  action:string;
  state:keyof SampleTotals;
};

function Handoff({text}: {text: string}) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('검토 문구를 복사했습니다.');
    } catch {
      setStatus('위 문구를 선택해 직접 복사해 주세요.');
    }
  }
  return (
    <details className="sd-checks">
      <summary>담당자에게 전달할 문구</summary>
      <textarea readOnly rows={6} aria-label="수정 검토 문구" value={text} onFocus={event => event.currentTarget.select()}/>
      <button type="button" className="sd-more" onClick={copy}>
        <ScannerIcon name="copy" size={16}/>검토 문구 복사
      </button>
      <span role="status">{status}</span>
    </details>
  );
}

// Shares the review and local handoff between examples and reports. The source
// supplies its own facts and export text, including live-report redactions.
export function SectorReview({checks, totals, source, edits, step, mask, update, brief, editSource, live=false}:
  Pick<Props, 'mask' | 'step' | 'update'> & {
    checks: Observation[];
    totals: SampleTotals;
    source: string;
    edits: Sample['edits'];
    brief: string;
    editSource?: string;
    live?: boolean;
  }) {
  type Status = keyof SampleTotals;
  const [metric, setMetric] = useState<Status>(totals.check ? 'check' : totals.manual ? 'manual' : 'seen');
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const all = (1 << edits.length) - 1;
  const count = edits.filter((_, i) => mask & (1 << i)).length;
  function pick(status: Status | 'all') {
    setFilter(status);
    if (status !== 'all') setMetric(status);
  }
  return (
    <>
      <div className="sd-review">
        {checks.length ? (
          <div className="sd-source">
            <SectorMeter showCounts={live} now={totals} metric={metric} set={pick} heading={source + ' ' + checks.length + '개 항목'}>
              <div>보완<b>{totals.check}개</b></div>
              <div>단서<b>{totals.seen}개</b></div>
              <div>직접 확인<b>{totals.manual}개</b></div>
            </SectorMeter>
          </div>
        ) : (
          <div className="sd-settings sd-unavailable">
            <h3>세부 점검 근거 부족</h3>
            <p>이 보고서에는 항목별 점검에 필요한 기록이 부족합니다. 원문과 제안을 실제 화면에서 대조해 주세요.</p>
          </div>
        )}
        {edits[step] && (
          <div className="sd-settings">
            <h3>제안 적용 전 확인할 점<small role="status">{count}/{edits.length}개 미리보기</small></h3>
            <div className="sd-progress" aria-hidden="true">
              {edits.map(([label], i) => <i key={label} data-on={!!(mask & (1 << i))}/>)}
            </div>
            <p key={step}>{editSource ? editSource + ' · ' : ''}{edits[step][4]}</p>
            <div className="sd-links">
              <button type="button" className="sd-all" onClick={() => update(mask === all ? 0 : all)}>
                <ScannerIcon name={mask === all ? 'reset' : 'check'} size={16}/>
                {live ? (mask===all?'전체 선택 취소':'모든 제안 선택') : (mask === all ? '원본으로 복원' : '수정안 전체 적용')}
              </button>
            </div>
            <small>{live?'선택한 문구는 미리보기에만 반영됩니다.':'선택한 제안은 미리보기에만 반영됩니다. 점검 결과는 원본 기준입니다.'}</small>
            {brief && <Handoff key={mask} text={brief}/>}
          </div>
        )}
      </div>
      {checks.length > 0 && <SectorEvidence checks={checks} metric={filter} change={pick}/>}
    </>
  );
}

const statusName={check:'보완 후보',seen:'단서 확인',manual:'직접 확인'};

// One mark for each original observation. Filters and drafts never rewrite evidence.
export function SectorEvidence({checks,metric,change}:{
  checks:Observation[];
  metric:keyof SampleTotals|'all';
  change:(filter:keyof SampleTotals|'all')=>void;
}){
  const [area,setArea]=useState('');
  const [term,search]=useState('');
  const [page,setPage]=useState(0);
  const [localExpanded,expand]=useState(false);
  const allOpen=React.useContext(ReportExpanded);
  const expanded=allOpen||localExpanded;
  const areas=Array.from(new Set(checks.map(c=>c.group)));
  const words=term.toLowerCase().split(/\s+/).filter(Boolean);
  function matches(c:Observation){
    if (metric!=='all' && metric!==c.state) return false;
    const text=[c.title,c.fact,c.action,c.group].join(' ').toLowerCase();
    return words.every(word=>text.includes(word));
  }
  const filtered=checks.filter(c=>(!area||c.group===area)&&matches(c));
  const last=Math.max(0,Math.ceil(filtered.length/5)-1);
  const p=Math.min(page,last);
  const rows=expanded?filtered:filtered.slice(p*5,p*5+5);
  function reset(){change('all');setArea('');search('');setPage(0);}
  return <section className="sd-evidence sv-paper" aria-label="점검 항목별 원문과 조치">
    <div className="sd-list-head">
      <h3>어디를 먼저 바꿀까요?</h3>
      <div className="sd-filter" role="group" aria-label="점검 상태 선택">
        {(['all','check','seen','manual'] as const).map(id=>
          <button key={id} type="button" aria-pressed={metric===id} data-status={id}
            onClick={()=>{change(id);setArea('');setPage(0)}}>
            {id==='all'?'전체':statusName[id]} <b>{id==='all'?checks.length:checks.filter(c=>c.state===id).length}</b>
          </button>)}
      </div>
    </div>
    <div className="sd-areas" role="group" aria-label="영역별 점검 결과">
      {areas.map(name=>{
        const group=checks.filter(c=>c.group===name);
        const n=group.filter(matches).length;
        return <button type="button" key={name} aria-pressed={area===name} onClick={()=>{setArea(area===name?'':name);setPage(0)}}>
          <span>{name}<b>{n}개</b></span>
          <span className="sd-tiles" aria-hidden="true">{group.map(c=><i key={c.id} data-status={c.state} data-dim={!matches(c)}/>)}</span>
        </button>;
      })}
    </div>
    <div className="sd-search">
      <label><ScannerIcon name="search" size={16}/><input type="search" value={term} aria-label="점검 근거 검색" placeholder="문구나 근거 검색" onChange={e=>{search(e.target.value);setPage(0)}}/></label>
      <span role="status">{area||'전체 영역'} · {filtered.length}개</span>
      {(area||term||metric!=='all')&&<button type="button" onClick={reset}>필터 해제</button>}
    </div>
    {rows.length>0?<ol className="sd-rows">
      {rows.map(item=><li key={item.group + item.id} data-status={item.state} data-observation={item.id}>
        <div><small>{statusName[item.state]}</small><span>{item.group}</span><strong>{item.title}</strong></div>
        <p>{item.fact}</p>
        <p><ScannerIcon name="arrow" size={16}/><span>{item.action}</span></p>
      </li>)}
    </ol>:<p className="sd-nomatch">조건에 맞는 항목이 없습니다. 필터를 해제하거나 검색어를 바꿔 보세요.</p>}
    {last>0 && !allOpen && <div className="sd-pagination">
      {!expanded && <>
        <button type="button" disabled={!p} onClick={()=>setPage(p-1)} aria-label="이전 점검 항목"><ScannerIcon name="arrow" size={16}/></button>
        <span aria-live="polite">{p+1} / {last+1}</span>
        <button type="button" disabled={p===last} onClick={()=>setPage(p+1)} aria-label="다음 점검 항목"><ScannerIcon name="arrow" size={16}/></button>
      </>}
      <button type="button" onClick={()=>expand(!expanded)}>{expanded?'5개씩 보기':filtered.length+'개 펼치기'}</button>
    </div>}
  </section>
}
