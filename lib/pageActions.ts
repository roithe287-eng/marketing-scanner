import {visitorFor} from './visitorProfiles';
import {companyFor} from './companyFields';
import type {MarketingReport} from './reportSchema';
import {positionProfile} from './industryPositioning';
import {sameSite} from './siteIdentity';
import {serviceFor} from './serviceProfiles';

export const actionGroups=['검색 결과','첫 화면과 문구','업종별 비교','문의와 이용'] as const;
export type PageAction={id:string;group:typeof actionGroups[number];title:string;state:'seen'|'check'|'manual';fact:string;action:string};
type Input=Pick<MarketingReport,'url'|'industryDecision'|'sitePurpose'|'pageEvidence'>;
const trim=(s:string)=>s.replace(/[\u200b\uFEFF]/g,'').replace(/\s+/g,' ').trim();
const key=(s:string)=>trim(s).toLowerCase().replace(/[\s|·_:.,-]/g,'');
const generic=/^(?:홈|메인|첫\s*화면|공식\s*홈페이지|홈페이지|home|index|main|untitled(?: document)?|제목\s*없음)$/i;
const vague=/^(?:더\s*보기|자세히\s*보기|클릭|바로가기|보기|이동|more|view more|read more|learn more|click here|go)[\s+→›»>]*$/i;
const boilerplate=/^(?:팝업레이어 알림|본문 바로가기|전체메뉴|메뉴|menu|검색|사이트맵|로그인|회원가입|공지사항|알림|skip to content|close)$/i;

/** Only inspect fields actually retained with this URL. Never mutate a score or equate a
 * fragment in HTML with a completed submission, a visible element or a rendered layout. */
