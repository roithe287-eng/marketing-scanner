import type {InterfaceFacts} from './siteEditingSchema';
import type {PageAction} from './pageActions';
import type {MarketingReport} from './reportSchema';
import {sameSite} from './siteIdentity';

export const interfaceGroups=['모바일 화면','본문과 제목','링크와 버튼','입력과 공유'] as const;

export type InterfaceAction=Omit<PageAction,'group'>&{group:typeof interfaceGroups[number]};

/** No browser state is inferred from HTML. Candidates can be intentional, CSS-managed or supplied later by JS. */
export function interfaceActions(report:Pick<MarketingReport,'url'|'industryDecision'|'pageEvidence'>):InterfaceAction[]{
 const {pageEvidence:p,industryDecision:d}=report;
 if(!p||!d||d.status==='review'&&['restricted','redirected'].includes(d.reason)||
    !sameSite(report.url,p.finalUrl)||!sameSite(p.finalUrl,d.sourceUrl))return [];
 const f=p.siteEditing?.interfaceFacts;
 return f?factsToActions(f):[];
}
export function factsToActions(f:InterfaceFacts){
 const rows:InterfaceAction[]=[];
 function add(id:string,title:string,pass:boolean|null,fact:string,action:string){
   const group=interfaceGroups[Math.floor(rows.length/5)];
   rows.push({group,id,title,state:pass===null?'manual':pass?'seen':'check',fact,action});
 }
 const ratio=(n:number,total:number)=>total+'개 중 '+n+'개';
 add('screen','기기 너비 적용',f.viewport===1&&f.deviceWidth,'화면 설정 '+f.viewport+'개 · 기기 너비 '+(f.deviceWidth?'지정':'미확인'),
   f.viewport===1&&f.deviceWidth?'좁은 화면에서 가로 스크롤 없이 주요 문장이 읽히는지 살펴보세요.':'viewport 설정을 한 곳에 두고 기기 너비에 맞춰 표시하도록 지정하세요.');
 add('zoom','화면 확대 제한',!f.zoomLocked,f.zoomLocked?'확대를 제한하는 설정 발견':'명시적 확대 제한 없음',
   f.zoomLocked?'사용자 확대 금지와 낮은 최대 배율을 해제한 뒤 입력란을 확대해 보세요.':'글자 크기를 두 배로 늘려도 본문과 다음 버튼이 겹치지 않는지 확인하세요.');
 add('space','이미지 공간 확보',f.images?!f.noSize:null,f.images?'가로·세로 크기 속성 미비 '+ratio(f.noSize,f.images):'정보성 이미지 표본 없음',
   '이미지가 뜰 때 버튼이 밀리면 이미지 크기나 CSS 비율로 자리를 먼저 확보하세요.');
 add('source','화면별 이미지',f.images?!!f.responsive:null,f.images?'반응형 이미지 단서 '+ratio(f.responsive,f.images):'이미지 경로 직접 확인',
   '휴대폰에서 내려받는 배너 용량을 확인하고 큰 원본만 제공한다면 화면별 파일을 연결하세요.');
 add('image-name','이미지 파일명 노출',f.images?!f.filenameAlt:null,f.images?'대체 문구가 파일명인 후보 '+ratio(f.filenameAlt,f.images):'장식 이미지와 배경은 별도 확인',
   '파일명 대신 이미지가 전달하는 상품명이나 조건을 적고 장식 이미지는 대체 문구를 비워 두세요.');
 add('lang','기본 언어',f.language,f.language?'문서 언어 지정':'기본 언어 지정 미확인','본문의 언어와 문서 최상단의 언어 코드가 맞는지 확인하세요. 한국어 페이지에는 ko를 사용하세요.');
 add('landmark','본문 시작점',f.main===1,'본문 영역 표시 '+f.main+'개',
   f.main===1?'키보드로 메뉴를 건너뛰었을 때 실제 본문부터 읽히는지 확인하세요.':'메뉴와 하단 안내를 제외한 핵심 내용을 하나의 main 영역으로 묶으세요.');
 add('sequence','제목 단계',f.headings>1?!f.jumps:null,'제목 '+f.headings+'개 · 단계 건너뜀 '+f.jumps+'건',
   '큰 제목 아래에 바로 다음 단계의 소제목을 두세요. 크기와 굵기는 스타일에서 조절하세요.');
 add('empty-heading','이름 없는 제목',f.headings?!f.emptyHeadings:null,f.headings?'읽을 이름이 없는 후보 '+ratio(f.emptyHeadings,f.headings):'제목 요소 표본 없음',
   '빈 제목을 여백용으로 썼다면 간격 설정으로 바꾸고, 이미지 제목에는 읽을 이름을 제공하세요.');
 add('unique-id','구역 이름 중복',!f.duplicateIds,'중복된 식별자 '+f.duplicateIds+'종',
   f.duplicateIds?'같은 이름을 쓰는 모바일·PC 구역에 서로 다른 ID를 주고 연결된 버튼의 목적지도 바꾸세요.':'구역 바로가기가 휴대폰과 PC에서 같은 내용을 가리키는지 확인하세요.');
 add('destination','비어 있는 목적지',f.links?!f.noTarget:null,'링크 '+f.links+'개 · 빈 목적지 후보 '+f.noTarget+'개',
   '페이지를 이동하면 실제 주소를 연결하고, 창만 여는 동작이라면 버튼을 사용하세요.');
 add('anchor','페이지 안 이동',f.fragments?!f.brokenFragments:null,f.fragments?'도착 구역 미확인 '+ratio(f.brokenFragments,f.fragments):'페이지 내 이동 링크 표본 없음',
   f.brokenFragments?'연결된 구역이 화면 로딩 후 생기는지 확인하세요. 계속 없다면 링크 뒷부분을 실제 구역 ID와 맞추세요.':'메뉴로 이동한 뒤 고정된 상단 바가 첫 줄을 가리지 않는지 확인하세요.');
 add('link-name','링크 이름',f.links?!f.noLinkName:null,'링크 '+f.links+'개 · 이름 미확인 '+f.noLinkName+'개',
   '아이콘 링크에는 목적지가 드러나는 이름을 붙이세요. 돋보기라면 ‘사이트 검색’처럼 동작을 적으세요.');
 add('button-name','버튼 이름',f.buttons?!f.noButtonName:null,'버튼 '+f.buttons+'개 · 이름 미확인 '+f.noButtonName+'개',
   '화살표만 있는 버튼에는 ‘다음 상품 보기’처럼 이동 결과를 설명하는 이름을 넣으세요.');
 add('submit','의도치 않은 제출',f.forms?!f.implicit:null,'폼 '+f.forms+'개 · 유형이 생략된 버튼 '+f.implicit+'개',
   '주소 검색이나 취소 버튼은 일반 버튼으로 지정하고, 제출할 때만 폼이 전송되는지 확인하세요.');
 add('placeholder','입력 후 남는 설명',f.fields?!f.placeholderOnly:null,f.fields?'입력 예시만 있는 후보 '+ratio(f.placeholderOnly,f.fields):'입력란 표본 없음',
   '예시가 사라져도 항목을 구분할 수 있게 입력란 위에 고정된 이름을 연결하세요.');
 add('share-title','공유 제목',f.shareTitles===1,'공유 제목 '+f.shareTitles+'개',
   '메신저에서 제목 앞부분만 보여도 공유한 페이지의 주제와 브랜드를 알 수 있게 적으세요.');
 add('share-desc','공유 설명',f.shareDescriptions===1,'공유 설명 '+f.shareDescriptions+'개',
   '링크를 연 뒤 확인할 수 있는 대상이나 이용 조건 한 가지를 소개 문장에 넣으세요.');
 add('share-copy','공유 문구 중복',f.shareTitles&&f.shareDescriptions?!f.sameShare:null,f.shareTitles&&f.shareDescriptions?f.sameShare?'공유 제목과 설명이 동일함':'공유 제목과 설명이 다름':'비교할 공유 문구 부족',
   '제목에는 주제를 남기고 설명에는 대상이나 일정처럼 제목에 없는 정보를 더하세요.');
 add('share-image','공유 이미지 주소',f.absoluteShare,'공유 이미지 '+f.shareImages+'개 · 전체 주소 '+(f.absoluteShare?'확인':'미확인'),
   '로그아웃 상태에서도 열리는 전체 이미지 주소를 연결하고, 미리보기에서 가장자리 문구가 잘리지 않는지 보세요.');
 return rows;
}
