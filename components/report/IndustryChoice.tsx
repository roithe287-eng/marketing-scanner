'use client';
import React,{useState} from 'react';
import {POSITION_INDUSTRIES,positionProfile,type PositionCategory} from '@/lib/industryPositioning';
import {services} from '@/lib/serviceProfiles';

const categories=(Object.keys(POSITION_INDUSTRIES) as PositionCategory[]).filter(k=>k!=='etc');

/** A reader's selection changes only this checklist, never the captured report. */
export default function IndustryChoice(){
  const [value,select]=useState('');
  const service=services.find(s=>'service-'+s.id===value);
  const category=categories.find(c=>c===value);
  const profile=category?positionProfile(category):null;
  const fields=service?.fields||profile?.criteria.map(c=>c.label);
  return <div className="industry-review-note" data-hide-on-export>
    <label style={{display:'block',textAlign:'center'}}>
      <strong>업종별 점검 기준 선택</strong>
      <select aria-label="업종별 점검 기준" value={value} onChange={e=>select(e.target.value)}
        style={{display:'block',width:'100%',maxWidth:400,minHeight:46,margin:'10px auto',padding:'8px 12px',fontSize:16,color:'#15314d',background:'#fff',border:'1px solid #91abc3',borderRadius:10}}>
        <option value="">업종을 선택하세요</option>
        <optgroup label="전문 서비스">{services.map(s=><option key={s.id} value={'service-'+s.id}>{s.label}</option>)}</optgroup>
        <optgroup label="업종·업태">{categories.map(c=><option key={c} value={c}>{POSITION_INDUSTRIES[c]}</option>)}</optgroup>
      </select>
    </label>
    <div aria-live="polite">
      {fields?<><strong>직접 선택한 기준 · {service?.label||profile?.label}</strong>
        <ol style={{paddingInlineStart:'1.4em',margin:'8px 0',lineHeight:1.75,textAlign:'left'}}>
          {fields.map(field=><li key={field}>{field}</li>)}
        </ol>
        <p>{service?.firstStep||profile?.criteria[0].action}</p>
        <p>선택한 기준은 이 화면에만 적용됩니다. 원문과 진단 점수는 그대로 유지됩니다.</p></>
        :<p>공개된 문구만으로는 제공 업무가 분명하지 않습니다. 업종을 고르면 먼저 살펴볼 네 가지 항목을 볼 수 있습니다.</p>}
    </div>
  </div>;
}
