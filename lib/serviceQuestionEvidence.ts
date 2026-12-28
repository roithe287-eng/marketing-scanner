import type {AnswerContentPlan,AnswerIntent} from './answerContentSchema';

// One shared rule for each generic question, for both new and retained reports.
// A consultation audience is not a sequence. "추가 검증" is not a change policy.
export const serviceQuestions={
  process:{
    suffix:' 이용은 어떤 절차로 확인하고 진행하나요?',
    match:/절차|단계|순서|→|(?:신청|상담|접수|예약|계약|제출|결제|확정|이용|시작|검토)\s*(?:하기\s*)?(?:이후|이전|직후|완료|방법|과정|부터|까지|[전후](?:에|에는|부터|\s|,|$))|진행\s*(?:방법|과정|방식|순서)|(?:신청|접수|상담).{0,20}(?:배정|확정|안내를 받)/,
  },
  proof:{
    suffix:' 안내의 근거와 최신 조건은 어디에서 확인하나요?',
    match:/작성자|작성일|발행일|발행처|담당\s*(?:부서|기관|부처)|담당자\s*[:：]|원문|원자료|출처|공고|경력|이력|사례|등록일|확인일|수정일|갱신일|업데이트|개정일|검수일|기준일|[0-9]년\s*\d{1,2}월.{0,10}기준/,
  },
  choice:{
    suffix:' 선택 시 어떤 조건을 같은 기준으로 비교해야 하나요?',
    match:/비교|선택\s*(?:기준|방법|시|조건|할 때)|차이|다릅|다른 점|에 따라.{0,30}(?:달라|다르|상이)|구분해|별로.{0,15}(?:다르|상이)|장단점/,
  },
  care:{
    suffix:' 이용 중 변경·중단·추가 확인은 어떻게 안내하나요?',
    match:/취소|중단|해지|해약|환불|연기|철회|재개|갱신|변경\s*(?:시|신청|방법|절차|요청|조건|사항|기한|기준|가능|불가|안내|수수료|할|하려|되는|된 경우)|(?:일정|예약|계약|기간|요금|주문|신청|서비스|수강|조건|날짜|인원|내용|시간)\s*(?:을|를|이|가)?\s*변경|(?:수정|정정|추가)\s*(?:요청|신청|접수|절차|방법)/,
  },
} satisfies Partial<Record<AnswerIntent,{suffix:string;match:RegExp}>>;

// Only recheck generated templates whose drafts consist entirely of saved quotes.
// Industry-specific questions and the original stored report stay intact.
export function recheckServiceEvidence(plan:AnswerContentPlan){
  let changed=false;
  const questions=plan.questions.map(q=>{
    if(!Object.hasOwn(serviceQuestions,q.intent)||!q.evidence.length||!q.explanation||
      q.draft!==q.evidence.map(e=>e.text).join('\n'))return q;
    const rule=serviceQuestions[q.intent as keyof typeof serviceQuestions];
    if(!q.question.endsWith(rule.suffix))return q;
    const evidence=q.evidence.filter(e=>rule.match.test(e.text));
    if(evidence.length===q.evidence.length)return q;
    changed=true;
    return {...q,evidence,draft:evidence.map(e=>e.text).join('\n'),status:evidence.length?'partial' as const:'review' as const};
  });
  return changed?{...plan,questions}:plan;
}
