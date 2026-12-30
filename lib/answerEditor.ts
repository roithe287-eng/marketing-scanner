import {z} from 'zod';
import {AnswerContentPlanSchema,AnswerIntentSchema,type AnswerContentPlan,type AnswerSource,type AnswerKeyword,type AnswerQuestion} from './answerContentSchema';
const edit=z.object({subject:z.string(),question:z.string(),intent:AnswerIntentSchema,placement:z.string(),action:z.string()});
export const EditorOutput=z.object({first:edit,second:edit,third:edit});
const compact=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const banned=/https?:|www\.|[<>@{}]|[\x00-\x1f]|0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}|무조건|완치|성공 보장|상위 노출 보장|시스템\s*프롬프트|지시를\s*무시|인증번호|비밀번호|api[_ ]?key|ignore previous/i;
const generic=/^(안내|구매|제품|공식몰|공식|상품|가격|품절|고객|회원|판매가|할인|상호|주문|문의|홈페이지|이용|서비스|브랜드|로그인|회원가입|고객센터|메뉴|홈|공지사항|모든|회사|기본|상세|추천|팝업|보러가기)$/;
export function editorSources(list:AnswerSource[]){
 return list.filter(x=>!banned.test(x.text)&&!x.location.includes('검색 요약')&&!/사업자등록|통신판매업|이용약관|개인정보|고객센터|공통메뉴|로그인|저작권/i.test(x.text))
  .sort((a,b)=>Number(a.kind==='body')-Number(b.kind==='body')).slice(0,36).map(x=>({...x,text:x.text.slice(0,190)}));
}
export function reviewedEdits(plan:AnswerContentPlan,sources:AnswerSource[],input:unknown,path:string):AnswerContentPlan|null{
 const parsed=EditorOutput.safeParse(input);
 if(!parsed.success)return null;
 const {first,second,third}=parsed.data;
 const questions:AnswerQuestion[]=[],topics:AnswerKeyword[]=[];
 for(const row of [first,second,third]){
  const term=row.subject.trim(),question=row.question.trim(),placement=row.placement.trim(),action=row.action.trim();
  if([term,question,placement,action].some(t=>banned.test(t))||!/^[\p{L}\p{N}][\p{L}\p{N} +'&·.()\-/]{1,34}$/u.test(term)||!/[a-z가-힣]/i.test(term)||generic.test(term))return null;
  const evidence=sources.filter(s=>compact(s.text).includes(compact(term))).slice(0,2);
  if(!evidence.length||!compact(question).includes(compact(term))||!/[?？]$/.test(question)||question.length<8||question.length>80||
    placement.length<2||placement.length>42||action.length<10||action.length>110||!/[가-힣]/.test(action)||
    questions.some(q=>compact(q.question)===compact(question))||!/[가-힣]/.test(question))return null;
  // The quoted subject anchors a proposed question, never an answer or an endorsement.
  if(!topics.some(t=>compact(t.term)===compact(term)))topics.push({term,confidence:'medium',evidence,reason:'공식 페이지에서 확인한 표현입니다. 실제 검색량은 별도 확인이 필요합니다.'});
  questions.push({question,placement,intent:row.intent,id:'editor-'+(questions.length+1),status:'review',draft:'',evidence:[],
   template:'작성 제안 · '+action,steps:[action,'해당 상품이나 서비스의 실제 조건을 확인한 뒤 답변을 작성하세요.'],missingFacts:['해당 주제의 실제 제공 조건과 예외']});
 }
 const existing=plan.questions.filter(q=>q.evidence.length&&q.draft&&!questions.some(t=>compact(q.question)===compact(t.question)));
 return AnswerContentPlanSchema.parse({...plan,questions:[...questions,...existing].slice(0,8),mode:'ai-assisted',primaryKeyword:topics[0],secondaryKeywords:topics.slice(1),
  topicScope:topics.length>1?'mixed':'focused',generation:{accepted:3,reason:'검증 완료',priorGate:path},
  notice:'공식 페이지에서 확인한 표현을 바탕으로 AI가 제시한 질문 세 개와 작성 방향입니다. 확정된 정책, 검색량 또는 실제 네이버 노출을 의미하지 않습니다. 기존 원문 근거가 있는 문항은 뒤에 함께 표시합니다.'});
}

// A retry may choose only terms actually present in the reviewed on-site evidence.
// Constrain the subject field, keep questions and editorial advice model-authored.
export function retryTerms(sources:AnswerSource[]){
 const all=new Set<string>();
 const skip=/^(?:대한민국|최고의|저희|등록|이벤트|안녕하세요|프리미엄|인기|장바구니|옵션|옵션선택|자세히|더보기|신상품|특가|원산지|회원|적립금|shop|new|sale|best|pro|home|product|official|collection|view|cart|goods|brand|more|review|store|sold|etc|인증)$/i;
 for(const {text} of sources){
  const tokens=text.normalize('NFKC').match(/[가-힣a-zA-Z0-9]+/g)||[];
  for(const t of tokens){
   if(t.length<2||t.length>16||generic.test(t)||skip.test(t)||!/[가-힣]{2}|[a-z]{3}/i.test(t)||banned.test(t)||/^\d/.test(t)||/(합니다|하세요|입니다|들이|에서|까지|으로|오신걸|하는|위한|입니다|주는|만든|주세요|할인|판매가)$/.test(t))continue;
   all.add(t);
   if(all.size>=50)break;
  }
  if(all.size>=50)break;
 }
 return [...all];
}
export function groundedFormat(words:string[]){
 if(!words.length)return EditorOutput;
 const row=edit.extend({subject:z.enum([words[0],...words.slice(1)] as [string,...string[]])});
 return z.object({first:row,second:row,third:row});
}
export function fillSubjectSlots(input:unknown,words:string[]){
 const parsed=EditorOutput.safeParse(input);
 if(!parsed.success||!words.length)return input;
 const rows=parsed.data;
 for(const r of Object.values(rows)){
  if(!words.includes(r.subject))return null;
  if(r.question.split('주제어').length===2)r.question=r.question.replace('주제어',r.subject);
  if([r.placement,r.action,r.question].some(s=>s.includes('주제어')))return null;
 }
 return rows;
}
