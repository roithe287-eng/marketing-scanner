"use client";
import React, { useState } from 'react';
import { AD_BUDGET_NOTE, calculateAdBudget } from '@/lib/adBudgetScenario';
const fields = [['spend', '동일 기간 광고비 (원)'], ['conversions', '동일 기간 전환 수 (건)'], ['targetCpa', '직접 정한 목표 CPA (원)']] as const;
const money = (value: number | null, empty: string) => value === null ? empty : `${Math.round(value).toLocaleString('ko-KR')}원`;
export default function AdWasteCalculator() {
    const [input, setInput] = useState({ spend: '', conversions: '', targetCpa: '' });
    const result = calculateAdBudget(input);
    const emptyValue=(...keys:(keyof typeof input)[])=>{
        if(keys.some(key=>result.fieldErrors[key]))return '입력값 확인';
        return result.values.conversions===0?'전환 0건 · 산출 불가':'입력 후 계산';
    };
    const metrics=[
        ['입력 실적 기준 CPA',money(result.cpa,emptyValue('spend','conversions'))],
        ['같은 전환 수의 목표 예산',money(result.targetSpend,emptyValue('conversions','targetCpa'))],
        ['현재 광고비 − 목표 예산',money(result.difference,emptyValue('spend','conversions','targetCpa'))],
    ];
    const currentSpend=result.values.spend;
    const targetSpend=result.targetSpend;
    const comparable=currentSpend!==null&&targetSpend!==null&&result.difference!==null;
    const scale=Math.max(currentSpend??0,targetSpend??0);
    return <section className="report-simulation jm-card p-5 md:p-7">
  <h3 className="text-xl md:text-2xl font-extrabold">내 실적과 목표 CPA로 확인하는 예산 시나리오</h3>
  <p className="mt-3 text-base leading-7">{AD_BUDGET_NOTE}</p>
  <div className="grid gap-4 md:grid-cols-3 mt-5">{fields.map(([key, label]) => <label key={key} className="min-w-0 font-bold">{label}<input className="mt-2 w-full min-w-0 rounded-xl border p-3 text-base font-normal" type="number" min="0" max="1000000000000" aria-invalid={!!result.fieldErrors[key]} step={key === 'conversions' ? 1 : 'any'} inputMode={key==='conversions'?'numeric':'decimal'} value={input[key]} onChange={e => {const value=e.currentTarget.value;setInput(prev => ({ ...prev, [key]:value }));}}/></label>)}</div>
  {!!result.errors.length && <p role="alert" className="mt-3 text-red-700">{result.errors.join(' ')}</p>}
  {result.values.conversions === 0 && !result.errors.length && <p className="mt-3">전환이 0건이면 CPA와 예산 차이를 계산할 수 없습니다.</p>}
  <dl className="grid gap-3 md:grid-cols-3 mt-5" aria-live="polite">{metrics.map(([label, value], i) => <div key={label} className={`min-w-0 rounded-2xl p-4 text-center ${i === 0 ? 'bg-sky-50' : i === 1 ? 'bg-violet-50' : 'bg-lime-50'}`}><dt className="text-sm font-bold leading-6">{label}</dt><dd className="mt-2 text-xl font-extrabold tabular-nums break-words">{value}</dd></div>)}</dl>
  {comparable&&scale>0&&<figure className="budget-comparison" id="budget-scenario-bars" data-reading-topic="현재 광고비와 목표 예산 비교" data-reading-terms="목표 CPA 전환당 비용 시나리오" data-reading-graphic="budget-bars">
    <figcaption>같은 전환 수에서 비교한 광고비</figcaption>
    <dl>{[{label:'현재 광고비',value:currentSpend},{label:'목표 CPA 적용 예산',value:targetSpend}].map((row,i)=><div key={row.label}>
      <dt>{row.label}</dt><dd><strong>{money(row.value,'')}</strong><span aria-hidden="true"><i data-current={i===0||undefined} style={{width:(row.value/scale*100)+'%'}}/></span></dd>
    </div>)}</dl>
    <p>같은 눈금에서 비교한 입력값과 가정값입니다.</p>
  </figure>}
  <details className="mt-5"><summary className="simple-report-summary font-bold cursor-pointer"><span>계산식과 해석 범위</span></summary><div className="mt-3 space-y-2 text-base leading-7"><p>CPA = 광고비 ÷ 전환 수. 목표 예산 = 직접 정한 목표 CPA × 현재 전환 수.</p><p>차이가 양수면 목표 조건에서 필요한 예산이 작고, 음수면 더 큽니다. 같은 전환 수 유지와 목표 CPA 달성을 가정한 산술값이며, 개선 작업이 이 차이를 실현한다는 예측이 아닙니다.</p><p>목표 CPA의 실현 가능성은 실제 캠페인 실험으로 확인하세요. 입력값은 화면에만 유지되며 공유·PDF에는 저장되지 않습니다.</p></div></details>
 </section>;
}
