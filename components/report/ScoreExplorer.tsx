'use client';

import React from 'react';
import DiagnosisRadarGraphic from '@/components/DiagnosisRadarGraphic';
import {diagnosisAxes,scoreGrade} from '@/lib/diagnosisVisuals';

type Props = {
  values: readonly number[];
  previous?: readonly number[];
  active:number;
  onSelect:(index:number)=>void;
  detailId:string;
};

// Reuse the report's axes, grade boundaries, keyboard controls and SVG.
export default function ScoreExplorer({values,previous,active,onSelect,detailId}:Props) {
  return <div className="msx-axes">
    <div className="msx-chart">
      <DiagnosisRadarGraphic scores={values} previousScores={previous} selected={active} example={!previous}
        reference={!!previous} onAxisSelect={onSelect} controlsId={detailId}/>
      {previous && <div className="msx-key"><span>이전</span><span>현재</span></div>}
    </div>
    <div className="msx-scale" aria-label="진단 영역 선택" role="group">
      {diagnosisAxes.map((axis,i)=>{
        const n=values[i], prior=previous?.[i],delta=n-(prior??n);
        const label=previous ? (delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'동일') : scoreGrade(n);
        return <button key={axis.key} type="button" aria-pressed={i===active} aria-controls={detailId}
          aria-label={axis.label+' · '+(previous?'이전 '+prior+'점, 현재 ':'')+n+'점 · '+label+(previous&&delta!==0?'점':'')}
          onClick={()=>onSelect(i)} data-tone={previous?delta>0?'rise':delta<0?'fall':'flat':n<40?'fall':n>=80?'rise':'flat'}>
          <span className="msx-name">{axis.label}</span>
          <span className="msx-rail" aria-hidden="true"><i style={{width:n+'%'}}/>{prior!=null&&<b style={{left:prior+'%'}}/>}</span>
          <strong>{n}<span>점</span></strong><small>{previous&&<span className="msx-prior">{prior} → {n}점</span>}{label}</small>
        </button>;
      })}
    </div>
  </div>;
}
