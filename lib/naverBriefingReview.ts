import {shareText} from './briefText';
import {matchesReportPage} from './geoComparison';
import {sameSite, siteIdentity} from './siteIdentity';
import type {MarketingReport} from './reportSchema';

export const briefingNotice='홈페이지를 바탕으로 점검할 질문을 제안합니다. 실제 노출과 인용 여부는 네이버 AI 브리핑에서 직접 확인하세요.';
export const briefingScope='기록은 새로고침하면 사라지며 점수·공유 링크·PDF에 반영되지 않습니다.';

export function cleanQuestion(raw:string){
  const text=raw.trim().replace(/\s+/g,' ');
  if(text.length<2||text.length>160||shareText(text)!==text||/[<>]|(?:\d[\s-]*){9}/.test(text))return '';
  return text;
}

// A destination for an explicit user gesture only. Never prefetch or pass it to the scanner.
export function briefingLink(raw:string){
  const text=cleanQuestion(raw);
  if(!text)return null;
  const url=new URL('https://search.naver.com/search.naver');
  url.searchParams.set('query',text);
  return url.href;
}

export function briefingTarget(report:MarketingReport){
  const final=report.pageEvidence?.finalUrl;
  const url=final&&matchesReportPage(report,final)?final:report.url;
  const site=siteIdentity(url);
  return !site?'':site.shared?(site.tenant?site.host+'/'+site.tenant:''):site.host;
}

// Only first-party questions from this page carry page evidence. Never use a model
// response, its citations, or a search excerpt as evidence of a Naver result.
export function briefingQuestions(report:MarketingReport){
  const plan=report.answerContentPlan;
  const seen=new Set<string>();
  const rows:{question:string;excerpt?:string;missing?:string;anchor?:string}[]=[];
  const add=(row:typeof rows[number])=>{
    const question=cleanQuestion(row.question);
    const key=question.normalize('NFKC').toLowerCase().replace(/[\s?？]/g,'');
    if(!key||seen.has(key))return;
    seen.add(key);
    rows.push({...row,question});
  };
  if(plan?.source==='own-page'&&plan.primaryKeyword&&matchesReportPage(report,plan.targetUrl)){
    plan.questions.forEach((q,i)=>{
      const source=q.evidence.find(e=>e.kind==='body'&&(!e.url||sameSite(e.url,plan.targetUrl))&&shareText(e.text)===e.text);
      add({question:q.question,excerpt:source?.text,missing:q.missingFacts.slice(0,2).join(' · '),anchor:'answer-questions-'+(i+1)});
    });
  }
  const test=report.llmCitationTest;
  if(!rows.length&&test&&(!test.targetUrl||matchesReportPage(report,test.targetUrl))){
    for(const row of test.results)if(row.engine==='chatgpt')add({question:row.question});
  }
  if(!rows.length&&report.meta?.siteName)add({question:report.meta.siteName});
  return rows.slice(0,8);
}

export const displayLabels={pending:'확인 전',shown:'브리핑 표시',absent:'브리핑 미표시',failed:'확인 불가'};
export const decisionLabels={unknown:'미확인',yes:'있음',no:'없음'};
type Decision=keyof typeof decisionLabels;
export type BriefingTrial={display:keyof typeof displayLabels;brand:Decision;source:Decision;at:string};
export function newTrial():BriefingTrial{
  return {display:'pending',brand:'unknown',source:'unknown',at:''};
}

export function changeTrial(row:BriefingTrial,field:'display'|'brand'|'source',value:string,now:Date):BriefingTrial{
  const at=new Date(now.getTime()+9*3600000).toISOString().slice(0,16).replace('T',' ');
  if(field==='display'&&Object.hasOwn(displayLabels,value)){
    if(value==='pending')return newTrial();
    if(value===row.display)return row;
    return {...newTrial(),display:value as BriefingTrial['display'],at};
  }
  if(field!=='display'&&row.display==='shown'&&Object.hasOwn(decisionLabels,value))return {...row,[field]:value,at};
  return row;
}

export function briefCounts(rows:BriefingTrial[]){
  const shown=rows.filter(r=>r.display==='shown');
  const count=(field:'brand'|'source')=>{
    const known=shown.filter(r=>r[field]!=='unknown');
    return known.length?known.filter(r=>r[field]==='yes').length+' / '+known.length+'회':'미확인';
  };
  return {shown:shown.length,brand:count('brand'),source:count('source'),absent:rows.filter(r=>r.display==='absent').length,failed:rows.filter(r=>r.display==='failed').length};
}

export function trialSummary(question:string,site:string,rows:BriefingTrial[]){
  const result=briefCounts(rows);
  return ['네이버 AI 브리핑 · 직접 확인 기록',site,question,
    ...rows.flatMap((row,i)=>row.display==='pending'?[]:[
      [String(i+1)+'회',row.at+' 입력 (한국시간)',displayLabels[row.display],
        ...(row.display==='shown'?['브랜드 언급 '+decisionLabels[row.brand],'자사 출처 '+decisionLabels[row.source]]:[])].join(' · ')]),
    '브랜드 언급 '+result.brand+' · 자사 출처 '+result.source,
    '브리핑이 표시되고 각 항목을 확인한 회차만 집계했습니다. 전체 검색 노출률과 다릅니다.',
  ].filter(Boolean).join('\n');
}
