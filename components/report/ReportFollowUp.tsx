'use client';

import {ReportExpanded} from './ReportChapter';
import ReadingText from './ReadingText';
import React, { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { MarketingReport } from '@/lib/reportSchema';
import type { ExecutionPlan, buildPageEdits } from '@/lib/reportExecution';
import { pageActions } from '@/lib/pageActions';
import { interfaceActions } from '@/lib/interfaceActions';
import ScannerIcon from './ScannerIcon';
import { launchReview } from '@/lib/launchReview';
import { reportBriefs } from '@/lib/scannerBrief';
import { sourceBrief, taskReference, taskSource } from '@/lib/taskSource';
import BriefEditor, { type BriefDrafts } from './BriefEditor';
import ReportChanges from './ReportChanges';

import StudioCapture, { emptyShot } from './StudioCapture';
import { Handoff, Impact, Journal, Landing } from './StudioPanels';
import { shareText } from '@/lib/briefText';
import { canonicalPage } from '@/lib/geoComparison';
import { pageIdentity } from '@/lib/reportChanges';

const tools = [
  ['capture', '화면 표시', 'focus', '홈페이지에서 수정할 위치를 표시하세요.'],
  ['draft', 'AI 시안', 'spark', '첫 화면의 문구와 순서를 비교하고 편집하세요.'],
  ['impact', '효과 계산', 'chart', '직접 입력한 실적과 목표로 전환 수를 비교하세요.'],
  ['brief', '작업 지시서', 'send', '한 가지 작업을 직무별로 나누어 전달하세요.'],
  ['changes', '재검수·이력', 'compare', '직접 점검하고 이전 진단과 달라진 내용을 확인하세요.'],
] as const;
type Panel = (typeof tools)[number][0];
export type FollowUpAccess = 'account' | 'internal';
export type FollowUpHandle = { openTask: (id: string) => void };
type Props = {
  report: MarketingReport;
  access?: FollowUpAccess;
  plan: ExecutionPlan;
  edits: ReturnType<typeof buildPageEdits>;
  canRead?: boolean;
  pending: boolean;
};
const ReportFollowUp = forwardRef<FollowUpHandle, Props>(function ReportFollowUp(
  { report, access, plan, edits, pending, canRead },
  ref
) {
  const allOpen=React.useContext(ReportExpanded);
  const [collapsed,collapse]=useState<Partial<Record<Panel,boolean>>>({});
  useEffect(()=>{ if(!allOpen)collapse({}); },[allOpen]);
  const [panel, setPanel] = useState<Panel>();
  const isOpen=(key:Panel)=>allOpen&&(key==='brief'||key==='changes')?!collapsed[key]:panel===key;
  const [visited, setVisited] = useState<Partial<Record<Panel, boolean>>>({});
  const [drafts, setDrafts] = useState<BriefDrafts>({});
  const [selected, setSelected] = useState('');
  const [gate, setGate] = useState({ value: 0 });
  const [saved, setSaved] = useState<{ id: string; expiresAt: number }>();
  const [shot, setShot] = useState(emptyShot);
  const head = useRef<HTMLDivElement>(null);
  const id = useId();
  const checks = useMemo(() => [...pageActions(report), ...interfaceActions(report)], [report]);
  const source = useMemo(() => taskSource(report), [report]);
  const stages = useMemo(() => launchReview(checks).map(stage => ({
    ...stage,
    reference: stage.item && taskReference(source,'page-'+stage.item.id,stage.item.title,stage.item.fact),
  })), [checks, source]);
  const items = useMemo(
    () => (allOpen||Object.keys(visited).length ? reportBriefs(plan, edits, checks) : []),
    [allOpen, visited, plan, edits, checks]
  );
  const editorItems = useMemo(() => allOpen||visited.brief ? items.map(row=>sourceBrief(row,source)) : items,
    [allOpen, items, source, visited.brief]);
  const active = items.find((i) => i.id === selected) ?? items[0];
  const reference = active && taskReference(source,active.id,active.title,active.evidence);
  const action = active && shareText(drafts[active.id]?.action ?? active.action);
  const stored = access && report.sharedRetention;
  const receipt = saved || (stored ? { id: stored.reportId, expiresAt: stored.expiresAt } : undefined);
  const target = pageIdentity(report);
  const restricted =
    report.industryDecision?.status === 'review' &&
    ['restricted', 'redirected'].includes(report.industryDecision.reason);
  const caution = (
    <p className="msb-hint">
      수집이 제한됐거나 도착한 사이트가 달라 화면과 시안 연결을 보류했습니다. 공개된 원래 주소로 다시 진단하세요.
    </p>
  );
  const canFill = target && !new URL(target.url).search && canonicalPage(report.url) === target.url;
  function show(next: Panel, focus = false) {
    if(allOpen&&(next==='brief'||next==='changes'))collapse(last=>({...last,[next]:false}));
    else setPanel(next);
    setVisited((prev) => (prev[next] ? prev : { ...prev, [next]: true }));
    if (focus)
      requestAnimationFrame(() => {
        const button = head.current?.querySelector<HTMLButtonElement>('[data-step="' + next + '"]');
        button?.focus({ preventScroll: true });
        head.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
  }
  function openEditor(key: string) {
    setSelected(key);
    show('brief', true);
  }
  useImperativeHandle(ref, () => ({ openTask: openEditor }), []);
  useEffect(() => {
    if (!saved) return;
    const expire = () => {
      if (Date.now() >= saved.expiresAt) setSaved(undefined);
    };
    const timer = setTimeout(expire, Math.max(0, saved.expiresAt - Date.now() + 10));
    window.addEventListener('pageshow', expire);
    document.addEventListener('visibilitychange', expire);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', expire);
      document.removeEventListener('visibilitychange', expire);
    };
  }, [saved]);

  function update(key: string, value?: string) {
    setDrafts((rows) => ({ ...rows, [key]: { ...rows[key], action: value } }));
  }
  const picker = (label: string) =>
    !!active && (
      <label className="studio-picker">
        {label}
        <select value={active.id} onChange={(e) => setSelected(e.target.value)}>
          {items.map((row, i) => (
            <option key={row.id} value={row.id}>
              {i + 1}. {row.group} · {row.title}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <section className="msb-tools" aria-label="수정 요청과 재진단 비교" data-hide-on-export>
      <div className="studio">
        <div className="studio-heading" ref={head}>
          <div>
            <ScannerIcon name="scan" size={18} />
            {source?.name ? source.name + ' · 진단 후 할 일' : '진단 후 할 일'}
          </div>
          <h3>어디를 어떻게 바꿀까요?</h3>
          <p>
            {tools.find((t) => t[0] === panel)?.[3] ??
              '수정할 위치를 찾고 시안부터 재검수까지 한곳에서 진행하세요.'}
          </p>
          <div className="studio-steps" role="group" aria-label="개선 작업 선택">
            {tools.map(([key, label, icon], i) => (
              <button
                key={key}
                type="button"
                data-step={key}
                aria-controls={id + key}
                aria-pressed={i < 3 ? panel === key : undefined}
                aria-expanded={i >= 3 ? isOpen(key) : undefined}
                data-current={isOpen(key)}
                onClick={() => {
                  if(allOpen&&i>=3)collapse(last=>({...last,[key]:!last[key]}));
                  else if(panel===key)setPanel(undefined);
                  else show(key);
                }}
              >
                <ScannerIcon name={icon} size={19} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="studio-pane" id={id + 'capture'} hidden={panel !== 'capture'}>
          {restricted
            ? caution
            : visited.capture && (
                <>
                  {picker('표시할 작업')}
                  <StudioCapture
                    shot={shot}
                    setShot={setShot}
                    url={target?.finalUrl || report.url}
                    items={items}
                    active={active}
                    choose={setSelected}
                    next={() => show('brief', true)}
                  />
                </>
              )}
        </div>
        <div className="studio-pane" id={id + 'draft'} hidden={panel !== 'draft'}>
          {restricted
            ? caution
            : visited.draft && (
                <Landing report={report} drafts={drafts} update={update} open={openEditor} src={shot.src} />
              )}
        </div>
        <div className="studio-pane" id={id + 'impact'} hidden={panel !== 'impact'}>
          {visited.impact && <Impact />}
        </div>
        <div className="studio-pane studio-brief-pane" id={id + 'brief'} hidden={!isOpen('brief')}>
          {isOpen('brief') &&
            (active ? (
              <>
                {picker('전달할 작업')}
                <Handoff
                  key={active.id}
                  reference={reference}
                  item={{ ...active, action: action || '' }}
                  pin={shot.marks[active.id]}
                  review={(i) => {
                    setGate({ value: i });
                    show('changes', true);
                  }}
                />
                <details className="studio-fold">
                  <summary><span>수정 요청서 편집·전달 카드</span></summary>
                  <BriefEditor
                    drafts={drafts}
                    setDrafts={setDrafts}
                    items={editorItems}
                    selected={active.id}
                    onSelect={setSelected}
                  />
                </details>
              </>
            ) : (
              <p>현재 전달할 작업이 없습니다.</p>
            ))}
        </div>
        <div className="studio-pane" id={id + 'changes'} hidden={!isOpen('changes')}>
          {(allOpen||visited.changes) && (
            <>
              <Journal
                key={receipt?.id ?? 'current'}
                initial={gate}
                saved={receipt}
                canSave={!!access && !!target}
              />
              {access && (
                <>
                  <div className="studio-recheck">
                    <strong>보관·재진단 비교</strong>
                    {receipt && target && (
                      <button
                        className="msb-btn"
                        type="button"
                        onClick={() => {
                          try {
                            sessionStorage.removeItem('ms:lab:rescan');
                            if (canFill)
                              sessionStorage.setItem(
                                'ms:lab:rescan',
                                JSON.stringify({ url: target.url, until: Date.now() + 60000 })
                              );
                          } catch {}
                          window.location.assign('/#scanner-start');
                          if (location.pathname === '/') window.location.reload();
                        }}
                      >
                        {canFill ? '같은 주소로 재진단 준비' : '메인에서 같은 주소 입력'} · 시작 시 1회 사용
                      </button>
                    )}
                  </div>
                  <ReportChanges canRead={canRead}
                    report={report}
                    network={access === 'internal'}
                    pending={pending}
                    saved={saved?.expiresAt}
                    onSave={(expiresAt, id) => setSaved({ expiresAt, id })}
                  />
                </>
              )}
            </>
          )}
        </div>
      </div>
      {stages.length > 0 && (
        <section className="ad-review" aria-label="광고 집행 전 점검">
          <h4>{source?.name ? source.name + ' · 광고 집행 전 점검' : '광고 집행 전 점검'}</h4>
          <p>실제 클릭과 완료 여부는 직접 확인하세요.</p>
          <ol>
            {stages.map((s, i) => (
              <li key={s.title}>
                <span className="ad-stage">
                  <b>0{i + 1}</b>{s.title}
                </span>
                <span className="ad-status" data-review={s.item?.state || 'seen'}>
                  {s.count
                    ? '보완 후보 ' + s.count + '건'
                    : s.manual
                      ? '직접 확인 ' + s.manual + '건'
                      : '표본 확인'}
                </span>
                {s.item ? (
                  <>
                    <strong>{s.item.title}</strong>
                    <p>{s.item.fact}</p>
                    {s.reference && <div className="ad-reference">
                      <span>{s.reference.label}</span><q>{s.reference.text}</q>
                    </div>}
                    <details>
                      <summary><span>수정 방법</span></summary>
                      <p><ReadingText mode="step">{s.item.action}</ReadingText></p>
                    </details>
                    <button
                      type="button"
                      aria-controls={id + 'brief'}
                      onClick={() => openEditor('page-' + s.item!.id)}
                    >
                      {s.owner} 요청서 작성
                    </button>
                  </>
                ) : (
                  <p>점검한 {s.total}개 항목에서 보완 후보가 발견되지 않았습니다.</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </section>
  );
});
export default ReportFollowUp;
