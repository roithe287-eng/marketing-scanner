import React from 'react';
import {numberText as n} from '@/lib/adminCharts';
import type {ClickPeriod,Sector} from '@/lib/sampleClickStats';
import {funnelSummary,type FunnelSnapshot} from '@/lib/sampleFunnel';
import ScannerIcon from '@/components/report/ScannerIcon';

function pct(value:number|null){
  if(value===null)return '—';
  if(value>0&&value<0.001)return '<0.1%';
  if(value<1&&value>0.999)return '>99.9%';
  return (100*value).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
}
const hints=[
  '',
  '체험판 첫 화면에서 실행안까지 바로 이동할 수 있는지 확인하세요.',
  '실행안 제목과 담당자 표시만 보고 어떤 도움을 받을 수 있는지 점검하세요.',
  '모바일에서 유료 플랜 버튼을 누른 뒤 가격표가 바로 보이는지 확인하세요.',
  '요금제별 문의 버튼의 위치와 문의 양식의 필수 입력 항목을 점검하세요.',
];

export default function SampleFunnelPanel({snapshot,period,sector,selected}:{
  snapshot:FunnelSnapshot;period:ClickPeriod;sector:Sector;selected:string;
}){
  const {rows,visits,completed,conversion,drops}=funnelSummary(snapshot,period,sector);
  const focus=drops.length?rows.indexOf(drops[0]):-1;
  return <div className="af-panel">
    <div className="af-summary sf-night">
      <div className="ad-chart-title"><h3>{selected} · 문의 전환</h3>
        <span>{period==='all'?'누적 전체':period==='1'?'오늘':'최근 '+period+'일'} · 체험 시작일 기준</span></div>
      <div className="af-metrics" aria-live="polite" aria-atomic="true">
        <div><span>체험판 방문</span><strong>{n(visits)}<small>회</small></strong></div>
        <div><span>문의 완료</span><strong>{n(completed)}<small>회</small></strong></div>
        <div><span>방문 대비 전환율</span><strong>{pct(conversion)}</strong></div>
      </div>
    </div>
    <div className="af-title"><h3>단계별 전환과 이탈</h3><span>막대 길이 · 전체 방문 대비 도달률</span></div>
    <div className="af-colheads" aria-hidden="true"><span>진행 단계</span><span>도달률</span><span>도달 수</span><span>단계 전환율</span><span>이탈 수 · 이탈률</span></div>
    <ol className="af-rows" aria-label="체험판 방문부터 이용 문의 완료까지">
      {rows.map((row,i)=><li key={row.name} data-drop={drops.includes(row)} data-end={i===4}>
        <div className="af-stage"><span aria-hidden="true">{i+1}</span>{row.name}</div>
        <div className="af-progress">
          <span className="af-track" aria-hidden="true"><i style={{width:((row.share||0)*100)+'%'}}/></span>
          <span><span className="af-sr">방문 대비 도달률 </span>{pct(row.share)}</span>
        </div>
        <strong className="af-count"><span className="af-sr">도달 </span>{n(row.count)}회</strong>
        <span className="af-rate">{i?<><small>전환 </small>{pct(row.rate)}</>:'시작'}</span>
        <span className="af-loss">{i&&row.rate!==null?<><small>이탈 </small>{n(row.lost)}회 <span>({pct(row.lossRate)})</span></>:'—'}</span>
      </li>)}
    </ol>
    {!visits?<p className="af-info" role="status">{snapshot.firstDay?'선택한 기간과 업종에 해당하는 방문이 없습니다.':'아직 집계된 방문이 없습니다. 첫 체험이 시작되면 전환율을 표시합니다.'}</p>
      :focus>0?<div className="af-info">
        <div><b>최다 이탈</b><strong>{drops.length===1?<>{rows[focus-1].name} <ScannerIcon name="arrow" size={16}/> {rows[focus].name}</>:'공동 '+drops.length+'개 구간'}</strong>
          <span>{drops.length>1?'각 ':''}{n(drops[0].lost)}회</span></div>
        <p>{drops.length===1?hints[focus]:'같은 수의 이탈이 발생한 구간은 표에서 함께 강조했습니다.'}</p>
      </div>:<p className="af-info">선택한 방문이 모두 문의 완료 단계에 도달했습니다.</p>}
    <p className="access-muted af-caption">전환율과 이탈률은 직전 단계 기준입니다. 직전 단계에 방문이 없으면 —로 표시합니다. 최근 30분 이내 방문은 아직 진행 중일 수 있습니다.</p>
    <details className="af-help">
      <summary>집계 기준과 제외 항목<ScannerIcon name="chevron" size={17}/></summary>
      <ul>
        <li>같은 탭에서 첫 방문 후 30분 동안 단계마다 한 번씩 집계합니다. 한국시간으로 처음 방문한 날짜에 귀속됩니다.</li>
        <li>실행안 미리보기나 요금제 카드의 절반 이상이 0.8초간 보이거나 해당 버튼을 누르면 열람으로 봅니다. 실행안 본문은 계속 가려집니다.</li>
        <li>실행안의 잠금 버튼을 통해 요금제를 확인한 뒤 해당 페이지에서 이용권을 선택하고 문의 접수를 마친 경우만 완료로 집계합니다. 결제 여부와는 별개입니다.</li>
        <li>전체 업종은 중복을 제거합니다. 업종을 바꿔 체험하면 각 업종에 한 번씩 포함되므로 업종별 합계와 다를 수 있습니다.</li>
        <li>별도 탭으로 이동하거나 브라우저가 저장 또는 전송을 차단하면 일부 단계가 누락될 수 있습니다. 클릭 순위에는 반복 클릭도 포함됩니다.</li>
      </ul>
      {snapshot.firstDay&&<p>첫 집계일 {snapshot.firstDay.replaceAll('-','.')}</p>}
    </details>
  </div>;
}
