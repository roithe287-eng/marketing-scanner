import {briefAIInstruction, shareText, type BriefRole, type ScannerBrief} from './scannerBrief';
import type {Sample} from './scannerSamples';
import type {MarkupChange} from './sampleMarkup';
import {profiles} from './sampleProfiles';
import {playbook} from './samplePlaybook';
import {contracts} from './sampleContracts';

export const recipients={
  front:['프론트엔드','개발자','수정한 요소와 모바일·PC 동작 화면'],
  back:['백엔드','개발자','개인정보를 뺀 정상 응답과 예외 응답 예시'],
  tracking:['데이터 분석','개발자','테스트 방문의 이벤트 순서와 중복 여부'],
  vendor:['외주 개발사','개발자','변경 범위·예상 일정·미리보기와 복구 방법'],
  design:['디자이너','디자이너','모바일·PC의 기본 상태와 예외 상태 시안'],
  marketing:['마케터','마케터','광고와 도착 화면을 나란히 놓은 문구 대조본'],
  operations:['운영 담당자','운영 담당자','관리 화면의 기준값과 게시 화면 대조 결과'],
  owner:['의사결정자','의사결정자','진행 또는 보류 결정과 승인 범위'],
} as const satisfies Record<string,readonly [string,BriefRole,string]>;
export const moments={request:'수정 요청',issue:'오류 재현',verify:'배포 검수'} as const;
export type Recipient=keyof typeof recipients;
export type Moment=keyof typeof moments;
export const reviewOptions=['미확인','통과','재검토'] as const;
export type Review=Partial<Record<'normal'|'edge',typeof reviewOptions[number]>>;
export type DeliveryChoice={role:Recipient;mode:Moment};
export const defaultChoice:DeliveryChoice={role:'front',mode:'request'};

export function parseDelivery(hash:string):DeliveryChoice|null{
  const params=new URLSearchParams(hash.split('?')[1]);
  const role=params.get('role'),mode=params.get('mode')||'request';
  return role&&Object.hasOwn(recipients,role)&&Object.hasOwn(moments,mode)?
    {role:role as Recipient,mode:mode as Moment}:null;
}

