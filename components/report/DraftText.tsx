import React from 'react';
import ReadingText from './ReadingText';
import type {ReadingMode} from '@/lib/readingEmphasis';
import {reportEmphasisParts,draftEmphasis} from '@/lib/reportEmphasis';
/** Only authored drafts use this renderer. Source quotations remain verbatim. */
export default function DraftText({text,emphasizeLead=false,mode}:{text:string;mode?:ReadingMode;emphasizeLead?:boolean}){
 const split=emphasizeLead?text.match(/^([^:：]{1,45}[:：])\s*/):null;
 if(split)return <><u className="service-instruction-label">{split[1]}</u>{' '}<DraftText mode={mode} text={text.slice(split[0].length)}/></>;
 return <>{reportEmphasisParts(text,draftEmphasis(text)).map((part,i)=>part.emphasis?<strong className="report-input-needed" key={i}><span className="draft-bracket">[</span>{part.text.slice(1,-1)}<span className="draft-bracket">]</span></strong>:<ReadingText mode={mode} key={i}>{part.text}</ReadingText>)}</>;
}
