import type {AnswerContentPlan,AnswerIntent} from './answerContentSchema';

type ServiceRule={suffix:string;match:RegExp;prefer?:RegExp};

// One shared rule for each generic question, for both new and retained reports.
// A consultation audience is not a sequence. "추가 검증" is not a change policy.
export const serviceQuestions={
  scope:{
    suffix:'에서 확인할 제공 범위와 제외 항목은 무엇인가요?',
    match:/제공\s*(?:범위|대상|항목|서비스|내용|합니다|해|되는)|(?:작업|업무|실행|지원|검토|검수|진단|조사|운영|포함|적용|이용|서비스)\s*범위|포함|제외|커리큘럼|주제|게시판/,
    prefer:/포함.{0,30}(?:별도|제외)|(?:별도|제외).{0,30}포함/,
  },
  price:{
    suffix:'의 비용 산정 기준과 포함·별도 항목은 무엇인가요?',
    match:/비용|요금|견적|수강료|수수료|유료|무료|가격(?!\s*혜택)/,
    prefer:/(?:비용|요금|견적|수강료|수수료|가격).{0,55}(?:따라|산정|달라|계산|기준|다릅|\d[\d,]*\s*원)/,
  },
  process:{
    suffix:' 이용은 어떤 절차로 확인하고 진행하나요?',
    prefer:/(?:신청|계약|예약|접수|상담|결제)\s*(?:[전후]|이후|이전|완료)|→/,
    match:/(?:신청|상담|접수|예약|계약|제출|결제|확정|이용|시작|검토|배정|등록)\s*(?:하기\s*)?(?:이후|이전|직후|완료|방법|과정|부터|까지|[전후](?:에|에는|부터|\s|,|$))|(?:절차|단계|순서)\s*[:：].{0,30}(?:신청|상담|접수|예약|계약|진행|제출|방문)|(?:신청|접수|상담|예약|제출|방문|계약).{0,22}(?:배정|확정|안내를 받|→|한 (?:뒤|다음))|(?:정리|제출|신청|확인|준비|작성|선택|배정)한 (?:뒤|다음).{0,28}(?:확인|진행|검토|신청|접수|제출|상담)|(?:단계|먼저|이후|다음으로|마지막으로).{0,24}(?:신청|접수|예약|계약|제출|방문|발송|배정|결제)/,
  },
  proof:{
    suffix:' 안내의 근거와 최신 조건은 어디에서 확인하나요?',
    match:/(?:작성자|작성일|발행일|발행처|담당자|담당\s*(?:부서|기관|부처)|출처|경력|이력|원문|확인일|기준일|검수일|수정일|갱신일|업데이트)\s*[:：]\s*[^\s\[\]]|(?:작성|발행|수정|갱신|확인|등록|검수|개정|업데이트|기준)일?\s*\d{4}[.년/-]|[0-9]년\s*\d{1,2}월.{0,12}(?:기준|갱신|발행|수정|공고)|\d+년\s*(?:이상\s*)?경력|(?:담당\s*(?:부서|기관|부처)|공고문|원문|출처|원자료).{0,24}(?:게시|확인|보기|제공|표시|바로가기|공개|첨부|참조|참고|문의)|(?:원문|공고|자료실|공지사항)에서.{0,18}확인/,
  },
  choice:{
    suffix:' 선택 시 어떤 조건을 같은 기준으로 비교해야 하나요?',
    prefer:/(?:형식|조건|유형|수량|종류|목적|기간|지역|방식|옵션|대상|비용|요금).{0,28}에 따라.{0,30}(?:달라|다르|상이)|선택 기준|장단점/,
    match:/(?:범위|조건|요금|가격(?!\s*혜택)|항목|상품|옵션|형태|유형|차이|목적|선택지).{0,18}비교|선택\s*(?:기준|방법|시|조건|할 때)|차이|다릅|다른 점|에 따라.{0,30}(?:달라|다르|상이)|구분해|별로.{0,15}(?:다르|상이)|장단점/,
  },
  care:{
    suffix:' 이용 중 변경·중단·추가 확인은 어떻게 안내하나요?',
    match:/(?:취소|중단|해지|해약|환불|연기|철회|재개|갱신|변경)(?:은|는|이|가|을|를|도)?\s*(?:시(?:\s|,|에)|신청|방법|절차|요청|접수|조건|기한|규정|기준|가능|불가|안내|수수료|처리|정책|할|하려|된 경우|필요(?:하|한)|가능한|하실|됩니다|하시면|하시려면|해\s*주세요|원할|원하|희망)|(?:취소|중단|해지|환불|변경)(?:은|는|이|가|을|를)?[^.·]{0,42}(?:까지|전날|이내|영업일|신청서|가능합|불가합|협의|담당자에게|고객센터|문의해)|(?:전날|이전|이내|당일|까지|고객센터|담당자에게)[^.·]{0,20}(?:취소|해지|중단|변경|환불)|(?:수정|정정|추가)\s*(?:요청|신청|접수|절차|방법)/,
  },
} satisfies Partial<Record<AnswerIntent,ServiceRule>>;

// Keep the best service answer independent of which detail page finished first.
export function serviceRule(intent:AnswerIntent,question:string):ServiceRule|undefined{
  if(!Object.hasOwn(serviceQuestions,intent))return;
  const rule=serviceQuestions[intent as keyof typeof serviceQuestions];
  if(question.endsWith(rule.suffix))return rule;
}

// Only recheck generated templates whose drafts consist entirely of saved quotes.
// Industry-specific questions and the original stored report stay intact.
export function recheckServiceEvidence(plan:AnswerContentPlan){
  let changed=false;
  const questions=plan.questions.map(q=>{
    if(!q.evidence.length||!q.explanation||
      q.draft!==q.evidence.map(e=>e.text).join('\n'))return q;
    const rule=serviceRule(q.intent,q.question);
    if(!rule)return q;
    const evidence=q.evidence.filter(e=>rule.match.test(e.text));
    if(evidence.length===q.evidence.length)return q;
    changed=true;
    return {...q,evidence,draft:evidence.map(e=>e.text).join('\n'),status:evidence.length?'partial' as const:'review' as const};
  });
  return changed?{...plan,questions}:plan;
}
