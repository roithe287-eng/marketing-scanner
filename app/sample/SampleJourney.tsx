'use client';

import React,{useState} from 'react';
import type {SampleId} from '@/lib/sampleProfiles';
import ScannerIcon from '@/components/report/ScannerIcon';

type Journey={
  nodes:[string,string,string]; label:string; choices:[string,string]; confirm:string;
  result:[string,string]; note:string; end:string;
};

// Deliberately closed choices. No contact fields, uploads, order or reservation APIs.
const journeys:Record<SampleId,Journey>={
  food:{
    nodes:['상품 확인','인분 선택','금액 확인'],label:'몇 인분이 필요한가요?',
    choices:['2인분 · 1팩','4인분 · 2팩'],confirm:'주문 금액 확인',
    result:['18,900원 + 배송비 3,000원','37,800원 + 배송비 3,000원'],
    note:'소고기와 채소, 육수가 포함된 2인분 세트입니다.',end:'결제 예정 금액',
  },
  beauty:{
    nodes:['제품 확인','사용법·성분','용량 확인'],label:'어떤 용량을 고를까요?',
    choices:['휴대용 20mL','기본 50mL'],confirm:'선택한 제품 확인',
    result:['휴대용 1개 · 12,000원','기본 1개 · 24,000원'],
    note:'세안 후 물기를 닦고 적당량을 펴 바릅니다. 가상 제품의 전성분은 정제수, 글리세린, 스쿠알란입니다.',end:'선택한 보습 크림',
  },
  clinic:{
    nodes:['초진 안내','날짜 선택','예약 확인'],label:'진료를 원하는 날짜를 선택하세요.',
    choices:['6일 월요일','7일 화요일'],confirm:'예약 내용 확인',
    result:['6일 월요일 오전 10시','7일 화요일 오후 2시'],
    note:'평일 접수는 17시 30분까지입니다. 일정을 확인한 뒤에 예약을 확정합니다.',end:'확정 전 일정',
  },
  property:{
    nodes:['방문 안내','희망일 선택','신청 확인'],label:'언제 모델하우스를 방문하시겠어요?',
    choices:['11일 토요일','12일 일요일'],confirm:'방문 신청 내용 확인',
    result:['11일 토요일 오후 1시','12일 일요일 오전 11시'],
    note:'방문 장소는 모델하우스입니다. 희망일을 접수하면 담당자가 가능한 시간을 확인합니다.',end:'방문 희망 일정',
  },
  education:{
    nodes:['강의 안내','일정 선택','문의 확인'],label:'상담할 수업 일정을 선택하세요.',
    choices:['평일 저녁','주말 오전'],confirm:'문의 내용 확인',
    result:['평일 저녁 7시 입문반의 다음 수업 일정을 알고 싶습니다.','주말 오전 10시 입문반의 다음 수업 일정을 알고 싶습니다.'],
    note:'입문반은 두 시간 동안 진행합니다. 노트북과 광고 계정이 필요합니다.',end:'전송 전 문의 문구',
  },
  b2b:{
    nodes:['견적 안내','도면 선택','요청 확인'],label:'예시 도면을 선택하세요.',
    choices:['case.step · 8MB','cover.stl · 5MB'],confirm:'견적 요청 내용 확인',
    result:['case.step · 8MB','cover.stl · 5MB'],
    note:'STEP·STL 형식의 20MB 이하 도면만 받습니다. 접수 후 담당자가 제작 범위를 검토합니다.',end:'첨부 도면과 수량',
  },
};

// Toggle only the fictional constraint. Selecting a valid alternative keeps
// the constraint visible so the user can compare availability and recover.
const problems:Record<SampleId,[trigger:string,label:string,explanation:string]>={
  food:['재고가 1팩이라면','2팩 주문 불가','1팩만 남았습니다. 2인분으로 변경하면 배송비 포함 21,900원입니다.'],
  beauty:['50mL가 품절이라면','50mL 품절','전성분과 사용법은 그대로 볼 수 있습니다. 구매 가능한 20mL를 선택해 보세요.'],
  clinic:['예약 시간이 마감됐다면','7일 오후 2시 마감','예약이 확정되지 않았습니다. 6일 월요일 오전 10시로 다시 선택해 보세요.'],
  property:['일요일 접수가 마감됐다면','12일 일요일 마감','희망일이 접수되지 않았습니다. 11일 토요일 오후 1시를 선택해 보세요.'],
  education:['주말반 모집이 끝났다면','주말 오전반 마감','평일 저녁을 선택하면 오후 7시 입문반 문의 문구로 바뀝니다.'],
  b2b:['21MB 도면을 선택했다면','첨부 용량 초과','20MB 이하의 STEP 또는 STL 파일을 선택하세요. 입력한 수량은 그대로 유지됩니다.'],
};

