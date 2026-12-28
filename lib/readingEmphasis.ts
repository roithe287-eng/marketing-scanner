import {reportEmphasisParts} from './reportEmphasis';
import {reportFieldRole} from './reportRoles';

export type ReadingMode='body'|'step'|'check'|'path';
export type ReadingRange={start:number;end:number;kind?:'key'|'check'};

const setup=/(?:개별 |상품별 )?SEO 설정|검색 제목과 설명|현재 제목·소개 문구|첫 화면 제목과 소개|변경할 버튼 하나|버튼의 설정|버튼 문구|고객 질문·답변|질문과 답변|사이트 인증 입력란|발급받은 태그|소유 확인(?: 메타 태그| 결과)?|텍스트 위젯|제목 수준|원문과 HTML 선택자|원문·선택자|Header Code 상단|HEAD 입력란|상단 공통 영역|메뉴별 설정|작업 스킨|기존 스킨과 원문|변경 전 (?:입력값|내용)|위젯 종류|상단 위젯 설정|문구와 클릭 시 동작|제목·본문·버튼 설정|텍스트·버튼·이미지|검색 목록 항목|SEO 패널|제목·설명을 출력하는 기능|제목 블록의 수준|상단 위젯|연결된 컬렉션|원문과 선택자|제목·본문/u;
const targets=/메타 설명|대표 제목|대체 텍스트|장식용 이미지|정보를 전달하는 이미지|검색 키워드|검색 의도|대표 키워드|핵심 키워드|검색 노출|예약·문의|문의 버튼|상담 버튼|구매 버튼|상담 신청|문의 경로|예약 경로|상품 상세|상품명|판매가|배송비|이용 요금|영업시간|운영 시간|진료 시간|진료 과목|전환율|클릭률|노출 수|클릭 수|전환 수|전환당 비용|전환 추적|전환 이벤트|광고비|방문자 수|내부 링크|외부 링크|구조화 데이터|사이트맵|콘텐츠 제목|출처 링크|자사 도메인|브랜드명|경쟁사 비교|자사 인용|검색 결과|답변 근거|H1으로|H2·H3/u;
const outcomes=/제목·설명이 반영됐는지|문구와 줄바꿈|의도한 화면이나 동작|실제 페이지 본문에 반영됐는지|소유 확인 완료|질문과 답변을 읽을 수 있는지/u;
const conditions=/기존 치환코드·조건문·반복문|본문 텍스트 위젯에는 넣지 않습니다|중복되지 않는지|일괄 (?:변경하지|덮어쓰지) 마세요|덮어써지지 않는지|실제 운영 내용|실제 동작|DNS 인증 방법|편집 위치|개별 설정|최종 출력값|상품·장바구니 기능|기존 설정|PC·모바일(?: 미리보기| 스킨)?|실제 (?:주소|진료 범위|운영 조건|제공 범위)|대상·제외 조건|추가 확인|접수 마감|완료 기준|게시 전|수정 후|직접 확인|원문 대조|해당 URL에만|내용과 동작|누락 여부|중복 여부|필수 항목|제외 조건|신청 완료|예약 완료|문의 완료|구매 완료|정상 작동|정상 동작|전환 기록|수집 여부|같은 기간|같은 조건|도착 페이지|연결 상태|반영 여부/u;
const metric=/(?:^|\s)(\d[\d,]*(?:\.\d+)?(?:%|원|일|주|개월|회|건|초|시간|개)(?: (?:이내|이상|이하|미만|이전|이후))?)/u;
const object=/(?:^|\s)([가-힣A-Za-z]{2,10}(?:·[가-힣A-Za-z]{1,8}){0,2})(?:을|를)\s+(?:확인|수정|교체|기록|등록|비교|입력|선택|추가|검토|점검|보관|저장|연결|대조|분리|설정|삭제|변경|정리|표시|설치|열어|찾)/u;

function find(text:string,pattern:RegExp,kind:ReadingRange['kind']):ReadingRange|undefined {
 const match=pattern.exec(text);
 if(!match)return;
 const phrase=match[1]||match[0];
 if(/^(?:내용|사항|항목|부분|여부|경우|이것|과정|정보|페이지|방법|하나|결과)$/.test(phrase))return;
 const start=match.index+match[0].indexOf(phrase);
 return {start,end:start+phrase.length,kind};
}

/** Keep ranges in the original string so wrapping, copying and export use identical offsets. */
export function readingRanges(text:string,mode:ReadingMode='body'):ReadingRange[]{
 if(!text.trim()||text.length>1800||/https?:\/\/|www\.|[<>\x60]|\S+@\S+|\[[^\]]+\]/i.test(text))return [];
 if(mode==='path'){
  const start=text.lastIndexOf(' → ')+3;
  return start>=3&&start<text.length?[{start,end:text.length,kind:'key'}]:[];
 }
 if(mode==='body'&&text.trim().length<12)return [];
 const safe=text.replace(/“[^”]*”|‘[^’]*’|"[^"]*"/gu,v=>' '.repeat(v.length));
 const outcome=find(safe,outcomes,'check');
 if(outcome){
  if(/^(?:가|이|는|로)?\s*(?:아니|아닙|되지 않|안 됨|실패)/u.test(safe.slice(outcome.end)))return [];
  return [outcome];
 }
 const check=find(safe,conditions,'check');
 const key=find(safe,setup,'key')||find(safe,targets,'key')||find(safe,/첫 화면|고객 질문/u,'key')||find(safe,object,'key')||find(safe,metric,'key');
 if(mode==='check'){
  const focus=check||key;
  return focus?[{...focus,kind:'check'}]:[];
 }
 if(!check)return key?[key]:[];
 if(!key)return [check];
 const ordered=[key,check].sort((a,b)=>a.start-b.start);
 if(ordered[0].end+4<=ordered[1].start&&text.length>=38&&key.end-key.start+check.end-check.start<=text.length*.5)return ordered;
 return [mode==='step'&&key.start<=check.start?key:check];
}

type Block={text:string;kind:string;href?:string;emphasis?:string[];focus?:ReadingMode};
export function blockReadingRanges(block:Block):ReadingRange[]{
 const {text,emphasis,focus}=block;
 if(emphasis?.length){
  const ranges:ReadingRange[]=[];
  let at=0;
  for(const part of reportEmphasisParts(text,emphasis)){
   if(part.emphasis)ranges.push({start:at,end:at+part.text.length});
   at+=part.text.length;
  }
  return ranges;
 }
 if(block.kind!=='body'||block.href)return [];
 if(focus)return readingRanges(text,focus);
 const label=text.match(/^([^:：\n]{1,28})[:：]\s*/);
 if(!label)return [];
 const role=reportFieldRole(label[1])||(
  /^(?:관찰 KPI|확인 KPI|지표|확인할 지표)$/.test(label[1])?'verify':
  /^(?:실행|실행·확인|실행·완료 확인|수정할 일|확인할 일)$/.test(label[1])?'proposal':undefined
 );
 if(!role||role==='current'||role==='location')return [];
 const offset=label[0].length;
 return readingRanges(text.slice(offset),role==='verify'?'check':'body').map(r=>({...r,start:r.start+offset,end:r.end+offset}));
}

export function readingParts(text:string,ranges:ReadingRange[]){
 const parts:{text:string;focus?:'key'|'check'|'authored'}[]=[];
 let at=0;
 for(const r of ranges){
  if(r.start>at)parts.push({text:text.slice(at,r.start)});
  parts.push({text:text.slice(r.start,r.end),focus:r.kind||'authored'});
  at=r.end;
 }
 if(at<text.length)parts.push({text:text.slice(at)});
 return parts;
}
