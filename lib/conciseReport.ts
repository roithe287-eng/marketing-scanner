/** A title or CTA copied from the page can itself contain multiple sentences. */
function reportSentences(text:string,splitLines=false):string[]{
  const parts:string[]=[];
  let start=0;
  // Match complete quotations before considering punctuation or line breaks within them.
  const tokens=/「[^「」]*」|『[^『』]*』|“[^“”]*”|‘[^‘’]*’|"[^"]*"|(?<![\p{L}\p{N}])'[^'\n]*'(?![A-Za-z])|(?<=[.!?。])(\s+)|(\n+)/gu;
  for(const match of text.matchAll(tokens)){
    if(!match[1]&&!(splitLines&&match[2]))continue;
    const part=text.slice(start,match.index).trim();
    if(part)parts.push(part);
    start=match.index+match[0].length;
  }
  const last=text.slice(start).trim();
  if(last)parts.push(last);
  return parts;
}

/** Presentation only: retain complete sentences and never alter the stored report. */
export function reportExcerpt(text:string,limit=130):string {
  const clean=text.trim();
  if(clean.length<=limit)return clean;
  const sentences=reportSentences(clean);
  if(sentences.length<2)return clean;
  let excerpt='';
  for(const sentence of sentences){
    const next=(excerpt+' '+sentence.trim()).trim();
    if(excerpt&&next.length>limit)break;
    excerpt=next;
  }
  const qualifications=sentences.filter(s=>/아닙니다|보장하지|미측정|미확인|단정|가정|추정|별도 확인|확인.*필요/.test(s)&&!excerpt.includes(s));
  if(qualifications.length)excerpt+=' '+qualifications.join(' ');
  return excerpt.length>=24&&excerpt.length<clean.length?excerpt:clean;
}

/** Compare whole report phrases. Keep numbers, punctuation inside a phrase, and word boundaries. */
export function reportPhraseKey(text?:string):string {
 return (text||'').normalize('NFC').trim().replace(/\s+/gu,' ').replace(/[.。]$/u,'').trim();
}

/** Compact explanatory prose without dropping distinct facts, qualifications or steps. */
export function reportReadingPoints(text:string):string[]{
 const parts=reportSentences(text,true);
 const points:string[]=[];
 for(let i=0;i<parts.length;i++){
  const point=/^\d+[.)]$/.test(parts[i])&&parts[i+1]?parts[i]+' '+parts[++i]:parts[i];
  // Only consecutive identical sentences are redundant. Repetition in another context stays.
  if(points.at(-1)!==point)points.push(point);
 }
 return points;
}
