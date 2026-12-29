import {briefingNotice,briefingSummary,questionResult,planQuestions} from './naverBriefingReview';
import type {MarketingReport} from './reportSchema';
import type {ReportBlock} from './reportDocument';
import {buildSourceLibrary,resolveEvidence} from './reportContent';
import type {AnswerSource} from './answerContentSchema';
import {buildHospitalPlaceReview} from './hospitalPlace';
import {buildLocalPriority,localPriorityBlocks} from './localPriority';
import {buildLocalPlaceReview} from './localPlaceReview';
import {buildLocalPlaceDocument} from './localPlaceDocument';
import {ANSWER_CONTENT_TITLE,ANSWER_STATUS,answerQuestionText} from './answerContent';
export function buildAnswerContentDocument(report:MarketingReport,opportunityFirst=false,library=buildSourceLibrary(report)):ReportBlock[]{
  const place=buildHospitalPlaceReview(report.siteDiagnostics),local=buildLocalPlaceReview(report.siteDiagnostics);
  const placeBlocks:ReportBlock[]=[...localPriorityBlocks(buildLocalPriority(report,local,place)),...buildLocalPlaceDocument(report,local)];
  const plan=report.answerContentPlan;if(!plan)return placeBlocks;
  const summary=briefingSummary(report);
  const briefing:ReportBlock[]=summary?[
    {kind:'heading',text:'네이버 AI 브리핑'},
    {kind:'body',text:summary.brand+' · '+summary.site+' · '+summary.provider},
    {kind:'body',text:'브랜드 언급 '+summary.mention+' · 자사 홈페이지 인용 '+summary.citation},
    {kind:'body',text:summary.coverage},
    {kind:'body',text:summary.basis},
    ...planQuestions(plan).map(({question})=>({kind:'body' as const,text:question+' · '+questionResult(summary.rows.find(r=>r.question===question))})),
  ]:[];
  const location=(e:AnswerSource)=>resolveEvidence(library,{url:e.url||plan.targetUrl,text:e.text,legacyBody:e.kind==='body'&&!e.location.startsWith('보완 원문'),locator:e.selector||e.location,metadata:e.kind==='title'||e.kind==='description',visible:e.kind==='body'&&(!e.url||e.url===plan.targetUrl||e.location.startsWith('보완 원문'))}).href||undefined;
  const scope:ReportBlock[]=[{kind:'body',text:plan.notice},{kind:'body',text:`분석 범위: ${plan.scope==='submitted-page-and-business'?'입력 페이지·자사 상세·이용안내':plan.scope==='submitted-page-and-products'?'입력 페이지·자사 상품 표본':'입력 페이지'} · ${summary?'브리핑 결과는 별도 집계':'실제 네이버 노출 미측정'} · ${plan.mode==='ai-assisted'?'페이지 맞춤 질문':plan.mode==='limited'?'제한된 내용으로 작성':'기본 질문 가이드'}`},{kind:'body',text:`분석 URL: ${plan.targetUrl}`,href:plan.targetUrl}];
  const blocks:ReportBlock[]=[...placeBlocks,...briefing,{kind:'heading',text:ANSWER_CONTENT_TITLE},...(!summary?[{kind:'body' as const,text:briefingNotice}]:[]),...(opportunityFirst?[{kind:'body' as const,text:'대표 주제에서 고객의 질문을 고르고, 홈페이지에서 답할 내용을 구체화하세요.'}]:scope)];
  if(!plan.primaryKeyword){blocks.push({kind:'body',text:'대표 키워드를 판단할 페이지 내용이 부족합니다. 대표 상품·서비스가 있는 상세 페이지로 재진단해 주세요.'});if(opportunityFirst)blocks.push(...scope);return blocks;}
  for(const [index,k] of [plan.primaryKeyword,...plan.secondaryKeywords].entries()){
    blocks.push({kind:'subheading',text:`${index===0?'대표':'보조'} 키워드: ${k.term}`},{kind:'body',text:k.reason});
    for(const e of k.evidence)blocks.push({kind:'body',text:`${e.location}: ${e.text}`,href:location(e)});
  }
  if(plan.topicScope==='mixed')blocks.push({kind:'body',text:'여러 주제가 섞여 있습니다. 선택한 대표 키워드는 이 페이지의 후보이며, 상품·서비스별 상세 페이지에서도 확인하세요.'});
  for(const [i,q] of plan.questions.entries()){
    blocks.push({kind:'subheading',text:`추천 질문 ${i+1} · ${ANSWER_STATUS[q.status]}`},{kind:'body',text:answerQuestionText(q)},{kind:'body',text:`수정 위치 제안: ${q.placement}`});
    if(q.draft&&q.missingFacts.length&&!q.explanation)blocks.push({kind:'body',text:`추가 작성 형식 (대괄호 확인 후 사용): ${q.template}`});
    for(const e of q.evidence)blocks.push({kind:'body',text:`원문 위치: ${e.location}${e.selector?` · ${e.selector}`:''}`,href:location(e)});
    q.steps.forEach((s,j)=>blocks.push({kind:'body',text:`${j+1}. ${s}`}));
  }
  if(opportunityFirst)blocks.push({kind:'subheading',text:'질문 구성 방식과 확인 범위'},...scope);
  return blocks;
}
