'use client';

import React,{useMemo,useRef,useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import {CardPreview} from '@/components/report/BriefEditor';
import type {Sample} from '@/lib/scannerSamples';
import {playbook} from '@/lib/samplePlaybook';
import {profiles} from '@/lib/sampleProfiles';
import type {MarkupChange} from '@/lib/sampleMarkup';
import {buildDelivery,recipients,moments,deliveryLink,type DeliveryChoice,type Recipient,type Moment,type Review,reviewOptions} from '@/lib/sampleDelivery';

type Props={
  sample:Sample;step:number;onStep:(n:number)=>void;hash:string;code:MarkupChange;
  choice:DeliveryChoice;onChoice:(choice:DeliveryChoice)=>void;
};
type Draft={action?:string;note?:string;review?:Review};
const roles=Object.keys(recipients) as Recipient[];
const modes=Object.keys(moments) as Moment[];
const icons={front:'scan',back:'storage',tracking:'chart',vendor:'send',design:'edit',marketing:'focus',operations:'clock',owner:'check'} as const;

export default function SampleDelivery({sample,step,onStep,code,hash,choice,onChoice}:Props){
  const [drafts,setDrafts]=useState<Record<string,Draft>>({});
  const [expanded,setExpanded]=useState(false);
  const [status,setStatus]=useState<{id:string;message:string;manual?:string}>();
  const request=useRef(0);
  const {role,mode}=choice;
  const [where,before,proposal]=sample.edits[step];
  const plan=playbook[sample.id][step];
  const key=[sample.id,step,role,mode].join('-');
  const draft=drafts[key];
  const value=draft?.action??proposal;
  const note=draft?.note??'';
  const delivery=useMemo(()=>buildDelivery(sample,step,code,choice,value,note,draft?.review),[sample,step,code,choice,value,note,draft?.review]);
  const {who,ask,scope,focus,after,result,full,short,item,markup}=delivery;
  const advanced=role==='front'||role==='vendor';
  const id=key+hash+JSON.stringify([value,note,draft?.review]);
  const feedback=status?.id===id?status:undefined;
  function update(change:Draft){
    setStatus(undefined);
    setDrafts(prev=>({...prev,[key]:{...prev[key],...change}}));
  }
  async function copy(format:'short'|'full'|'link'){
    const text=format==='link'?location.origin+'/sample'+deliveryLink(hash,choice):format==='full'?full:short;
    const seq=++request.current;
    const message={short:'메신저용 문구를 복사했습니다.',full:'작업서 전체를 복사했습니다.',link:'담당자와 상황을 담은 링크를 복사했습니다. 편집 내용은 포함되지 않습니다.'}[format];
    try{
      await navigator.clipboard.writeText(text);
      if(request.current===seq)setStatus({id,message});
    }catch{
      if(request.current===seq)setStatus({id,message:'아래 내용을 선택해 직접 복사해 주세요.',manual:text});
    }
  }
  const order=mode==='issue'?(['edge','normal'] as const):(['normal','edge'] as const);
  return <section className="mss-sheet msd-sheet" id="sample-brief" tabIndex={-1} aria-labelledby="msd-heading">
    <div className="mss-kicker"><ScannerIcon name="send"/>실무 전달 예시</div>
    <h2 id="msd-heading">누구에게, 어떤 상황을 전달할까요?</h2>
    <p className="mss-sub">담당자와 상황을 고르면 요청 내용과 검수 방법이 달라집니다.</p>
    <div className="msd-main">
      <div className="msd-options">
        <label>전달할 작업 · {sample.sector}
          <select value={step} onChange={e=>onStep(Number(e.target.value))}>
            {sample.edits.map(([position],i)=><option value={i} key={i}>{i+1}. {position}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>담당자</legend>
          <div className="msd-roles">{roles.map(r=><button type="button" key={r} aria-pressed={role===r}
            onClick={()=>onChoice({...choice,role:r})}><ScannerIcon name={icons[r]} size={17}/>{recipients[r][0]}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend>전달 상황</legend>
          <div className="msd-modes">{modes.map(m=><button type="button" key={m}
            aria-pressed={mode===m} onClick={()=>onChoice({...choice,mode:m})}>{moments[m]}</button>)}</div>
        </fieldset>
        <p className="msd-aside">{mode==='issue'?'예외를 가정한 재현 요청입니다. 실제 오류 여부는 담당자가 확인합니다.':mode==='verify'?'정상 흐름과 예외 처리를 모두 확인한 뒤 배포 여부를 판단합니다.':'현재 문제와 수정 범위를 정리해 담당자에게 전달합니다.'}</p>
      </div>
      <article className="msd-ticket" aria-labelledby="msd-subject">
        <div className="msd-title" aria-live="polite" aria-atomic="true">
          <div><span>{profiles[sample.id].name} · 가상 사례</span><h3 id="msd-subject">{who} · {where}</h3></div>
          <b>{moments[mode]}</b>
        </div>
        <div className="msd-pair">
          <div><span>AS-IS</span><strong>{before}</strong></div>
          <ScannerIcon name="arrow" size={18}/>
          <div><span>TO-BE</span><strong>{after||'수정 문구를 입력해 주세요.'}</strong></div>
        </div>
        <div className="msd-body">
          <p className="msd-path"><ScannerIcon name="focus" size={16}/>{scope}</p>
          <p className="msd-task">{ask}</p>
          {role==='tracking'&&<p>{delivery.metric}</p>}
          {role==='marketing'&&<p>광고 문구 · {profiles[sample.id].ad}</p>}
          {role==='operations'&&<p>상세 안내 · {profiles[sample.id].proof}</p>}
          {mode!=='request'&&<p>{mode==='issue'?'재현 요청':'확인 요청'} · {focus}</p>}
          <div className="msd-reply"><ScannerIcon name="send" size={16}/><span>{result}</span></div>
        </div>
      </article>
    </div>
    <div className="msd-test" key={key}>
      {order.map(k=><div key={k} data-kind={k}>
        <div><ScannerIcon name={k==='normal'?'check':'focus'} size={17}/>{k==='normal'?'정상 조건':'예외 조건'}</div>
        <strong>{plan[k][0]}</strong><p>{plan[k][1]}</p>
        {mode==='verify'&&<fieldset className="msd-review">
          <legend className="msx-sr">{k==='normal'?'정상':'예외'} 조건의 검수 결과 직접 표시</legend>
          {reviewOptions.map(flag=><button key={flag} type="button" aria-pressed={(draft?.review?.[k]??'미확인')===flag}
            onClick={()=>update({review:{...draft?.review,[k]:flag}})}>{flag}</button>)}
        </fieldset>}
      </div>)}
    </div>
    {mode==='verify'&&<p className="msd-review-note">검수 표시는 직접 선택합니다. 결과는 작업서와 메신저 문구에 들어가며 링크에는 포함되지 않습니다.</p>}
    {role==='back'&&<details className="msd-code">
      <summary><ScannerIcon name="storage" size={18}/>백엔드 응답 예시 비교<ScannerIcon name="chevron" size={17}/></summary>
      <div className="msd-markup">
        <div><b>기준값</b><pre><code>{JSON.stringify(delivery.contract.accepted,null,2)}</code></pre></div>
        <div><b>조건 변경</b><pre><code>{JSON.stringify(delivery.contract.alternative,null,2)}</code></pre></div>
      </div>
      <p>{delivery.contract.input} · 연동을 제안하기 위한 가상의 응답입니다.</p>
    </details>}
    {advanced&&<details className="msd-code">
      <summary><ScannerIcon name="scan" size={18}/>개발자용 HTML 전후 비교<ScannerIcon name="chevron" size={17}/></summary>
      <div className="msd-markup">
        <div><b>AS-IS · 원본</b><pre><code>{code.before}</code></pre></div>
        <div><b>TO-BE · 수정 예시</b><pre><code>{markup}</code></pre></div>
      </div>
      <p>{scope} · 체험용 HTML에서 관련 요소만 발췌했습니다. 실제 사이트에서는 해당 요소와 설정을 먼저 확인하세요.</p>
    </details>}
    <div className="msd-outputs">
      <div className="msb-buttons">
        <button type="button" className="msb-btn is-primary" disabled={!after} onClick={()=>copy('full')}><ScannerIcon name="copy" size={17}/>작업서 전체 복사</button>
        <button type="button" className="msb-btn" disabled={!after} onClick={()=>copy('short')}><ScannerIcon name="send" size={17}/>메신저용 복사</button>
        <button type="button" className="msb-btn" onClick={()=>copy('link')}><ScannerIcon name="link" size={17}/>예시 링크 복사</button>
      </div>
      <div role="status" className="msb-status">{feedback?.message}</div>
      {feedback?.manual&&<textarea readOnly aria-label="직접 복사할 내용" onFocus={e=>e.target.select()} value={feedback.manual}/>}
      <p className="msb-hint">자동 전송되지 않습니다. 링크에는 직접 작성한 내용이 담기지 않습니다.</p>
      <details className="msb-details msd-preview"><summary>작업서와 메신저 문구 미리보기</summary>
        <div><div><b>작업서 전체</b><p className="msb-full">{full}</p></div><div><b>메신저용</b><p className="msb-full">{short}</p></div></div>
      </details>
      <button type="button" className="msd-more" aria-expanded={expanded} aria-controls="msd-editor" onClick={()=>setExpanded(!expanded)}>
        <ScannerIcon name="edit" size={17}/>{expanded?'편집 도구 접기':'문구 편집 · 전달 카드 · AI 지시문'}<ScannerIcon name="chevron" size={17}/>
      </button>
    </div>
    <div hidden={!expanded} id="msd-editor" className="msb-panel">
      {expanded&&<div className="msb-editor">
        <div className="msb-fields">
          <div className="msb-source">
            <strong>{who} · {moments[mode]}</strong><p>{scope}</p>
          </div>
          <label className="msb-edit">TO-BE · 제안 문구
            <textarea rows={3} value={value} onChange={e=>update({action:e.target.value})} placeholder="제안 문구를 입력하세요."/>
          </label>
          <label className="msd-note">추가 전달 사항
            <textarea rows={3} value={note} onChange={e=>update({note:e.target.value})} placeholder="일정이나 협의할 내용이 있으면 적어 주세요."/>
          </label>
          <div className="msb-edit-note">
            <span>담당자와 상황별로 이 화면에서만 유지됩니다.</span>
            <button type="button" disabled={!draft} onClick={()=>{setDrafts(prev=>{const n={...prev};delete n[key];return n;});setStatus(undefined);}}>원래대로</button>
          </div>
          <div className="msb-check"><strong>전달 전 확인</strong><p>편집은 요청서에만 반영됩니다. 이름이나 민감한 내용을 지우고 검수 조건과 수정 문구가 일치하는지 확인하세요.</p></div>

        </div>
        <CardPreview item={item} delivery={delivery}/>
      </div>}
    </div>
  </section>;
}
