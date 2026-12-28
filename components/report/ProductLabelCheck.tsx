'use client';
import React,{useState} from 'react';
import {compareLabel} from '@/lib/productLabel';
import type {ProductOfferAudit} from '@/lib/searchEvidenceSchema';
import ReviewCopy from './ReviewCopy';

export default function ProductLabelCheck({audit}:{audit:ProductOfferAudit}){
  const [label,setLabel]=useState(''),[confirmed,confirm]=useState(false);
  if(!audit.visibleProduct)return null;
  const comparison=confirmed?compareLabel(audit,label):undefined;
  const rows=comparison?.map(r=>r.name+' · '+(r.match?'일치':'불일치')+'\n이미지 '+r.image+' / HTML '+r.page+' / 구조화 데이터 '+r.markup);
  const record=[audit.product,...(rows||[])].join('\n');
  return <details className="ms-review" data-hide-on-export>
    <summary>상품 이미지와 판매 정보 3곳 대조</summary>
    <p>화면 상품명 · {audit.visibleProduct}<br/>구조화 상품명 · {audit.product}</p>
    <label>이미지에서 읽은 용량과 가격
      <textarea rows={2} value={label} autoComplete="off" maxLength={160} placeholder="예) 500 mL 12,000원" onChange={e=>{setLabel(e.target.value);confirm(false);}}/>
    </label>
    <label><input type="checkbox" checked={confirmed} disabled={!label.trim()} onChange={e=>confirm(e.target.checked)}/>이미지 원문과 대조했고, 같은 단품·옵션과 일반 판매가입니다.</label>
    {confirmed&&(rows?<><div className="ms-result" role="status">{rows.join('\n\n')}</div><ReviewCopy value={record} label="대조 결과 복사"/></>:
      <p role="status">판정 보류 · 같은 단위의 단품 용량과 원화 판매가가 세 곳에서 각각 하나씩 확인돼야 합니다.</p>)}
    <p className="ms-sub">이미지의 글자를 직접 입력하거나 기기에서 추출한 텍스트를 붙여 넣으세요. 이미지는 업로드하지 않습니다.</p>
  </details>;
}
