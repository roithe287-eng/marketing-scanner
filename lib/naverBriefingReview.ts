import type {BriefingRow} from './naverBriefingSchema';
import {shareText} from './briefText';
import {matchesReportPage} from './geoComparison';
import {sameSite, siteIdentity} from './siteIdentity';
import type {MarketingReport} from './reportSchema';

export const briefingNotice='이번 진단에서는 네이버 AI 브리핑을 측정하지 않았습니다. 아래 질문과 근거는 홈페이지를 분석한 결과입니다.';
export const briefingBasis='브리핑이 표시된 질문 중 각 항목을 판정할 수 있는 질문만 집계합니다. 일반 검색 결과와 광고는 제외합니다.';

export function cleanQuestion(raw:string){
  const text=raw.trim().replace(/\s+/g,' ');
  if(text.length<2||text.length>160||shareText(text)!==text||/[<>]|(?:\d[\s-]*){9}/.test(text))return '';
  return text;
}

export function briefingTarget(report:Pick<MarketingReport,"url"|"pageEvidence">){
  const final=report.pageEvidence?.finalUrl;
  const url=final&&matchesReportPage(report,final)?final:report.url;
  const site=siteIdentity(url);
  return !site?'':site.shared?(site.tenant?site.host+'/'+site.tenant:''):site.host;
}

// Only first-party questions from this page carry page evidence. Never use a model
// response, its citations, or a search excerpt as evidence of a Naver result.
export function planQuestions(plan:MarketingReport['answerContentPlan']){
  const seen=new Set<string>();
  const rows:{question:string;excerpt?:string;missing?:string;anchor?:string}[]=[];
  const add=(row:typeof rows[number])=>{
    const question=cleanQuestion(row.question);
    const key=question.normalize('NFKC').toLowerCase().replace(/[\s?？]/g,'');
    if(!key||seen.has(key))return;
    seen.add(key);
    rows.push({...row,question});
  };
  if(plan?.source==='own-page'&&plan.primaryKeyword){
    plan.questions.forEach((q,i)=>{
      const source=q.evidence.find(e=>e.kind==='body'&&(!e.url||sameSite(e.url,plan.targetUrl))&&shareText(e.text)===e.text);
      add({question:q.question,excerpt:source?.text,missing:q.missingFacts.slice(0,2).join(' · '),anchor:'answer-questions-'+(i+1)});
    });
  }
  return rows.slice(0,8);
}

export function briefingQuestions(report:MarketingReport){
  const plan=report.answerContentPlan;
  const rows=planQuestions(plan&&matchesReportPage(report,plan.targetUrl)?plan:null);
  const add=({question:raw}:{question:string})=>{
    const question=cleanQuestion(raw);
    if(question&&!rows.some(row=>row.question===question))rows.push({question});
  };
  const test=report.llmCitationTest;
  if(!rows.length&&test&&(!test.targetUrl||matchesReportPage(report,test.targetUrl))){
    for(const row of test.results)if(row.engine==='chatgpt')add({question:row.question});
  }
  if(!rows.length&&report.meta?.siteName)add({question:report.meta.siteName});
  return rows.slice(0,8);
}

// Keep the existing denominator rule across older review data and automatic observations.
const displayLabels={pending:'확인 전',shown:'브리핑 표시',absent:'브리핑 미표시',failed:'확인 불가'};
const decisionLabels={unknown:'미확인',yes:'있음',no:'없음'};
type Decision=keyof typeof decisionLabels;
export type BriefingTrial={display:keyof typeof displayLabels;brand:Decision;source:Decision;at:string};
export function briefCounts(rows:BriefingTrial[]){
  const shown=rows.filter(r=>r.display==='shown');
  const count=(field:'brand'|'source')=>{
    const known=shown.filter(r=>r[field]!=='unknown');
    return known.length?known.filter(r=>r[field]==='yes').length+' / '+known.length+'회':'미확인';
  };
  return {shown:shown.length,brand:count('brand'),source:count('source'),absent:rows.filter(r=>r.display==='absent').length,failed:rows.filter(r=>r.display==='failed').length};
}

export function briefingSummary(report:MarketingReport){
  const data=report.naverBriefing?.data;
  const plan=report.answerContentPlan;
  if(!data||!plan||!matchesReportPage(report,plan.targetUrl)||data.site!==briefingTarget(report))return;
  const questions=planQuestions(plan).map(item=>item.question);
  const rows=data.rows.filter(row=>questions.includes(row.question));
  if(!rows.length||rows.length!==data.rows.length)return;
  const decision=(value:boolean|null):Decision=>value===null?'unknown':value?'yes':'no';
  const counts=briefCounts(rows.map(row=>({
    display:row.state==='unknown'?'failed':row.state,brand:decision(row.mention),
    source:decision(row.citation),at:row.checkedAt||'',
  })));
  const latest=rows.flatMap(r=>r.checkedAt?[r.checkedAt]:[]).sort().at(-1);
  const time=latest?new Date(Date.parse(latest)+9*3600000).toISOString().slice(0,16).replace('T',' ')+' KST':'';
  const coverage=['브리핑 표시 '+counts.shown+'개','미표시 '+counts.absent+'개','확인 불가 '+counts.failed+'개',
    ...(questions.length>rows.length?['미측정 '+(questions.length-rows.length)+'개']:[])].join(' · ');
  return {rows,brand:data.brand,site:data.site,time,coverage,mention:counts.brand.replace(/회$/,'개'),citation:counts.source.replace(/회$/,'개'),
    basis:counts.shown?briefingBasis:counts.absent?'표시된 브리핑이 없어 언급과 인용을 집계하지 않았습니다.':'측정 결과를 받지 못해 언급과 인용을 집계하지 않았습니다.',
    provider:['LeoWorks · PC 검색',time].filter(Boolean).join(' · ')};
}
export function questionResult(row:BriefingRow|undefined){
  if(!row)return '미측정';
  if(row.state==='absent')return '브리핑 미표시';
  if(row.state==='unknown')return '확인 불가';
  const outcome=(flag:boolean|null)=>flag===null?'미확인':flag?'있음':'없음';
  return '브랜드 언급 '+outcome(row.mention)+' · 자사 홈페이지 인용 '+outcome(row.citation);
}
