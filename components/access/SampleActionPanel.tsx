import React,{useState} from 'react';
import {numberText as n} from '@/lib/adminCharts';
import type {ClickPeriod,Sector} from '@/lib/sampleClickStats';
import {actionSummary,minViews,minLeads,type ActionSnapshot,type ActionOrder} from '@/lib/sampleActions';
import ScannerIcon from '@/components/report/ScannerIcon';

function pct(value:number|null){
  if(value===null)return '—';
  if(value>0&&value<0.001)return '<0.1%';
  if(value<1&&value>0.999)return '>99.9%';
  return (value*100).toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
}
const choices=[['leads','문의 완료순'],['viewRate','열람 대비 전환율순'],['clickRate','클릭 대비 전환율순'],['views','열람순']] as const;
const periodLabels={'1':'오늘','7':'최근 7일','30':'최근 30일',all:'누적 전체'};

export default function SampleActionPanel({snapshot,period,sector,selected}:{
  snapshot:ActionSnapshot;period:ClickPeriod;sector:Sector;selected:string;
}){
  const [order,setOrder]=useState<ActionOrder>('leads');
  const {rows,priority,comparable,totalLeads}=actionSummary(snapshot,period,sector,order);
  const top=priority[0];
  const joint=priority.length>1;
  const leader=rows.reduce((max,row)=>Math.max(max,row.leads),0);
  const most=rows.filter(r=>r.leads===leader&&leader>0);
  return <div className="at-panel">
    <div className="at-hero sf-night">
      <div className="ad-chart-title"><h3><ScannerIcon name="spark" size={19}/> 우선 노출 추천</h3>
        <span>{selected} · {periodLabels[period]} · 체험 시작일 기준</span></div>
      {top?<div className="at-layout">
        <div className="at-copy">
          <span>{joint?'공동 후보 '+priority.length+'개':top.item+' · '+top.owner}</span>
          <strong>{joint?priority.map(r=>r.title).join(' · '):top.title}</strong>
          <p>{joint?'각 후보를 같은 위치에서 번갈아 노출해 문의 전환율을 비교하세요.':'이 실행안이 표시되는 사례에서 맨 위에 배치해 보고, 현재 순서와 문의 전환율을 비교하세요.'}</p>
        </div>
        <div className="at-score">
          <span>{joint?'후보별 ':''}열람 대비 문의 전환율</span>
          <strong>{pct(top.viewRate)}</strong>
          <span>열람 {n(top.views)}회 <ScannerIcon name="arrow" size={14}/> 문의 {n(top.leads)}건</span>
        </div>
      </div>:<div className="at-layout">
        <div className="at-copy">
          <strong>{!rows.length?'집계된 실행안 열람이 없습니다.':'추천에 필요한 데이터를 모으고 있습니다.'}</strong>
          <p>열람 {minViews}회 이상인 실행안이 2개 이상이면, 그중 문의 {minLeads}건 이상인 실행안에서 후보를 고릅니다.</p>
        </div>
        <div className="at-score">
          <span>열람 {minViews}회 이상인 실행안</span>
          <strong>{n(comparable)}개</strong>
          <span>현재 조건의 문의 완료 {n(totalLeads)}건</span>
        </div>
      </div>}
      {top&&<p className="at-why">열람 {minViews}회 이상인 실행안 {n(comparable)}개를 비교했습니다. 전환율과 열람 수를 함께 고려해 적은 표본에서 나온 높은 전환율의 영향을 줄였습니다.</p>}
    </div>
    {rows.length>0?<div>
      <div className="at-toolbar">
        <h3>실행안별 문의 성과 <span>{n(rows.length)}개</span></h3>
        <select aria-label="실행안 정렬" value={order} onChange={e=>setOrder(e.target.value as ActionOrder)}>
          {choices.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <p className="access-muted at-result" role="status">
        {leader?<><strong>문의 최다</strong> {most.length===1?most[0].title:'공동 '+n(most.length)+'개 실행안'} · {most.length>1&&'각 '}{n(leader)}건</>:'아직 문의가 완료된 실행안이 없습니다.'}
      </p>
      <div className="at-head" aria-hidden="true"><span>실행안 · 담당자</span><span>열람</span><span>클릭</span><span>요금제 확인</span><span>문의 완료</span><span>열람 대비 전환율</span><span>클릭 대비 전환율</span></div>
      <ul className="at-list" aria-label="실행안별 문의 성과">
        {rows.map(row=>{
          const picked=priority.includes(row);
          return <li key={row.id} data-pick={picked}>
            <div className="at-name">
              <strong>{row.title}</strong>
              <div>{picked&&<b>우선 노출 후보</b>}{row.views<minViews&&<b className="at-sparse">열람 {minViews}회 미만</b>}<span>{row.item} · {row.owner}</span></div>
            </div>
            <span className="at-num"><small>열람</small>{n(row.views)}회</span>
            <span className="at-num"><small>클릭</small>{n(row.clicks)}회</span>
            <span className="at-num"><small>요금제 확인</small>{n(row.pricing)}회</span>
            <span className="at-num at-leads"><small>문의 완료</small>{n(row.leads)}건</span>
            <span className="at-rate"><small>열람 대비 전환율</small>{pct(row.viewRate)}
              <span className="at-bar" aria-hidden="true"><i style={{width:(100*row.viewRate)+'%'}}/></span>
            </span>
            <span className="at-rate"><small>클릭 대비 전환율</small>{pct(row.clickRate)}
              <span className="at-bar" aria-hidden="true" data-empty={row.clickRate===null}><i style={{width:(100*(row.clickRate??0))+'%'}}/></span>
            </span>
          </li>;
        })}
      </ul>
    </div>:<p className="af-info" role="status">{snapshot.firstDay?'기간을 늘리거나 전체 업종을 선택하면 다른 실행안의 성과를 확인할 수 있습니다.':'이번 업데이트 후 체험판에서 실행안을 열람하면 여기에 항목별 성과가 표시됩니다.'}</p>}
    <p className="access-muted af-caption">열람과 클릭은 같은 탭에서 30분 동안 실행안별로 한 번씩 셉니다. 한 체험에서 처음 접수한 문의만 해당 실행안에 연결합니다. 추천으로 공개 순서가 자동 변경되지는 않습니다.</p>
    <details className="af-help">
      <summary>전환율 계산과 추천 기준<ScannerIcon name="chevron" size={17}/></summary>
      <ul>
        <li>실행안 미리보기의 절반 이상이 0.8초간 보이거나 유료 플랜 버튼을 누르면 열람으로 봅니다. 수정안과 검수 기준은 따로 집계합니다.</li>
        <li>문의 완료 수를 각각 열람 수와 클릭 수로 나눕니다. 클릭이 없으면 클릭 대비 전환율은 —로 표시합니다. 반복 클릭은 클릭 순위에서 확인하세요.</li>
        <li>문의로 이어진 요금제 이동 경로가 확인되어야 집계됩니다. 다른 탭으로 이동하거나 브라우저에서 전송을 막으면 일부 경로가 누락될 수 있습니다.</li>
        <li>전체 업종은 같은 체험에서 여러 업종의 동일한 실행안을 본 경우 중복을 제거합니다. 업종별 수치의 합과 다를 수 있습니다.</li>
        <li>열람 {minViews}회 이상인 실행안이 2개 이상일 때, 열람 {minViews}회와 문의 {minLeads}건을 모두 충족한 후보 중 열람 대비 문의 전환율의 95% 윌슨 신뢰구간 하한이 가장 높은 실행안을 제안합니다. 동점은 함께 표시합니다.</li>
        <li>현재 위치와 업종에 따라 성과가 달라질 수 있습니다. 추천은 노출 순서를 비교할 후보이며, 순서를 바꿨을 때의 효과는 별도 실험으로 확인해야 합니다.</li>
      </ul>
      {snapshot.firstDay&&<p>실행안별 첫 집계일 {snapshot.firstDay.replaceAll('-','.')}</p>}
    </details>
  </div>;
}
