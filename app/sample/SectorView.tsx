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
    {title: '수집한 버튼', value: data.button || '원문 미확인',
      note: data.host ? '연결 도메인 · ' + data.host : '연결 주소 미확인',
      check: cta ? '문구 제안 · '+cta.edit[2] : '현재 버튼과 연결 화면의 목적을 대조하세요.'},
    {title: '도착 후', value: data.goal || '다음 행동 확인', note: data.site+' · 완료 단계 확인',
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
      {data.observed.length>0&&<details className="sd-source-fold" open={!current||undefined}>
        <summary>수집 원문 {data.observed.length}개 <span aria-hidden="true">⌄</span></summary>
        <dl className="sd-observed" aria-label={data.site+' 수집 원문'}>
        {data.observed.map(item=><div key={item.label}><dt>{item.label}</dt><dd>{item.text}</dd></div>)}
      </dl></details>}
      <div className="sv-hero sd-hero">
        {current ? <div className="sd-layout">
          <SectorEditor edits={edits} editorId="report" heading={data.heading}
            badge="문구 제안" {...{step, mask, select, update}}/>
          <SectorPhone {...{mask, step, select}} rows={data.rows}
            brand={<><ScannerIcon name="scan" size={18}/><span title={data.site}>{inlineCopy(data.site)}</span></>}
            cover={<div className="sd-picture sd-score">
              {data.score ? <><strong>{data.score.value}</strong><small>{data.score.label}</small></> :
                <ScannerIcon name="edit" size={26}/>}
            </div>}
            heading="첫 화면 미리보기" live next={<PathPreview data={data}/>} action="클릭 동선 점검"
            badges={['수집 원문', '수정 초안', '직접 확인']} />
        </div> : <div className="sd-unavailable">
          <strong>{data.site} · {data.heading}</strong>
          <p>비교할 문구 제안이 없습니다.</p>
        </div>}
      </div>
      <SectorReview checks={data.checks} totals={data.totals} source={source}
        {...{edits, mask, update, step}} brief={mask ? sectorBrief(data.rows, mask) : ''}
        editSource={current?.edit[1] ? current.source : undefined} live/>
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