export function deliveryLink(hash:string,choice:DeliveryChoice){
  // The input is a canonical sampleHash. Rebuild from only fixed options.
  const [id,raw]=hash.split('?');
  if(!/^#(food|beauty|clinic|property|education|b2b)-[0-2]$/.test(id))throw new Error('Invalid sample');
  const params=new URLSearchParams(raw),clean=new URLSearchParams();
  for (const key of ['axis','applied']) {
    const value=params.get(key);
    if(value&&/^[0-7]$/.test(value))clean.set(key,value);
  }
  clean.set('role',choice.role);
  clean.set('mode',choice.mode);
  return id+'?'+clean;
}

const success:Record<Sample['id'],string>={
  food:'결제 승인',beauty:'결제 승인',clinic:'예약 확정',property:'방문 신청 접수',education:'문의 접수',b2b:'견적 요청 접수',
};
const rules:Record<Sample['id'],string>={
  food:'상품 관리에서 팩당 인분·구성·냉장 배송비를 대조해 주세요.',
  beauty:'승인 제품 라벨과 용량별 상품 옵션·재고를 대조해 주세요.',
  clinic:'진료 일정표에서 평일 접수 마감·휴진일·예약 가능 시간을 확인해 주세요.',
  property:'승인된 면적별 자료와 모델하우스 위치·방문 정원을 대조해 주세요.',
  education:'강의 계획에서 입문반 시간·준비물·모집 상태를 확인해 주세요.',
  b2b:'견적 접수 기준에서 허용 형식·용량·필수 수량을 확인해 주세요.',
};

function uiTask(sample:Sample,step:number){
  const p=profiles[sample.id];
  if(step===0){
    const meta=p.missing==='title'?'title과 og:title':p.missing==='description'?'description과 og:description':'검색·공유 제목과 설명';
    return '첫 화면 h1을 수정하고 초기 HTML에 '+meta+' 값을 반영해 주세요. 다른 상세 페이지의 값은 유지해 주세요.';
  }
  if(step===1)return '상세 제목 아래 안내 문구를 바꾸고 '+({
    alt:'대표 이미지에 “'+p.alt+'” 대체 문구를 지정해 주세요.',
    size:'대표 이미지에 width="640"과 height="480"을 지정해 로딩 중 자리를 확보해 주세요.',
    responsive:'이미지 srcset에 320w·640w 두 파일을 연결하고 작은 화면에서도 안내가 읽히는지 확인해 주세요.',
  })[p.media];
  return ({
    anchor:'첫 버튼의 href를 #missing에서 #choose로 바꾸고 클릭과 Enter 모두 ‘'+p.next+'’ 영역으로 이동하도록 연결해 주세요.',
    label:'‘'+p.input+'’ 항목을 placeholder에만 두지 말고 label의 for="entry"를 입력란 id="entry"와 연결해 주세요. 입력 후에도 이름을 유지해 주세요.',
    type:'‘'+(sample.id==='clinic'?'일정 확인':'도면 선택')+'’ 보조 버튼에 type="button"을 지정해 주세요. 선택 단계에서 폼이 제출되지 않게 하고 최종 제출은 분리해 주세요.',
  })[p.field];
}

export function buildDelivery(sample:Sample,step:number,code:MarkupChange,choice:DeliveryChoice,edit?:string,note='',review:Review={}){
  const {role,mode}=choice;
  const [who,baseRole,deliverable]=recipients[role];
  const p=profiles[sample.id],plan=playbook[sample.id][step];
  const [where,before,proposal,reason,done]=sample.edits[step];
  const after=shareText(edit??proposal);
  const path='/'+p.host.split('/').slice(1).join('/');
  const scope=path+' · '+where;
  const message=shareText(note);
  const [action]=plan.normal,[exception,fallback]=plan.edge;
  const contract=contracts[sample.id][step];
  const responses='응답 설계 예시 · '+contract.input+'\n기준값  '+JSON.stringify(contract.accepted)+'\n조건 변경  '+JSON.stringify(contract.alternative);
  const verdict=mode==='verify'?'직접 표시한 검수 결과 · 정상 '+(review.normal??'미확인')+' / 예외 '+(review.edge??'미확인'):'';
  const reasonToHold=mode!=='verify'?'':(review.normal==='재검토'||review.edge==='재검토')?'재검토 항목을 수정한 뒤 다시 확인해 주세요.':
    (review.normal==='통과'&&review.edge==='통과')?'두 항목의 확인 근거를 회신해 주세요.':'미확인 항목을 점검한 뒤 결과를 공유해 주세요.';
  const metric=plan.signal+'입니다. 같은 방문 안에서 선행 조건을 만족한 방문을 분모로, 그 뒤 해당 행동까지 한 방문을 분자로 한 번씩 셉니다.';
  const tasks:Record<Recipient,string>={
    front:uiTask(sample,step),
    back:plan.data,
    tracking:'추천 이벤트 · '+plan.event+'\n해당 행동이 확인된 순간에 기록해 주세요. '+success[sample.id]+' 건수에서 단순 노출과 첫 클릭은 제외하세요. 개인정보·입력값·파일명은 보내지 마세요.',
    vendor:'‘'+where+'’의 문구와 연결 설정을 함께 견적에 넣어 주세요. '+uiTask(sample,step)+' 관리자에서 가능한 범위와 별도 개발 범위를 나눠 주세요.',
    design:plan.layout,
    marketing:plan.copy,
    operations:rules[sample.id]+' ‘'+where+'’에 쓸 값이 다르면 게시를 보류하고 담당자에게 확인해 주세요.',
    owner:'‘'+plan.before+'’ 문제를 줄이기 위해 이 페이지의 '+where+'부터 변경을 제안합니다. '+plan.signal+'을 같은 유입 경로와 기기별로 비교해 확대 여부를 정해 주세요.',
  };
  // The work changes with the phase. A verification brief must not ask
  // for a new quote or a new implementation.
  const reproduce:Record<Recipient,string>={
    front:'가상 예시와 대응하는 화면 요소를 찾고 마우스와 키보드로 같은 흐름을 재현해 주세요. 화면 문구와 실제 동작이 처음 달라지는 단계를 기록해 주세요.',
    back:'‘'+contract.input+'’ 조건에서 요청과 응답을 대조해 주세요. 예시와 다른 응답이 정상 정책인지 오류인지 구분하고 개인 식별값은 지워 주세요.',
    tracking:'예외를 재현하면서 '+plan.event+' 발생 시점과 횟수를 확인해 주세요. '+success[sample.id]+' 기록이 남았다면 실제 처리 내역과 대조해 주세요.',
    vendor:'테스트 주소에서 재현한 기기와 단계를 남겨 주세요. 관리자 설정, 공통 템플릿, 외부 연동 중 어느 범위인지 확인한 뒤 수정 일정을 알려 주세요.',
    design:'같은 조건을 360px와 1280px 화면에서 재현하고 ‘'+where+'’의 글자 잘림, 경고 위치, 다음 행동이 보이는지 표시해 주세요.',
    marketing:'광고의 “'+p.ad+'” 문구와 실제 도착 화면을 비교해 주세요. 예외 상황에서 제공할 수 없는 조건이 광고에 남는지 확인해 주세요.',
    operations:rules[sample.id]+' 게시 시점의 설정값과 현재 노출값이 달라진 시점을 기록해 주세요.',
    owner:'‘'+plan.before+'’ 상황이 실제 고객에게도 생기는지 확인하고 영향을 받는 화면과 임시 대안을 기준으로 조치 순서를 정해 주세요.',
  };
  const verify:Record<Recipient,string>={
    front:'수정본의 ‘'+where+'’ 문구와 HTML을 대조하고 모바일·PC에서 확인해 주세요. '+(step===2?'클릭과 Enter로 같은 곳에 도착하고 선택 중에 조기 제출되지 않는지 봐 주세요.':step===1?'사진 로딩 전후 안내가 가려지거나 밀리지 않는지 확인해 주세요.':'새로 열었을 때 첫 제목과 검색·공유 설정에 이전 문구가 남는지 확인해 주세요.'),
    back:'‘'+contract.input+'’의 기준값과 변경 조건을 각각 조회해 주세요. 예시에서 제안한 조건이 실제 운영 정책과 일치하는지, 화면이 올바른 응답을 쓰는지 확인해 주세요.',
    tracking:'테스트 방문에서 '+plan.event+' 기록 순서를 확인해 주세요. 같은 방문에서 반복해도 비율 계산에 한 번만 포함하고 '+success[sample.id]+' 건수와 분리해 주세요.',
    vendor:'승인한 문구와 배포본의 ‘'+where+'’ 설정을 대조해 주세요. 공통 템플릿을 쓰는 다른 상세 페이지에 변경이 번지지 않았는지 확인하고 복구 방법을 남겨 주세요.',
    design:'모바일 360px와 PC 1280px에서 승인 시안과 ‘'+where+'’ 위치를 대조해 주세요. 기본·오류 상태의 간격, 문구 잘림, 다시 선택할 경로를 확인해 주세요.',
    marketing:'광고의 “'+p.ad+'”에서 들어가 ‘'+where+'’ 안내와 실제 제공 조건을 대조해 주세요. 예외 상황에서도 안내가 일치해야 합니다.',
    operations:rules[sample.id]+' 로그아웃한 상태로 공개 페이지를 다시 열어 저장한 값이 보이는지 확인해 주세요.',
    owner:'정상·예외 검수 근거를 확인하고 배포 유지 또는 보류를 정해 주세요. 이후 '+plan.signal+'을 같은 기기와 유입 조건에서 비교해 주세요.',
  };
  const ask=mode==='issue'?reproduce[role]:mode==='verify'?verify[role]:tasks[role];
  const reply=role==='vendor'&&mode!=='request'?(mode==='verify'?'배포본 대조 화면과 원복 절차':'재현 화면과 영향 범위·일정'):deliverable;
  const focus=({
    request:ask,
    issue:'‘'+exception+'’ 조건을 테스트 환경에서 재현해 주세요. '+fallback+' 이 기준과 다른 경우에만 수정 범위를 정해 주세요.',
    verify:reasonToHold,
  })[mode];
  const result=({
    request:'회신 자료',
    issue:'재현 여부·기기·실제 결과',
    verify:'검수 결과와 근거',
  })[mode]+' · '+reply;
  // A free-text edit changes the visible copy only. Keep the HTML inert,
  // escaped and consistent across the ticket and AI instructions.
  const escaped=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const markup=code.after.replace(escaped(proposal),()=>escaped(after));
  const title='[가상 예시 · '+sample.sector+'] '+who+' · '+moments[mode];
  const check=(v:[string,string])=>v[0]+' → '+v[1];
  const lines=[
    title+'\n'+p.name+' · '+scope,
    '고객 상황\n'+plan.situation,
    'AS-IS  '+before+'\n'+reason,
    'TO-BE  '+after+'\n'+done,
    moments[mode]+(mode==='issue'?' · 가정한 상황':'')+'\n'+focus,
    mode==='request'?'':'담당 범위\n'+ask,
    role==='front'||role==='vendor'?'가상 HTML 위치\n'+code.target+'\n\n변경 전\n'+code.before+'\n\n변경 예시\n'+markup:'',
    role==='marketing'?'광고 원문\n'+p.ad:role==='operations'?'대조할 안내\n'+p.proof+' '+p.terms:'',
    role==='back'?responses:'',
    role==='tracking'?'측정 제안\n'+metric:'',
    '정상 검수\n'+check(plan.normal)+'\n\n예외 검수\n'+check(plan.edge),
    verdict,result,
    message?'추가 전달\n'+message:'',
  ];
  const full=lines.filter(Boolean).join('\n\n');
  const short=[title+'\n'+scope,'“'+before+'” → “'+after+'”',ask,
    role==='tracking'?'측정 기준 · '+plan.signal:'',
    mode==='issue'?'재현 조건 · '+check(plan.edge):mode==='verify'?'검수 · '+action+' / '+exception:'검수 · '+check(plan.normal),
    verdict,message,result].filter(Boolean).join('\n');
  const item:ScannerBrief={
    id:sample.id+'-'+step,group:'문구 제안',sample:sample.sector,role:baseRole,
    title:who+' · '+where+' '+moments[mode],location:scope,action:after,evidence:before,
    completion:check(mode==='issue'?plan.edge:plan.normal),verify:mode!=='request',
  };
  const prompt=briefAIInstruction(item)+'\n\n담당 업무는 '+who+', 목적은 '+moments[mode]+'입니다. 아래 내용은 가상 예시입니다. 테스트를 수행한 것처럼 쓰지 마세요. 정상 조건과 예외 조건을 나눠 주세요.\n'+
    JSON.stringify({상황:plan.situation,담당범위:ask,요청:focus,정상:plan.normal,예외:plan.edge,회신:result,
      ...((role==='front'||role==='vendor')?{가상원문:code.before,기본수정예시:markup}:{}),
      ...(role==='tracking'?{측정:metric}:{}),...(role==='back'?{응답설계예시:contract}:{}),...(verdict?{수동표시:verdict}:{}),추가의견:message},null,2);
  return {who,scope,ask,focus,result,metric,full,short,item,prompt,after,markup,contract,verdict};
}
