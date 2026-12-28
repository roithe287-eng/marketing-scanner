import React from 'react';
import {readingParts,readingRanges,type ReadingMode} from '@/lib/readingEmphasis';

export default function ReadingText({children,mode='body'}:{children:React.ReactNode;mode?:ReadingMode}){
 if(typeof children!=='string')return <>{children}</>;
 const ranges=readingRanges(children,mode);
 if(!ranges.length)return <>{children}</>;
 return <>{readingParts(children,ranges).map((part,i)=>part.focus?
  <strong className="reading-focus" data-focus={part.focus} data-short={part.text.length<=11||undefined} key={i}>{part.text}</strong>:part.text)}</>;
}
