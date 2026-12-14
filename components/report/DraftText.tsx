import React from 'react';
import ReportEmphasis from './ReportEmphasis';
import {reportEmphasisParts,draftEmphasis} from '@/lib/reportEmphasis';
/** Only authored drafts use this renderer. Source quotations remain verbatim. */
export default function DraftText({text,emphasizeLead=false}:{text:string;emphasizeLead?:boolean}){
 const split=emphasizeLead?text.match(/^([^:：]{1,45}[:：])\s*/):null;
 if(split)return <><u className="service-instruction-label">{split[1]}</u>{' '}<DraftText text={text.slice(split[0].length)}/></>;
 return <>{reportEmphasisParts(text,draftEmphasis(text)).map((part,i)=>part.emphasis?<strong className="report-input-needed" key={i}><span className="draft-bracket">[</span>{part.text.slice(1,-1)}<span className="draft-bracket">]</span></strong>:<ReportEmphasis key={i} text={part.text} terms={part.text.match(/(?:대표 제목|실제 (?:주소|진료 범위|운영 조건|화면|제공 범위)|대상·제외 조건|정보를 전달하는 이미지|장식용 이미지|추가 확인|예약·문의|접수 마감|완료 기준|게시 전|수정 후|직접 확인|원문 대조|H1으로|H2·H3)/g)?.slice(0,2)}/>)}</>;
}
