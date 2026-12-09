import React from 'react';
import type {DiagramChart, DiagramNode} from '@/lib/reportDiagrams';
import DiagnosisIcon from './DiagnosisIcon';
import ReportJumpLink from './ReportJumpLink';
import ReportMeasureTrack from './ReportMeasureTrack';
import {reportRoleStyle} from './ReportRole';

type CountChart = Extract<DiagramChart,{counts:number[]}>;

/** Every segment has a corresponding text label and count in the adjacent list. */
function Composition({chart,nodes,total}:{chart:CountChart;nodes:DiagramNode[];total:number}) {
  if (chart.kind==='distribution'||chart.kind==='workload') {
    return <div className="readout-composition" aria-hidden="true">{chart.counts.map((count,i)=>
      count>0&&<i key={nodes[i].title} style={{...reportRoleStyle(nodes[i].role),flexGrow:count}}/>
    )}</div>;
  }
  let position=0;
  return <svg className="readout-ring" viewBox="0 0 80 80" aria-hidden="true">
    {chart.counts.map((count,i)=>{
      const start=position;
      const share=count*100/total;
      position+=share;
      return count>0&&<circle key={nodes[i].title} cx="40" cy="40" r="32" pathLength="100"
        fill="none" strokeWidth="11" stroke="var(--role-accent)" style={reportRoleStyle(nodes[i].role)}
        strokeDasharray={`${share} ${100-share}`} strokeDashoffset={-start} transform="rotate(-90 40 40)"/>;
    })}
  </svg>;
}

function WorkloadBoard({chart,nodes,total}:{chart:CountChart;nodes:DiagramNode[];total:number}) {
  return <div className="diagram-readout" data-chart="workload">
    <div className="workload-board">
      <div className="workload-total">
        <span>{chart.totalLabel} <strong>{total.toLocaleString('ko-KR')}<small>{chart.unit}</small></strong></span>
        {total>0&&<Composition chart={chart} total={total} nodes={nodes}/>}
      </div>
      <ul className="workload-groups" role="list">
        {nodes.map((node,index)=>{
          const count=chart.counts[index];
          const task=count>0?node.target:undefined;
          const heading=<span className="workload-heading">
            <span className="workload-icon"><DiagnosisIcon axis={node.icon}/></span>
            <strong>{node.title}</strong>
            <span className="workload-count">{count.toLocaleString('ko-KR')}<small>{chart.unit}</small></span>
          </span>;
          return <li key={node.title} style={reportRoleStyle(node.role)}>
            {task?<ReportJumpLink id={task.id} className="workload-item">
              {heading}
              <span className="workload-task"><small>첫 작업</small><span>{task.label}</span></span>
            </ReportJumpLink>:<div className="workload-item">
              {heading}<span className="workload-task">{count===0?'배정할 작업이 없습니다.':node.detail}</span>
            </div>}
          </li>;
        })}
      </ul>
    </div>
  </div>;
}

export default function ReportDiagramChart({chart,nodes}:{chart:DiagramChart;nodes:DiagramNode[]}) {
  const counted='counts' in chart?chart:undefined;
  const total=counted?.counts.reduce((sum,count)=>sum+count,0)??0;
  if(counted?.kind==='workload')return <WorkloadBoard chart={counted} nodes={nodes} total={total}/>;
  const isComposition=counted?.kind==='ring'||counted?.kind==='distribution';
  const List=chart.kind==='timeline'?'ol':'ul';
  return <div className="diagram-readout" data-chart={chart.kind}>
    {counted&&<div className="readout-summary">
      {isComposition&&total>0&&<Composition chart={counted} total={total} nodes={nodes}/>}
      <span>{counted.totalLabel}</span><strong>{total.toLocaleString('ko-KR')}<small>{counted.unit}</small></strong>
    </div>}
    <List className="readout-rows" role="list">
      {nodes.map((node,i)=>{
        const columnPlot=counted?.kind==='timeline';
        const barPlot=counted?.kind==='questions';
        const count=counted?.counts[i]??0;
        const scale=columnPlot&&counted?Math.max(...counted.counts):total;
        return <li key={node.title} style={reportRoleStyle(node.role)}>
          <span className="readout-symbol" aria-hidden="true"><DiagnosisIcon axis={node.icon}/></span>
          <div className="readout-cell">
            <strong className="readout-label">{node.title}</strong>
            <span className="readout-value">{node.value||node.detail}</span>
            {chart.kind==='qualification'&&i===0&&<div className="readout-composition" aria-hidden="true">
              {[chart.comparable,chart.held].map((amount,index)=>amount>0&&<i key={index} style={{...reportRoleStyle(nodes[index+1].role),flexGrow:amount}}/>)}
            </div>}
            {node.measure&&<ReportMeasureTrack {...node.measure}/>}
            {(barPlot||columnPlot)&&scale>0&&<span className="readout-plot" aria-hidden="true">
              <i data-empty={count===0||undefined} style={{'--share':`${count*100/scale}%`} as React.CSSProperties}/>
            </span>}
            {chart.kind==='questions'&&node.value&&node.detail!==node.value&&<p className="readout-next">{node.detail}</p>}
          </div>
          {node.target&&<ReportJumpLink id={node.target.id} className="readout-link">{node.target.label}</ReportJumpLink>}
        </li>;
      })}
    </List>
  </div>;
}
