import {CompactText} from './ReportVisualSummary';
import React from 'react';
import type {ReportRole} from '@/lib/reportRoles';
import {RoleLabel,reportRoleStyle} from './ReportRole';
import {reportReadingPoints} from '@/lib/conciseReport';
import DraftText from './DraftText';

export function LongReadingText({text,draft=true}:{text:string;draft?:boolean}) {
  const points=reportReadingPoints(text);
  const render=(point:string)=>draft?<DraftText text={point}/>:point;
  if(points.length<=1)return <p className="report-compact-text">{render(points[0]||text)}</p>;
  return <ul className="report-compact-text report-reading-points">{points.map((point,index)=><li key={index}>{render(point)}</li>)}</ul>;
}

/** Fit parallel facts to the available container width without hiding any values. */
export default function EvidenceFlow({items,label='근거와 실행 흐름'}:{items:{label:string;content:React.ReactNode;role?:ReportRole;kicker?:string}[];label?:string}) {
  return <dl className="report-evidence-flow" aria-label={label} data-columns={items.length} data-layout="columns">
    {items.map((item,index)=><div key={item.label+'-'+index} className="report-role-box" data-report-role={item.role||'current'} style={reportRoleStyle(item.role||'current')}><dt><RoleLabel role={item.role||'current'} label={item.label} kicker={item.kicker}/></dt><dd className="report-role-content">{typeof item.content==='string'?<CompactText mode={item.role==='verify'?'check':'body'} text={item.content} verbatim={!item.role||item.role==='current'}/>:item.content}</dd></div>)}
  </dl>;
}
