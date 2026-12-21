'use client';

import React, {useMemo, useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import type {MarketingReport} from '@/lib/reportSchema';
import {liveSector, sectorBrief, type LiveSector} from '@/lib/liveSector';
import {inlineCopy, SectorEditor, SectorPhone, SectorReview} from './SectorDemo';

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
            <b>{title}</b><span title={value}>{inlineCopy(value)}</span>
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

function LiveStage({data}: {data: LiveSector}) {
  const [mask, update] = useState(0);
  const [step, select] = useState(0);
  const current = data.rows[step];
  const edits = data.rows.map(row => row.edit);
  const source = data.checks[0]?.group === 'HTML 기본 항목' ? 'HTML 기본' : '진단 당시';
  return (
    <div className="sd-live">
      <div className="sv-hero sd-hero">
        {current ? <div className="sd-layout">
          <SectorEditor edits={edits} editorId="report" heading={data.heading}
            badge="미리보기" {...{step, mask, select, update}}/>
          <SectorPhone {...{mask, step, select}} rows={data.rows}
            brand={<><ScannerIcon name="scan" size={18}/><span title={data.site}>{inlineCopy(data.site)}</span></>}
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
      <SectorReview checks={data.checks} totals={data.totals} source={source}
        {...{edits, mask, update, step}} brief={mask ? sectorBrief(data.rows, mask) : ''}
        editSource={current?.edit[1] ? current.source : undefined}/>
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
