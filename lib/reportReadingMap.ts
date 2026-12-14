/** Only retain section keys. No names, search terms or excerpts in browser storage. */
export function visitKey(identity:string,mode:'visited'|'reviewed'='visited') {
  let hash=2166136261;
  for(let i=0;i<identity.length;i++)hash=Math.imul(hash^identity.charCodeAt(i),16777619);
  return 'scanner:'+mode+':v1:'+(hash>>>0).toString(36);
}

export type RowPosition={id:string;top:number};
export function activeRow(rows:RowPosition[],line:number,preferred?:string) {
  const top=rows.filter(row=>row.top<=line).at(-1)?.top;
  if(top===undefined)return;
  const twins=rows.filter(row=>Math.abs(row.top-top)<2);
  return (twins.find(row=>row.id===preferred)||twins[0])?.id;
}

export function companyTerms(names:(string|undefined)[]) {
  const terms=new Set<string>();
  for(const raw of names){
    const name=raw?.trim();
    if(!name||name.length<2||name.length>80||/^https?:|^(?:홈페이지|공식 홈페이지|병원|한방병원|의원|회사|브랜드|서비스|사이트|미확인|없음)$/i.test(name))continue;
    terms.add(name);
    // Some site titles prefix the business name with the region.
    const short=name.split(/\s+/).at(-1)!;
    if(/^.{2,}(?:한방병원|병원|의원|치과|약국|법률사무소|학원|호텔|리조트|스튜디오|클리닉)$/u.test(short)&&short!=='한방병원')terms.add(short);
  }
  return [...terms].sort((a,b)=>b.length-a.length);
}

/** Continue after the section in sight and loop back to skipped sections. */
export function nextUnvisited(ids:string[],current:string,visited:string[]) {
  const seen=new Set(visited);
  const i=ids.indexOf(current);
  return [...ids.slice(i+1),...ids.slice(0,i+1)].find(id=>id!==current&&!seen.has(id));
}

/** A hash can outlive a scroll or a filter change. Preserve only an anchor still in view. */
export function visibleReturnAnchor(hash:string,find:(id:string)=>{top:number;height:number}|undefined,viewport:number){
  if(!hash.startsWith('#report-'))return;
  let id;
  try{id=decodeURIComponent(hash.slice(1));}catch{return;}
  const box=find(id);
  if(box&&box.height>0&&box.top>=0&&box.top<viewport-30)return id;
}