export function pageActions(report:Input):PageAction[]{
  const {pageEvidence:p,sitePurpose:purpose,industryDecision:d}=report;
  if(!p||!d||!sameSite(p.finalUrl,report.url)||!sameSite(p.finalUrl,d.sourceUrl)||
    d.status==='review'&&(d.reason==='restricted'||d.reason==='redirected'))return [];
  const rows:PageAction[]=[];
  const add=(n:number,id:string,title:string,seen:boolean|null,fact:string,action:string)=>{
    rows.push({group:actionGroups[n],id,title,state:seen===null?'manual':seen?'seen':'check',fact,action});
  };
  const title=trim(p.title),desc=trim(p.description),s=p.searchSignals;
  const headings=p.h1.map(trim).filter(Boolean),subs=p.h2.map(trim).filter(Boolean);
  const elements=p.siteEditing?.elements||[];
  const text=trim(p.bodyText);
  const distinct=!!desc&&key(title)!==key(desc);
  const titleOK=!!title&&!generic.test(title)&&!p.metadataTruncated?.title&&(!s||s.titleCount===1);
  const descOK=distinct&&!p.metadataTruncated?.description&&(!s||s.descriptionCount===1)&&!/홈페이지에 대한 간단한 설명|사이트 설명을 입력|여기에 설명/.test(desc);
  add(0,'title','검색 제목',titleOK,s&&s.titleCount>1?'제목 태그 '+s.titleCount+'개':title?'수집한 제목 '+Array.from(title).length+'자':'제목 문구 미확인',
    titleOK?'대표 상품이나 업무가 브랜드명과 함께 읽히는지 검색 미리보기에서 확인하세요.':'페이지마다 고유한 제목 하나를 두고 대표 업무와 상호를 함께 적으세요.');
  add(0,'description','소개 문구',descOK,!desc?'소개 문구 미확인':!distinct&&title?'검색 제목과 같은 문구':s&&s.descriptionCount>1?'설명 태그 '+s.descriptionCount+'개':'수집한 설명 '+Array.from(desc).length+'자',
    descOK?'실제 본문에서 확인할 수 있는 혜택과 이용 조건만 남기세요.':'이용 대상과 이 페이지에서 해결할 수 있는 일을 한 문장으로 설명하세요.');
  const canonical=s?.canonicals||[];
  let target:URL|undefined;
  try{if(canonical.length===1&&canonical[0].trim())target=new URL(canonical[0],p.finalUrl);}catch{}
  const own=target&&sameSite(target.href,p.finalUrl);
  add(0,'canonical','대표 주소',!s?null:!!own,!s?'주소 설정 기록 없음':canonical.length!==1?'대표 주소 태그 '+canonical.length+'개':own?'동일 사이트 주소 1개':'주소 또는 도메인 대조 필요',
    own?'검색에 남길 최종 주소와 설정값이 같은지 비교하세요.':'중복 페이지가 있다면 검색에 노출할 원본 주소를 정하고 대표 주소 태그를 점검하세요.');
  const excluded=s?.googleDirectives.some(x=>/^(?:none|noindex)$/i.test(x));
  add(0,'index','검색 노출 설정',!s?null:!excluded,!s?'색인 설정 기록 없음':excluded?'색인 제외 지시 확인':'수집한 지시에 색인 제외 없음',
    excluded?'공개할 페이지인지 먼저 확인하고 의도하지 않은 색인 제외만 해제하세요.':'검색 관리 도구에서 실제 색인 여부와 검색엔진이 선택한 주소를 대조하세요.');
  add(0,'structured','구조화 데이터',!s?null:!!s.schemaTypes.length&&!s.jsonLdErrors,!s?'마크업 기록 없음':s.jsonLdErrors?'JSON-LD 해석 오류 '+s.jsonLdErrors+'건':'수집 유형 '+s.schemaTypes.length+'개',
    s?.jsonLdErrors?'해석되지 않은 스크립트의 따옴표와 괄호를 고치고 다시 검사하세요.':'본문에 공개한 조직·상품 등과 일치하는 유형과 속성만 사용하세요.');
  const meaningful=headings.filter(x=>!boilerplate.test(x)&&!generic.test(x));
  add(1,'heading','대표 문장',meaningful.length>0,'대표 제목 표본 '+headings.length+'개',
    meaningful.length?'제목이 배너 문구나 로고만으로 끝나지 않고 방문 목적을 설명하는지 읽어 보세요.':'처음 읽는 사람이 페이지 주제를 알 수 있도록 대표 문장을 글자로 표시하세요.');
  const valid=subs.filter(x=>!boilerplate.test(x));
  add(1,'subheads','내용 구분',valid.length>0,'내용을 구분하는 소제목 표본 '+valid.length+'개',
    valid.length?'소제목만 순서대로 읽어도 페이지 흐름이 이어지도록 순서를 정리하세요.':'소개와 이용 조건, 신청 방법을 구분하는 소제목을 붙이세요.');
  const keys=[...headings,...subs].map(key).filter(Boolean),repeat=keys.length-new Set(keys).size;
  add(1,'repeat','제목 반복',keys.length>1?!repeat:null,keys.length>1?'표본에서 반복된 제목 '+repeat+'개':'비교할 제목 부족',
    repeat?'모바일과 PC용 제목이 중복 수집되는지 살피고 같은 제목의 섹션은 하나로 묶으세요.':'같은 의미의 문단을 합치고 각 소제목이 서로 다른 질문에 답하게 하세요.');
  const images=elements.filter(e=>e.kind==='image'),named=images.filter(e=>!!trim(e.attributes?.alt||'')).length;
  add(1,'images','이미지 설명',!images.length?null:named===images.length,images.length?'대체 문구가 있는 이미지 '+named+' / '+images.length+'개':'이미지 표본 없음',
    '정보를 전달하는 이미지에는 내용을 짧게 적고 장식용 이미지는 대체 문구를 비워 두세요.');
  add(1,'reading','모바일 가독성',null,s?.isJsHeavy?'화면을 불러온 뒤 본문 확인 필요':p.bodyTruncated?'본문 일부만 수집':'화면 폭에 따라 직접 비교',
    '휴대폰에서 글자를 확대해도 가격·단위가 떨어지거나 버튼이 본문을 가리지 않는지 확인하세요.');
  const visitor=visitorFor(d);
  const industry=d.status==='matched'?d.category:'etc',service=serviceFor(d),company=companyFor(d);
  const profile=positionProfile(industry);
  const proof=d.evidence.filter(e=>sameSite(e.url,p.finalUrl)).length;
  add(2,'industry','제공 업무',d.status==='review'?false:true,d.status==='review'?'업종 단서 추가 확인':d.label+' · 근거 '+proof+'개',
    visitor?.firstStep||company?.firstStep||service?.firstStep||(d.status==='page_type'?'운영 기관과 정보의 출처, 적용 대상을 본문 앞에 적으세요.':'회사 소개에서 직접 제공하는 업무와 고객사의 사업을 구분해 적으세요.'));
  const material=[title,desc,...headings,...subs,text].join('\n');
  const publicOnly=d.status==='page_type';
  const publicChecks=[
    ['이용 조건',/대상|자격|요건|유료|무료/,'자료가 적용되는 사람과 예외 조건을 첫머리에 안내하세요.'],
    ['자료 범위',/목차|내용|분야|주제/,'자료의 범위와 다루는 질문이 드러나는 목차를 제공하세요.'],
    ['출처와 기준일',/출처|작성일|기준일|발행일|담당부서/,'담당 기관이나 작성자, 자료 기준일과 원문 링크를 표시하세요.'],
    ['이용 방법',/다운로드|신청|이용방법|열람|문의/,'열람·신청 방법과 수정 사항을 확인할 수 있는 경로를 연결하세요.'],
  ] as const;
  profile.criteria.forEach((c,i)=>{
    if(visitor){
      const name=visitor.fields[i];
      add(2,'visitor-'+i,name,null,'이용 안내와 실제 절차 대조',
        [visitor.firstStep,'‘'+name+'’ 항목을 쉽게 찾을 수 있도록 해당 정보를 한 구역에 모으세요.',
          '‘'+name+'’ 안내에 적용 시점과 변경된 내용을 구분해 표시하세요.',
          '첫 화면에서 ‘'+visitor.fallback+'’ 경로를 따라가며 이전에 선택한 조건이 유지되는지 확인하세요.'][i]);
      return;
    }
    const custom=(company||service)?.fields[[2,0,1,3][i]];
    const [label,pattern,action]=publicOnly?publicChecks[i]:[custom||c.label,c.pattern,c.action] as const;
    const hit=material.match(pattern)?.[0];
    const manual=!!custom||!material;
    add(2,'topic-'+c.id,label,manual?null:!!hit,manual?'실제 운영 조건과 대조':hit?'관련 표현 ‘'+hit+'’':'관련 표현 미확인',
      custom?['공개할 수 있는 비용 조건과 별도 문의할 항목을 나눠 적으세요.','처음 문의할 때 필요한 정보로 '+(service?.preparation||[company!.item,'이용 목적']).join(', ')+' 등을 안내하세요.','실제 담당 범위를 사례나 상세 안내로 뒷받침하세요.','다음 단계인 ‘'+(service?.outcome||'상세 자료 확인')+'’까지 필요한 절차를 순서대로 설명하세요.'][i]:action);
  });
  const links=elements.filter(e=>e.kind==='cta'&&trim(e.text));
  const buttons=Array.from(new Set([...links.map(e=>trim(e.text)),...p.ctaButtons.map(trim)].filter(Boolean)));
  const ambiguous=buttons.filter(b=>vague.test(b));
  add(3,'links','상세 페이지 연결',s?!!s.internalLinkCount:null,s?'내부 링크 '+s.internalLinkCount+'개':'내부 링크 기록 없음',
    '대표 업무를 소개한 문장 아래에서 같은 주제의 상세 페이지로 바로 이동하게 하세요.');
  const goal=purpose?.goal,known=!!goal&&goal.key!=='unknown';
  add(3,'goal','다음 행동',known?goal.observed:null,known?goal.label+(goal.observed?' · 단서 확인':''):'방문 목적부터 선택',
    known&&goal.key==='purchase'?'옵션 선택부터 최종 결제 금액 확인까지 휴대폰에서 직접 따라가 보세요.':known&&goal.key==='read'?'요약 다음에 상세 자료와 원문으로 가는 링크를 두세요.':'방문자가 가장 먼저 할 행동 하나를 정하고 조건 설명 직후에 해당 경로를 보여 주세요.');
  add(3,'labels','버튼 문구',buttons.length?!ambiguous.length:null,buttons.length?'목적지가 모호한 문구 '+ambiguous.length+' / '+buttons.length+'개':'버튼 문구 표본 없음',
    ambiguous.length?'‘'+ambiguous[0]+'’ 앞에 이동할 내용이나 대상을 적으세요.':'버튼만 따로 읽어도 어디로 이동하는지 알 수 있게 쓰세요.');
  const forms=elements.filter(e=>e.kind==='form'),fields=forms.flatMap(f=>f.fields||[]).filter(f=>!['hidden','submit','button','reset','image'].includes(f.type));
  const missing=fields.filter(f=>!trim(f.label)).length;
  add(3,'fields','입력 항목',fields.length?!missing:null,fields.length?'이름 미확인 '+missing+' / '+fields.length+'개':'입력란 표본 없음',
    fields.length?'필수 항목을 최소화하고 입력 중에도 항목 이름과 오류 안내가 보이게 하세요.':'입력 화면으로 이동한다면 필수 항목과 입력 오류 안내를 먼저 확인하세요.');
  add(3,'completion','완료 확인',null,known&&goal.key==='read'?'열람 경로 직접 확인':'완료 여부는 별도 확인',
    known&&goal.key==='read'?'자료 링크가 실제로 열리는지 확인하고 이전 화면으로 돌아오는 경로도 살펴보세요.':'완료 화면을 실제 주문·접수 기록과 대조하고 새로고침으로 중복 집계되지 않는지 확인하세요.');
  return rows;
}
