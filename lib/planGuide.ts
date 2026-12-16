import {agencyBenefit, agencyPlanId, formatWon, getScannerPlan, scannerPlans} from './pricing';

export type Plan = typeof scannerPlans[number];
export const monthlyPlans = scannerPlans.filter(p=>p.monthly);
export const maxPublishedCount = Math.max(...monthlyPlans.map(p=>p.count));
export const planName = (plan:Plan) => plan.monthly ? plan.name : plan.id==='volume'?plan.name:plan.name+' · '+plan.label;
export function suggestedPlan(count:number,pdf:boolean):Plan {
  if(!Number.isSafeInteger(count)||count<1)throw new RangeError('진단 횟수를 확인하세요.');
  if(count===1)return getScannerPlan(pdf?'single-pdf':'single')!;
  return monthlyPlans.filter(plan=>plan.count>=count).sort((a,b)=>a.price-b.price)[0]??getScannerPlan('volume')!;
}
export function unitCost(price:number,count:number){
  return (price%count?'약 ':'')+formatWon(Math.round(price/count))+'원';
}
// This is a draft for review. Do not include account information, free text or activation links.
export function planReply(id?:string) {
  const plan=getScannerPlan(id);
  const terms=plan?.price!=null
    ?planName(plan)+' 이용료는 '+(plan.monthly?'월 ':'')+formatWon(plan.price)+'원(부가세 포함)입니다. '+
      (plan.monthly?'매월 '+plan.count+'회 진단과 PDF 다운로드가 포함됩니다.':plan.pdf?'결과를 PDF로 다운로드할 수 있습니다.':'결과는 화면에서 확인하실 수 있습니다.')
    :id===agencyPlanId?agencyBenefit+' 대상인지 확인해 드리겠습니다.':'필요한 진단 횟수와 PDF 제공 범위를 함께 확인해 드리겠습니다.';
  return ['안녕하세요. 마케팅스캐너 이용 문의 감사합니다.',terms,
    '진단하실 사이트와 이용 희망 기간을 알려 주시면 확인 후 안내드리겠습니다. 문의 접수만으로 결제되지는 않습니다.'].join('\n\n');
}
