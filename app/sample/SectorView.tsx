'use client';

import React, {useMemo, useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import type {MarketingReport} from '@/lib/reportSchema';
import {liveSector, sectorBrief, type LiveSector} from '@/lib/liveSector';
import {SectorEditor, SectorMeter, SectorPhone} from './SectorDemo';

function PathPreview({data}: {data: LiveSector}) {
  const [choice, choose] = useState(0);
  const cta = data.rows.find(r => r.slot === 2);
  const options = [
    {title: '첫 클릭 제안', value: cta?.edit[2] || data.goal || '버튼 위치 확인',
      note: data.host ? '수집된 버튼 후보의 연결 도메인 · ' + data.host : '연결 주소를 확인하지 못했어요.',
      check: '제안 문구와 실제 연결 화면의 첫 단계가 같은지 확인하세요.'},
    {title: '도착 후', value: data.goal || '다음 행동 확인', note: '실제 이용 흐름에서 확인할 내용',
      check: data.checks.find(c => c.id === 'completion')?.action || '목적지에서 원하는 행동을 끝까지 진행할 수 있는지 직접 확인하세요.'},
  ];
  return (
    <div className="sd-trial">
      <div className="sd-path">
        <span>문구 확인</span><ScannerIcon name="arrow" size={15}/><span data-ready={choice === 1}>연결 화면 확인</span>
      </div>
      <strong className="sd-prompt">누른 뒤 어디로 이동해야 할까요?</strong>
      <div className="sd-choices" role="group" aria-label="확인할 단계">
        {options.map(({title, value}, i) => (
          <button key={title} type="button" aria-pressed={choice === i} onClick={() => choose(i)}>
            <b>{title}</b><span>{value}</span>
          </button>
        ))}
      </div>
      <div className="sd-receipt" data-ready={choice === 1} role="status">
        <strong key={choice}>{options[choice].note}</strong>
        <span>{options[choice].check}</span>
      </div>
    </div>
  );
}

const labels = {check: '보완 후보', seen: '단서 확인', manual: '직접 확인'} as const;

function LiveMeter({data}: {data: LiveSector}) {
  const [metric, set] = useState<keyof typeof labels>(data.totals.check ? 'check' : data.totals.manual ? 'manual' : 'seen');
  if (!data.checks.length) return (
    <div className="sd-settings sd-unavailable">
      <h3>세부 점검 근거 부족</h3>
      <p>이 보고서에는 항목별 점검에 필요한 기록이 부족합니다. 원문과 제안을 실제 화면에서 대조해 주세요.</p>
    </div>
  );
  const items = data.checks.filter(c => c.state === metric);
  const source = data.checks[0].group === 'HTML 기본 항목' ? 'HTML 기본 ' : '진단 당시 ';
  return (
    <div className="sd-source">
      <SectorMeter now={data.totals} metric={metric} set={set} heading={source + data.checks.length + '개 항목'}>
        <div>보완<b>{data.totals.check}개</b></div>
        <div>단서<b>{data.totals.seen}개</b></div>
        <div>직접 확인<b>{data.totals.manual}개</b></div>
      </SectorMeter>
      {items.length > 0 ? (
        <details className="sd-checks">
          <summary>{labels[metric]} {items.length}개 근거 보기</summary>
          <ol>
            {items.map(item => <li key={item.group + item.id}>
              <strong>{item.group} · {item.title}</strong>
              <span>{item.fact}</span>
              <span>{item.action}</span>
            </li>)}
          </ol>
        </details>
      ) : <p className="sd-empty" role="status">{labels[metric]} 항목이 없습니다.</p>}
    </div>
  );
}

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

function LiveStage({data}: {data: LiveSector}) {
  const [mask, update] = useState(0);
  const [step, select] = useState(0);
  const total = data.rows.length;
  const all = (1 << total) - 1;
  const count = data.rows.filter((_, i) => mask & (1 << i)).length;
  const current = data.rows[step];
  return (
    <div className="sd-live">
      <div className="sv-hero sd-hero">
        {current ? <div className="sd-layout">
          <SectorEditor edits={data.rows.map(row => row.edit)} editorId="report" heading={data.heading}
            badge="미리보기" {...{step, mask, select, update}}/>
          <SectorPhone {...{mask, step, select}} rows={data.rows}
            brand={<><ScannerIcon name="scan" size={18}/>{data.site}</>}
            cover={<div className="sd-picture sd-score">
              {data.score ? <><strong>{data.score.value}</strong><small>{data.score.label}</small></> :
                <ScannerIcon name="edit" size={26}/>}
            </div>}
            heading="진단 문구로 재구성한 화면" next={<PathPreview data={data}/>} action="클릭 동선 점검"
            badges={['수집 원문', '수정 초안', '직접 확인']} />
        </div> : <div className="sd-unavailable">
          <strong>{data.site} · {data.heading}</strong>
          <p>원문과 비교할 새 문구가 없어요. {data.checks.length > 0 && '아래에서 진단 당시의 근거를 확인해 주세요.'}</p>
        </div>}
      </div>
      <div className="sd-review">
        <LiveMeter data={data}/>
        {current && <div className="sd-settings">
          <h3>제안 적용 전 확인할 점<small role="status">{count}/{total}개 미리보기</small></h3>
          <div className="sd-progress" aria-hidden="true">
            {data.rows.map(({slot}, i) => <i key={slot} data-on={!!(mask & (1 << i))}/>)}
          </div>
          <p key={step}>{current.edit[1] ? current.source + ' · ' : ''}{current.edit[4]}</p>
          <div className="sd-links">
            <button type="button" className="sd-all" onClick={() => update(mask === all ? 0 : all)}>
              <ScannerIcon name={mask === all ? 'reset' : 'check'} size={16}/>
              {mask === all ? '원본으로 복원' : '수정안 전체 적용'}
            </button>
          </div>
          <small>이 화면에서만 바뀝니다. 실제 페이지와 진단 결과는 그대로 유지됩니다.</small>
          {!!mask && <Handoff key={mask} text={sectorBrief(data.rows, mask)}/>}
        </div>}
      </div>
    </div>
  );
}

export function SectorView({report}: {report: MarketingReport}) {
  const data = useMemo(() => liveSector(report), [report]);
  if ('missing' in data) return (
    <div className="sd-live">
      <div className="sv-hero sd-hero sd-unavailable" role="status">
        <strong>업종별 문구 비교 보류</strong>
        <p>{data.missing}</p>
      </div>
    </div>
  );
  return <LiveStage key={JSON.stringify([report.url, report.pageEvidence?.capturedAt, data.rows])} data={data}/>;
}

export default SectorView;
