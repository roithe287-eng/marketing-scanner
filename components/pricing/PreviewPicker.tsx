'use client';
import React,{useState} from 'react';

const labels=['종합 진단','핵심 요약','AI 답변','검색 점검','문구 개선','비교 분석','실행 과제','진단 과정'];
export default function PreviewPicker({children}:{children:React.ReactNode}){
  const [active,setActive]=useState(0);
  return <div className="sp-picker">
    <div className="sp-tabs" role="group" aria-label="미리 볼 항목">
      {labels.map((label,i)=><button key={label} type="button" aria-pressed={active===i} aria-controls={'sp-demo-'+i} onClick={()=>setActive(i)}>{label}</button>)}
    </div>
    {React.Children.toArray(children).map((child,i)=><div key={labels[i]} hidden={i!==active} id={'sp-demo-'+i} className="sp-view">{child}</div>)}
  </div>;
}
