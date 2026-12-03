import React from 'react';

type Choice={value:string;label:string};

/** The native control handles keyboard and touch selection. Its visible label can wrap. */
export default function ReportChoice({id,value,choices,onSelect}:{
  id?:string;value:string;choices:Choice[];onSelect:(value:string)=>void;
}) {
  const current=choices.find(choice=>choice.value===value)??choices[0];
  return <span className="report-choice">
    <select id={id} value={value} onChange={event=>onSelect(event.target.value)}>
      {choices.map(choice=><option key={choice.value} value={choice.value}>{choice.label}</option>)}
    </select>
    <span className="report-choice-value" aria-hidden="true">
      <span>{current?.label}</span><i/>
    </span>
  </span>;
}
