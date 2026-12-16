/** Preserve a whole displayed character at both ends of a keyword quote.
 * Offsets into the original text are UTF-16 units, including on the server. */
export function keywordWindow(value:string,keyword:string,limit=300):string {
  // Old evidence may already have been clipped in the middle of a surrogate pair.
  const text=value.replace(/[\uD800-\uDFFF]/gu,'');
  if(text.length<=limit)return text;
  const at=text.toLowerCase().indexOf(keyword.toLowerCase());
  let start=Math.max(0,at-85);
  let end=Math.min(text.length,start+limit);
  if(typeof Intl.Segmenter==='function'){
    const segments=new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(text);
    const left=segments.containing(start),right=segments.containing(end-1);
    if(left)start=left.index;
    if(right)end=right.index+right.segment.length;
  }else{
    if(start>0&&/[\uDC00-\uDFFF]/.test(text[start]))start--;
    if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end++;
  }
  return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'');
}