export default function SampleJourney({site}:{site:SampleId}){
  const path=journeys[site];
  const [choice,setChoice]=useState<0|1>(0);
  const [quantity,setQuantity]=useState(1);
  const [done,setDone]=useState(false);
  const [problem,setProblem]=useState(false);
  const [rejected,setRejected]=useState(false);
  const file=site==='b2b';
  const blocked=problem&&(file?rejected:choice===1);
  const [trigger,label,explanation]=problems[site];
  function toggleProblem(){
    setProblem(!problem);setDone(false);
    if(file)setRejected(!problem);
    else if(!problem)setChoice(1);
  }
  const total=site==='food'?((choice+1)*18900+3000).toLocaleString('ko-KR')+'원':'';
  const result=path.result[choice]+(site==='b2b'?' · '+quantity+'개':'');
  return <div className="mss-journey" role="region" aria-label="수정한 버튼의 다음 화면" id="mss-journey" tabIndex={-1}>
    <div className="mss-kicker"><ScannerIcon name="focus" size={18}/> 수정한 버튼의 다음 화면</div>
    <ol aria-label="버튼 이후의 고객 동선">
      {path.nodes.map((node,i)=><li key={node} aria-current={i===(done?2:1)?'step':undefined} data-past={i<(done?2:1)}>
        <span>{i<(done?2:1)?<ScannerIcon name="check" size={16}/>:i+1}</span>{node}
      </li>)}
    </ol>
    <div className="msd-sim">
      <button type="button" aria-pressed={problem} onClick={toggleProblem}>
        <ScannerIcon name={problem?'reset':'focus'} size={17}/>{problem?'정상 조건으로 복원':'예외 체험 · '+trigger+'?'}
      </button>
      {problem&&<span>{label}</span>}
    </div>
    <div className="mss-sandbox" data-blocked={blocked}>
      <div role="group" aria-label={path.label}>
        <strong>{path.label}</strong>
        <p>{path.note}</p>
        <div className="mss-variants">
          {path.choices.map((s,i)=><button key={s} type="button" aria-pressed={!rejected&&choice===i} disabled={problem&&!file&&i===1}
            onClick={()=>{setChoice(i===0?0:1);setRejected(false);setDone(false);}}>{s}{problem&&!file&&i===1?' · 불가':''}</button>)}
        </div>
        {file&&rejected&&<p>선택한 예시 파일 · model.step · 21MB</p>}
        {site==='b2b'&&<div className="mss-qty">
          <span>희망 수량</span>
          <button type="button" aria-label="수량 줄이기" disabled={quantity===1} onClick={()=>{setQuantity(quantity-1);setDone(false);}}>−</button>
          <b>{quantity}개</b>
          <button type="button" aria-label="수량 늘리기" disabled={quantity===99} onClick={()=>{setQuantity(quantity+1);setDone(false);}}>＋</button>
        </div>}
      </div>
      <div className="mss-run">
        <div role="status" aria-atomic="true">
          {blocked?<><span>다시 선택해 주세요</span><strong>{label}</strong><p>{explanation}</p></>:<>
          <span>{total?path.end:done?path.end:'선택 내용'}</span>
          <strong>{total||result}</strong>{total&&<p>{result}</p>}
          {done&&<p className="mss-done"><ScannerIcon name="check" size={16}/> 확인 완료 · 실제 접수나 결제는 진행되지 않습니다.</p>}
          </>}
        </div>
        <button className="msb-btn" type="button" onClick={event=>{
          if(blocked){
            const option=event.currentTarget.closest('.mss-sandbox')?.querySelector<HTMLButtonElement>('.mss-variants button:not(:disabled)');
            option?.focus();return;
          }
          setDone(v=>!v);
        }}>
          {blocked?(file?'도면 다시 선택하기':'다른 옵션 선택하기'):done?'다시 선택하기':path.confirm}<ScannerIcon name={blocked||done?'reset':'arrow'} size={16}/>
        </button>
      </div>
    </div>
    <p className="mss-caption">가상 동작 예시입니다. 선택 내용은 저장하거나 외부로 전송하지 않습니다.</p>
  </div>;
}
