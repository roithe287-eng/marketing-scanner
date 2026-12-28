import {brandMentioned,ownHost,safeHttpUrl} from './citationMeasurement';

export function naverSearchLinks(question:string){
  const q=encodeURIComponent(question.trim().replace(/[\r\n]+/g,' '));
  const root='https://search.naver.com/search.naver?';
  return {brief:root+'query='+q,tab:root+'ssc=tab.ait.all&query='+q};
}
export function pastedQuery(raw:string){
  try{
    const u=new URL(raw);
    if(u.protocol!=='https:'||!['search.naver.com','m.search.naver.com'].includes(u.host)||u.username||u.password||
      u.pathname!=='/search.naver'||u.searchParams.getAll('query').length!==1)return;
    const q=u.searchParams.get('query')!.trim().replace(/\s+/g,' ');
    if(q&&q.length<=250)return q;
  }catch{}
}

// Read link destinations only, without rendering copied markup or fetching it.
// These are hints: only the person seeing the answer can attest to a citation.
export function naverEvidence(raw:string,html:string,target:string,brand:string,query:string,surface:string){
  const reject=(reason:string)=>({kind:'empty' as const,reason,links:[] as string[]});
  if(raw.length>30000||html.length>450000)return reject('답변과 출처 부분만 복사하세요.');
  let text=raw.normalize('NFKC').trim();
  if(/본문 바로가기|검색결과 바로가기|통합검색 결과|새로운 대화|가격비교|파워링크|관련 광고|광고주센터|자동입력 방지|비정상적인 접근|검색 결과가 없습니다|[가-힣 ]+오류가 발생|답변을? (?:생성|준비|작성) 중|불러오는 중|로딩 중|검색 중입니다/i.test(text))
    return reject('답변 로딩 후 AI 영역만 복사하세요. 광고·일반 검색은 제외합니다.');
  if((surface==='AI 탭'&&/^\s*AI\s*브리핑/im.test(text))||(surface==='AI 브리핑'&&/^\s*AI\s*(?:Tab|탭)\s*$/im.test(text)))
    return reject('브리핑과 AI 탭을 구분해 붙여넣으세요.');
  text=text.split(/(?:^|\n)\s*(?:관련 질문|함께 묻는 질문|연관 질문|다음 질문|관련된 질문|추천 질문)/)[0];
  const cut=text.length<raw.normalize('NFKC').trim().length;
  const asked=query.normalize('NFKC').trim();
  text=text.replace(/^\s*AI\s*(?:브리핑|탭|Tab)\s*/i,'').trim();
  if(asked&&(text===asked||text.startsWith(asked+'\n')||text.startsWith(asked+'\r')))text=text.slice(asked.length).trim();
  if(!text||pastedQuery(text))return reject('질문만으로는 판정할 수 없습니다. 답변과 출처를 선택하세요.');
  const urls=Array.from(text.matchAll(/https?:\/\/[^\s<>"'()[\]]+/gi),m=>m[0].replace(/[.,!?。]+$/,''));
  if(!cut)for(const a of html.matchAll(/<a\b([^<>]{1,3000})>/gi)){
    const href=a[1].match(/(?:^|\s)href\s*=\s*["'](https?:\/\/[^\s"'<>\\]{1,1536})["']/i);
    if(href)urls.push(href[1].replace(/&amp;/g,'&'));
  }
  const own=new Set<string>();
  for(const v of urls){
    const safe=safeHttpUrl(v);
    if(!safe||!ownHost(safe,target))continue;
    const u=new URL(safe);own.add(u.host+u.pathname);
  }
  const links=Array.from(own);
  if(links.length)return {kind:'cited' as const,links,reason:'자사 링크 '+links.length+'건 · AI가 인용한 출처인지 확인하세요.'};
  const body=text.replace(/https?:\/\/\S+/gi,' ').trim();
  if(brand&&brandMentioned(body,brand,target)&&body!==brand&&body.length>brand.length+2)
    return {kind:'mentioned' as const,links:[],reason:'자사명 감지 · 출처 전체에서 자사 링크도 확인하세요.'};
  return reject('확인된 자사 근거가 없습니다. 출처를 펼쳐 확인하세요.');
}
