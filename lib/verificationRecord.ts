import type {MarketingReport} from './reportSchema';

export const axes=['첫 화면 설득력','CTA 명확도','카피라이팅','신뢰 요소','전환 흐름','광고 랜딩','모바일 UX','SEO 기본'] as const;
export const checks=['AI 검색 준비도','AI 답변·인용','네이버 키워드','업종 비교','답변 콘텐츠 제안'] as const;
export type CheckState='성공'|'부분 완료'|'보류'|'실패'|'시간 초과'|'결과 없음';
export type Stage={state:CheckState;result:string;detail:string};
export type AdminRecord={keywordProvider?:'dataforseo';version:1;at:string;url:string;revision:string;industry:string;initial:string;basis:string;previousBasis:string;total:number;scores:number[];stages:Stage[];warnings:number};
const trim=(v:unknown,n=120)=>String(v??'').normalize('NFKC')
 .replace(/https?:\/\/\S+|[\w.%+-]+@[\w.-]+\.[a-z]+|0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}/ig,'…')
 .replace(/[\x00-\x1F<>]+/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
const result=(state:CheckState,summary:string,more=''):Stage=>({state,result:trim(summary,160),detail:trim(more,400)});
const pct=(value?:number|null)=>value==null?'미확인':value+'%';
export const reviewLabel=(v:string)=>v.replace('insufficient','정보 부족').replace('conflicting','근거 불일치').replace('multiple_offers','여러 사업 혼재').replace('redirected','주소 변경').replace('restricted','접근 제한');
const label=(d:MarketingReport['industryDecision'])=>!d?'미확인':d.status==='review'?'판정 보류 · '+reviewLabel(d.reason):trim(d.label);
const evidence=(d:MarketingReport['industryDecision'])=>trim(d?.evidence.map(e=>e.text).slice(0,3).join(' / '),155);
export function makeRecord(r:MarketingReport,revision:string,allowed:boolean,initial?:MarketingReport['industryDecision']):AdminRecord {
 const d=r.industryDecision, w=r.analysisWarnings||[];
 const missing=(key:string):Stage=>{
  if(d?.status==='review'||key==='benchmark'&&d?.status!=='matched')return result('보류','업종 근거 부족 또는 판정 보류');
  const warn=w.find(t=>t.key===key);
  if(warn?.status==='timeout')return result('시간 초과','분석 시간 초과');
  if(warn?.status==='error')return result('실패','분석 중 오류');
  return result('결과 없음','사용 가능한 분석 결과 없음');
 };
 const ds=r.discoverability,c=r.llmCitationTest,k=r.keywordRankTracking,b=r.industryBenchmark,a=r.answerContentPlan;
 const pieces:Stage[]=[];
 if(ds){
  const lowest=[ds.seoFoundation,ds.contentStructure,ds.redundancy,ds.geo,ds.structuredData,ds.eeat,ds.localBrand,ds.aiAnswerability].sort((x,y)=>x.score-y.score)[0];
  pieces.push(result('성공',ds.overallScore+'점 · '+lowest.label+' '+lowest.score+'점',ds.priorityActions?.[0]||lowest.guide||ds.summary));
 }else pieces.push(missing('discoverability'));
 if(c){
  const ok=c.validTests??0, judged=c.citationValidTests??0, total=c.totalTests;
  const cache=c.cacheHit?'저장 결과':'실측';
  pieces.push(result(!ok?'실패':judged===total&&ok===total?'성공':'부분 완료',
   cache+' · 응답 '+ok+'/'+total+' · 언급 '+pct(c.mentionRate)+' · 자사 인용 '+c.totalCited+'/'+judged,
   (judged?'출처를 판정한 '+judged+'건 기준':'인용 여부 판정 불가')+' · '+c.results.slice(0,5).map(t=>t.question+' — '+(t.status==='ok'&&t.citationVerified?(t.cited?'자사 인용':'자사 인용 미확인'):t.status==='unverified'?'출처 미확인':'응답 확인 필요')).join(' / ')));
 }else pieces.push(missing('citation'));
 if(!allowed)pieces.push(result('보류','상업 검색 권한 또는 연동 설정 미충족','네이버 검색 요청 생략 · 미노출로 해석하지 않습니다.'));
 else if(k){
  const count=k.validCount??k.keywords.filter(t=>['found','not_found'].includes(t.observationStatus||'')).length;
  pieces.push(result(!count?'실패':count===k.totalKeywords?'성공':'부분 완료','유효 '+count+'/'+k.totalKeywords+'개 · 발견 '+k.visibleCount+'개',
   k.keywords.map(t=>t.keyword+' '+(t.observationStatus==='found'?t.naverWebRank+'위':t.observationStatus==='not_found'?'관측 범위 내 미발견':'미확인')).join(' / ')));
 }else pieces.push(missing('keywords'));
 if(b){
  const comparable=b.hasSufficientSample&&b.sampleSize>=10&&b.metrics?.length===8;
  const gap=[...(b.metrics||[])].sort((x,y)=>x.gapVsAverage-y.gapVsAverage)[0];
  pieces.push(comparable&&gap?result('성공',b.categoryLabel+' '+b.sampleSize+'곳 · '+gap.label+' '+(gap.gapVsAverage>0?'+':'')+gap.gapVsAverage+'점',
   '표본 평균 대비 · '+b.metrics!.map(m=>m.label+' '+m.gapVsAverage).join(' / ')):result('보류',b.categoryLabel+' · 표본 '+b.sampleSize+'곳',b.sampleSize<10?'비교 표본 최소 10곳 필요':'비교 항목 부족'));
 }else pieces.push(missing('benchmark'));
 if(a){
  const questions=a.questions, AI=a.mode==='ai-assisted',warn=w.find(t=>t.key==='answerContent');
  const mode=warn?.status==='timeout'?'시간 초과 후 기본안':warn?.status==='error'?'오류 후 기본안':AI?'AI 제안':a.mode==='basic'?'기본안':'근거 제한';
  const q=questions.find(t=>t.status!=='supported')||questions[0];
  if(AI&&a.generation?.accepted===3&&questions.length>=3&&!warn){
    const edits=questions.slice(0,3);
    pieces.push(result('성공',['AI 제안',a.primaryKeyword?.term,'3문항',edits[0].question].filter(Boolean).join(' · '),
     [edits[0].placement+' → '+edits[0].steps[0],edits[1].question,edits[2].question,'기존 경로 '+a.generation.priorGate].join(' / ')));
  }else pieces.push(result(!questions.length?'보류':AI&&!warn?'성공':'부분 완료',
   [mode,a.primaryKeyword?.term,questions.length+'문항',q?.question].filter(Boolean).join(' · '),
   q?[a.generation?.reason,q.placement,q.missingFacts.join(', '),q.steps[0]].filter(Boolean).join(' / '):a.notice));
 }else pieces.push(missing('answerContent'));
 const u=new URL(r.url);
 const x=r.diagnosis;
 return {version:1,at:new Date().toISOString(),url:u.origin+u.pathname.slice(0,180),revision,industry:label(d),initial:label(initial||d),basis:evidence(d),previousBasis:evidence(initial||d),
 total:r.overallScore,scores:[x.firstView,x.cta,x.copywriting,x.trust,x.conversionFlow,x.adLanding,x.mobileUx,x.seo],stages:pieces,warnings:w.length};
}
