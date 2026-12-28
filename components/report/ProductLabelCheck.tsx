'use client';
import React,{useState} from 'react';
import {compareLabel,compareAmount,labelFacts} from '@/lib/productLabel';
import type {ProductOfferAudit} from '@/lib/searchEvidenceSchema';
import ReadImage from './ReadImage';
import ReviewCopy from './ReviewCopy';

export default function ProductLabelCheck({audit,canRead=false}:{audit:ProductOfferAudit;canRead?:boolean}){
  const [label,setLabel]=useState(''),[confirmed,confirm]=useState(false);
  if(!audit.visibleProduct)return null;
  const comparison=confirmed?compareLabel(audit,label):undefined;
  const volume=confirmed&&!comparison?compareAmount(audit,label):undefined;
  const facts=labelFacts(label);
  const rows=(comparison||(volume?[volume]:undefined))?.map(r=>r.name+' · '+(r.match?'일치':'불일치')+'\n이미지 '+r.image+' / HTML '+r.page+' / 구조화 데이터 '+r.markup);
  if(volume)rows?.push('판매가 보류 · 일반 판매가를 한 가지로 확인할 수 없습니다.');
  const record=[audit.product,...facts,...(rows||[])].join('\n');
  return <details className="ms-review" data-hide-on-export>
    <summary>상품 이미지와 판매 정보 3곳 대조</summary>
    <dl className="offer-identities">
      <div><dt>화면 상품명</dt><dd>{audit.visibleProduct}</dd></div>
      <div><dt>구조화 상품명</dt><dd>{audit.product}</dd></div>
    </dl>
    {canRead&&<ReadImage onChange={()=>{setLabel('');confirm(false);}} purpose="product" onRead={text=>{setLabel(text);confirm(false);}}/>}
    <label>이미지에서 읽은 용량과 가격
      <textarea rows={2} value={label} autoComplete="off" maxLength={160} placeholder="예) 500 mL 12,000원" onChange={e=>{setLabel(e.target.value);confirm(false);}}/>
    </label>
    {!!facts.length&&<ul className="ms-facts">{facts.map(v=><li key={v}>{v}</li>)}</ul>}
    <label><input type="checkbox" checked={confirmed} disabled={!label.trim()} onChange={e=>confirm(e.target.checked)}/>같은 단품·옵션입니다.{compareLabel(audit,label)?' 일반 판매가도 확인했습니다.':''}</label>
    {confirmed&&(rows?<><div className="ms-result" role="status">{rows.join('\n\n')}</div><ReviewCopy value={record} label="대조 결과 복사"/></>:
      <p role="status">세 곳에서 단품 용량·중량을 하나씩 확인할 수 없어 비교를 보류했습니다.</p>)}
  </details>;
}
