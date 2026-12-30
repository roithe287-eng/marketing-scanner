import {serviceRule} from './serviceQuestionEvidence';
import {academyLabel,academySubjects} from './languageAcademy';
import {providerIdentity,isContextOnlyEvidence,isSecondarySection,isOtherBranch} from './websiteIdentity';
import {z} from 'zod';
import type {ExtractedWebsiteData} from './extractWebsite';
import {marketKeywordCandidates} from './competitorResearch';
import {analyzeWebsitePurpose,isNonCommerce,outOfPurpose,type WebsitePurpose} from './websitePurpose';
import {sectorProfile,sectorTopicPatterns} from './nonCommerceSectors';
import {businessProfile} from './businessContext';
import {isConsentBoilerplate} from './contentBoilerplate';
import {nonCommerceQuestionGuides} from './nonCommercePlaybook';
import {AnswerContentPlanSchema,AnswerIntentSchema,type AnswerContentPlan,type AnswerSource,type AnswerKeyword,type AnswerIntent,type AnswerQuestion} from './answerContentSchema';

export const ANSWER_CONTENT_TITLE='네이버 AI 브리핑 대응 콘텐츠 개선안';
export const ANSWER_CONTENT_NOTICE='입력한 페이지의 수집된 내용으로 만든 추천 질문입니다. 추천 질문은 네이버의 자동완성 순위나 실제 브리핑을 뜻하지 않습니다. 답변 초안은 원문을 재배치한 것이며, 게시 전 현재 운영 조건을 확인해 주세요. 인용이나 노출을 보장하지 않습니다.';
export const ANSWER_STATUS={supported:'답변 근거 확인',partial:'추가 정보 필요',not_observed:'수집 범위에서 미확인',review:'페이지 답변 대조 필요'};
const clean=(text:string)=>text.replace(/\s+/g,' ').trim();
const compact=(text:string)=>clean(text).replace(/\s/g,'').toLocaleLowerCase();
export type AnswerPageData=Pick<ExtractedWebsiteData,'url'|'finalUrl'|'title'|'description'|'ogDescription'|'h1'|'h2'|'bodyText'|'isJsHeavy'|'siteEditing'|'seoEvidence'|'productContext'> & Pick<ExtractedWebsiteData,'businessDocuments'|'communityContext'|'diagnosticSeed'|'industryDecision'>;

/** Korean topic particle for generated guide copy; source quotes are never rewritten. */
export function answerTopicSubject(keyword:string){
 const last=keyword.trim().charCodeAt(keyword.trim().length-1);
 return keyword+(last>=0xac00&&last<=0xd7a3&&(last-0xac00)%28!==0?'은':'는');
}

type IntentGuide={question:(keyword:string)=>string;fields:string[];template:(keyword:string)=>string;placement:string;match:RegExp;explanation?:string};
export const ANSWER_GUIDES:Record<AnswerIntent,IntentGuide>={
  definition:{question:k=>`${answerTopicSubject(k)} 어떤 제품·서비스인가요?`,fields:['대상 고객','핵심 기능·제공 가치'],template:k=>`${answerTopicSubject(k)} [대상 고객]을 위한 [제품·서비스 유형]입니다. [핵심 기능 또는 제공 범위]를 제공합니다.`,placement:'대표 소개 문단 아래',match:/입니다|제공|위한|서비스|제품|소개/},
  price:{question:k=>`${k}의 가격은 무엇에 따라 달라지나요?`,fields:['가격 또는 견적 산정 기준','포함·별도 비용'],template:k=>`${k}의 [가격 또는 견적]은 [산정 기준]에 따라 정해집니다. [포함 항목]은 포함되며, [추가 비용 발생 조건]은 별도로 안내합니다.`,placement:'가격·견적 안내와 문의 버튼 사이',match:/가격|비용|요금|견적|원\b|원입니다|부가세|유료|무료|할인/},
  delivery:{question:k=>`${k} 제작·배송에는 얼마나 걸리나요?`,fields:['기간 산정 시작 기준','제작 기간','배송 포함 여부'],template:k=>`${k} 제작은 [기간 산정 시작 기준]부터 [제작 기간]이 소요됩니다. 배송은 [포함 여부 및 배송 기간]이며, [일정이 달라지는 조건]은 주문 전 확인해 주세요.`,placement:'주문·제작 안내 아래',match:/제작|배송|납기|영업일|소요|기간|일정/},
  minimum:{question:k=>`${answerTopicSubject(k)} 몇 ${/과잠|의류|단체복|유니폼/.test(k)?'벌':'개'}부터 주문할 수 있나요?`,fields:['최소 주문 수량','혼합·추가 주문 조건'],template:k=>`${k}의 최소 주문 수량은 [최소 수량]입니다. [사이즈·옵션 혼합 가능 범위]이며, 추가 주문 시 [적용 조건]을 확인해 주세요.`,placement:'상품 옵션·주문 안내 아래',match:/최소|수량|벌|개부터|장부터|추가 주문|소량/},
  process:{question:k=>`${k} 이용은 어떤 순서로 진행되나요?`,fields:['진행 단계','고객 준비사항','완료 기준'],template:k=>`${answerTopicSubject(k)} [첫 단계] → [중간 단계] → [완료 단계] 순서로 진행합니다. 시작 전 [고객 준비사항]이 필요하며, [완료 기준]을 확인한 뒤 마무리합니다.`,placement:'이용 절차 안내와 신청 버튼 사이',match:/절차|단계|진행|신청|상담|계약|확정|접수/},
  scope:{question:k=>`${k}에는 어떤 항목이 포함되나요?`,fields:['기본 포함 항목','제외·추가 항목'],template:k=>`${k}의 기본 제공 범위는 [포함 항목]입니다. [제외 또는 추가 항목]은 별도이며, [적용 조건]에 따라 범위가 달라집니다.`,placement:'서비스·상품 구성 안내 아래',match:/포함|제외|제공|범위|구성|별도/},
  choice:{question:k=>`${k} 선택 시 무엇을 확인해야 하나요?`,fields:['선택 기준','조건별 차이','실제 사례'],template:k=>`${k} 선택 시 [선택 기준]을 확인해 주세요. [사용 조건 A]에는 [적합한 조건], [사용 조건 B]에는 [다른 조건]을 비교할 수 있습니다.`,placement:'특징 설명 아래 비교표와 함께',match:/선택|비교|기준|적합|권장|장점|단점|원단|소재/},
  care:{question:k=>`${k} 사용·관리 방법은 무엇인가요?`,fields:['사용·관리 방법','주의사항'],template:k=>`${k} 사용·관리 시 [사용·관리 방법]을 확인해 주세요. [주의해야 할 조건]에서는 [확인할 조치]가 필요합니다.`,placement:'사용법·관리 안내 아래',match:/세탁|관리|사용법|보관|주의|취급|사용 방법/},
  comparison:{question:k=>`${k}의 종류별 차이는 무엇인가요?`,fields:['비교할 종류','동일 기준의 차이','선택 조건'],template:k=>`${k}의 [종류 A]와 [종류 B]는 [비교 기준]에서 차이가 있습니다. [조건별 차이]를 확인하고 [사용 목적]에 맞춰 선택해 주세요.`,placement:'종류·옵션 설명 아래 비교표',match:/차이|비교|종류|옵션|장단점|특징/},
  location:{question:k=>`${answerTopicSubject(k)} 어디에서 이용할 수 있나요?`,fields:['제공 지역·위치','이용·예약 조건'],template:k=>`${answerTopicSubject(k)} [제공 지역 또는 위치]에서 이용할 수 있습니다. [운영 시간·예약 조건]을 확인한 뒤 [이용 방법]으로 신청해 주세요.`,placement:'위치·이용 안내 아래',match:/주소|위치|지역|방문|예약|운영 시간|영업 시간/},
  eligibility:{question:k=>`${answerTopicSubject(k)} 어떤 조건에서 이용할 수 있나요?`,fields:['이용 대상','필수 조건','제외 조건'],template:k=>`${answerTopicSubject(k)} [이용 대상]이 [필수 조건]을 충족할 때 이용할 수 있습니다. [제외 조건]에 해당하면 [별도 확인사항]을 먼저 확인해 주세요.`,placement:'이용 대상·신청 자격 안내 아래',match:/자격|대상|조건|제외|신청|필수/},
  proof:{question:k=>`${k}의 실제 사례는 어디에서 확인하나요?`,fields:['공개 가능한 실제 사례','기간·조건','결과 확인 자료'],template:k=>`${k}의 [실제 사례명]은 [진행 기간과 조건]에 따라 진행했습니다. [확인 가능한 결과]와 [검증 자료 또는 사례 페이지]를 함께 확인해 주세요.`,placement:'사례·후기 영역 아래',match:/사례|실적|후기|결과|검증|포트폴리오/},
};

/** A bounded pool of page text and already verified merchant products. Product names select topics, never answer facts. */
export function answerSources(data:AnswerPageData):AnswerSource[]{
  const sources:AnswerSource[]=[];const seen=new Set<string>();
  const add=(text:string,kind:AnswerSource['kind'],location:string,selector?:string,url?:string)=>{
    const value=clean(text);if(isContextOnlyEvidence(location,value,url)||value.length<2||value.length>700||isConsentBoilerplate(value)||seen.has(value)||sources.length>=100)return;
    seen.add(value);sources.push({id:`p${sources.length+1}`,text:value,kind,location:location.slice(0,300),...(selector?{selector}: {}),...(url?{url}: {})});
  };
  add(data.title||'','title','페이지 제목','title');
  add(data.description||data.ogDescription||'','description','페이지 설명');
  for(const [i,h] of (data.h1||[]).entries())add(h,'heading',`대표 제목 ${i+1}`);
  // Member posts, ads and directory cards describe other entities, not the portal.
  if(data.communityContext){
    for(const item of data.communityContext.navigation.filter(l=>l.role!=='discussion'))add(item.label,'heading','커뮤니티 탐색·이용 링크',undefined,item.url);
    return sources;
  }
  for(const doc of data.businessDocuments||[]){
    if(isOtherBranch(doc.title,data.diagnosticSeed?.page.localPlaceEvidence?.branch)||isSecondarySection(doc.title,'',doc.url))continue;
    try{if(new URL(doc.url).hostname.replace(/^www\./,'')!==new URL(data.finalUrl||data.url).hostname.replace(/^www\./,''))continue;}catch{continue;}
    add(doc.title,'heading',doc.source==='search_excerpt'?'검색 요약 제목 · 원문 미검증':'보완 원문 제목',undefined,doc.url);
    if(doc.source==='search_excerpt')continue;
    for(const section of doc.sections)if(!isSecondarySection(section.heading,section.text,doc.url))add(section.text,'body',`보완 원문 · ${section.heading||doc.title}`,undefined,doc.url);
  }
  if(data.businessDocuments?.some(d=>d.source!=='search_excerpt')&&isNonCommerce(analyzeWebsitePurpose(data)))return sources;
  if(data.productContext?.status==='observed')for(const p of data.productContext.sources){
    add([p.name,...p.categories].join(' · '),'product','확인한 자사 상품',undefined,p.url);
  }
  for(const section of data.siteEditing?.contentSections||[])if(!section.truncated&&!isSecondarySection(section.heading,section.text,section.url)){
    for(const line of section.text.split(/(?<=[.!?。])\s+/u))add(line,'body',section.heading||'서비스 본문',undefined,data.finalUrl||data.url);
  }
  const elements=data.siteEditing?.elements||[];
  const contextTexts=(data.siteEditing?.contentSections||[]).filter(s=>isSecondarySection(s.heading,s.text,s.url)).map(s=>s.text);
  const usable=elements.filter(e=>!isSecondarySection(e.section?.label||e.heading,e.text,e.href)&&!contextTexts.some(t=>t.includes(e.text))&&!e.truncated&&!['nav','header','footer'].includes(e.region||'')&&['text','heading'].includes(e.kind));
  for(const e of usable)add(e.text,e.kind==='heading'?'heading':'body',e.section?.label||e.heading||'본문',e.selector);
  if(!usable.some(e=>e.kind==='heading'))for(const h of (data.h2||[]).slice(0,10))add(h,'heading','소제목');
  // Exclude known navigation/footer copies from the fallback body pool as well.
  const chrome=elements.filter(e=>['nav','header','footer'].includes(e.region||'')).map(e=>clean(e.text));
  for(const line of (data.siteEditing?.contentSections?'':data.bodyText||'').split(/\n+/)){
    const value=clean(line);
    if(value.length<12||contextTexts.some(t=>t.includes(value)||value.includes(t))||chrome.some(t=>t.includes(value)))continue;
    add(value,'body','본문 발췌');
  }
  return sources;
}

function keyword(term:string,pool:AnswerSource[]):AnswerKeyword|null{
  const value=clean(term);if(value.length<2||value.length>40||!/[가-힣a-z]/i.test(value))return null;
  if(/^(홈페이지|사이트|회사|서비스|제품|상품|로그인|회원가입|고객센터|문의|메뉴|copyright|home)$/i.test(value))return null;
  const evidence=pool.filter(p=>compact(p.text).includes(compact(value))).sort((a,b)=>({title:4,heading:3,description:2,body:1,product:2}[b.kind]-{title:4,heading:3,description:2,body:1,product:2}[a.kind])).slice(0,3);
  if(!evidence.length)return null;
  const kinds=new Set(evidence.map(e=>e.kind));
  const confidence=kinds.has('body')&&(kinds.has('title')||kinds.has('heading'))?'high':kinds.has('title')||kinds.has('heading')?'medium':'low';
  return {term:value,evidence,confidence,reason:`${[...new Set(evidence.map(e=>e.location))].join(' · ')}에서 표현을 확인했습니다. 페이지 주제 후보이며 검색량 순위가 아닙니다.`};
}

export function fallbackKeywords(pool:AnswerSource[]):AnswerKeyword[]{
  const scores=new Map<string,number>();
  const stop=/^(입니다|합니다|있는|위한|대한|통해|전문|우리|고객|안내|확인|이용|관련|바로|가기|보기|전체|더보기|개인정보|처리방침|이용약관|네이버|카카오|사업자|대표|주식회사|copyright|the|and|for)$/i;
  for(const p of pool){
    const weight={title:12,heading:8,description:5,body:1,product:3}[p.kind];
    const tokens=[...new Set((p.text.match(/[가-힣a-zA-Z][가-힣a-zA-Z0-9+·-]{1,19}/g)||[]).map(t=>t.replace(/(에서는|으로|에서|에는|은|는|을|를|의)$/,'')))];
    for(const t of tokens)if(t.length>=2&&!stop.test(t))scores.set(t,(scores.get(t)||0)+weight);
  }
  return [...scores].sort((a,b)=>b[1]-a[1]).map(([t])=>keyword(t,pool)).filter((k):k is AnswerKeyword=>!!k).slice(0,3);
}

const RawQuestionSchema=z.object({question:z.string().min(5).max(160),intent:AnswerIntentSchema,evidenceIds:z.array(z.string().max(30)).max(3),missingFacts:z.array(z.string().min(2).max(100)).max(5)});
export const AnswerSuggestionSchema=z.object({primaryKeyword:z.string().min(2).max(40),secondaryKeywords:z.array(z.string().min(2).max(40)).max(2),topicScope:z.enum(['focused','mixed','unknown']),questions:z.array(RawQuestionSchema).length(3)});

// A single garment detail page can answer quantity, lead-time and price questions from its own copy.
export function apparelDetailQuestions(data:AnswerPageData,purpose:WebsitePurpose){
  return purpose.business?.id==='custom_apparel'&&new URL(data.finalUrl||data.url).pathname.replace(/\/+$/,'')!==''&&
    data.h1.some(h=>/과잠|야구점퍼|티셔츠|바람막이|작업복|유니폼/.test(h)&&!/룩북|카탈로그|제품 목록|공식 사이트/.test(h));
}

function defaultIntents(k:string,pool:AnswerSource[],purpose:WebsitePurpose):AnswerIntent[]{
  if(purpose.community)return ['scope','process','proof'];
  if(purpose.business)return businessProfile(purpose.business.id).questions.map(q=>q.intent);
  if(purpose.sector)return purpose.sector.questions.map(q=>q.intent);
  if(purpose.kind==='content')return ['definition','choice','proof'];
  if(purpose.kind==='education')return ['scope','eligibility','process'];
  if(purpose.kind==='public_service')return ['eligibility','process','proof'];
  if(purpose.kind==='organization')return ['definition','scope','proof'];
  if(purpose.kind==='service')return ['scope','process',purpose.pricingObserved?'price':'proof'];
  const context=[k,...pool.filter(p=>p.kind!=='body').map(p=>p.text)].join(' ');
  if(/과잠|단체복|유니폼|맞춤.?제작|의류/.test(context))return ['delivery','minimum','price'];
  if(/대행|마케팅|컨설팅|강의|교육|상담/.test(context))return ['scope','process','price'];
  if(/매장|식당|카페|음식점|숙소/.test(context))return ['location','price','choice'];
  if(pool.some(p=>p.kind==='product'))return ['choice','care','comparison'];
  if(/식품|음료|와인|가전|화장품|뷰티|제품/.test(context))return ['choice','care','comparison'];
  return ['definition','choice','process'];
}

function purposeGuide(intent:AnswerIntent,p:WebsitePurpose):IntentGuide{
  const base=ANSWER_GUIDES[intent];
  if(p.community){
    const guide={
      scope:{question:(k:string)=>`${k}에서 어떤 게시판과 실무 정보를 찾아볼 수 있나요?`,fields:['게시판별 주제와 이용 대상','공개 열람 범위'],placement:'커뮤니티 소개와 게시판 탐색 영역',match:/게시판|커뮤니티|질문|정보|포럼/},
      process:{question:(k:string)=>`${k}의 회원가입·질문 작성·댓글 참여는 어떻게 진행하나요?`,fields:['비회원 열람과 가입 조건','질문·댓글 참여 절차'],placement:'가입 안내·글쓰기·댓글 입력 전',match:/회원|가입|질문|댓글|글쓰기/},
      proof:{question:(k:string)=>`${k} 게시글의 작성자·원출처·최신성은 어떻게 확인하나요?`,fields:['작성자 표시와 작성·수정일','원출처와 답변 근거'],placement:'글 상세의 작성 정보·본문 출처·답변 영역',match:/작성|출처|날짜|답변|수정/},
    }[intent as 'scope'|'process'|'proof'];
    if(guide)return {...base,...guide,template:()=>guide.fields.map(field=>`${field}: [실제 이용 안내와 공개 글 상세에서 확인 후 작성]`).join('\n')};
  }
  if(p.business){const q=businessProfile(p.business.id).questions.find(q=>q.intent===intent);if(q)return {...base,question:()=>q.question,fields:q.fields,placement:q.placement,match:q.match,explanation:q.explanation,template:()=>q.template||q.fields.map(field=>`${field}: [${p.business?.kind==='service'?'서비스별':'상품별'} 최신 원문과 운영 자료로 확인한 내용]`).join('\n')};}
  if(p.sector){
    const q=p.sector.questions.find(q=>q.intent===intent);
    if(q){const check=sectorProfile(p.sector.id).checks.find(c=>c.id===q.checkId)!;
      return {...base,question:()=>q.question,fields:q.fields,placement:q.placement,match:check.match,
        template:()=>q.fields.map(field=>`${field}: [현재 운영 자료로 확인한 내용]`).join('\n')};
    }
  }
  if(p.kind==='content'){
    if(intent==='definition')return {...base,question:k=>`${k}의 핵심 내용과 적용 범위는 무엇인가요?`,fields:['핵심 설명','적용 범위'],template:k=>`${answerTopicSubject(k)} [원문으로 확인한 핵심 설명]입니다. [적용 범위와 예외]를 함께 확인해 주세요.`};
    if(intent==='choice')return {...base,question:k=>`${k} 자료를 읽을 때 어떤 조건과 예외를 확인해야 하나요?`,fields:['적용 조건','해석 시 주의할 예외'],template:k=>`${answerTopicSubject(k)} [적용 조건]에서 설명합니다. [예외 또는 해석 시 주의사항]은 원자료와 함께 확인해 주세요.`};
    if(intent==='proof')return {...base,question:k=>`${k}의 원출처와 최신 정보는 어디에서 확인하나요?`,fields:['작성자·발행 주체','원출처','확인 날짜'],placement:'문서의 작성자·출처·수정일 영역',match:/작성|저자|출처|참고|발행|수정|날짜|author|source|updated/i,template:k=>`${k} 자료는 [작성자 또는 발행 주체]의 [원출처]를 바탕으로 작성했습니다. [실제 확인 날짜] 기준의 내용이며 변경 사항은 원자료에서 확인해 주세요.`};
  }
  if(p.kind==='organization'&&intent==='definition')return {...base,question:k=>`${k}의 사업 분야와 제공 역량은 무엇인가요?`,fields:['사업 분야','확인 가능한 제공 역량'],template:k=>`${k}의 사업 분야는 [실제 사업 분야]입니다. [담당 조직과 확인 가능한 제공 역량]을 안내합니다.`};
  if(p.kind==='education'&&intent==='scope')return {...base,question:k=>`${k}에서는 어떤 내용을 배우나요?`,fields:['커리큘럼','학습 범위','선수 조건'],template:k=>`${k}에서는 [실제 커리큘럼]을 다룹니다. [학습 대상과 선수 조건]을 확인한 뒤 [학습 범위]를 살펴보세요.`};
  if(p.kind==='public_service'&&intent==='proof')return {...base,question:k=>`${k}의 공식 공고와 현재 조건은 어디에서 확인하나요?`,fields:['운영 기관','공식 공고','조건 확인 날짜'],placement:'공식 공고·운영 기관 안내 옆',match:/기관|공식|공고|출처|확인|수정|official|updated/i,template:k=>`${k}의 운영 기관은 [확인한 기관명]입니다. [공식 공고 링크]에서 [조건 확인 날짜] 기준의 신청 조건을 확인해 주세요.`};
  return base;
}

/** Unknown model IDs and any model-written answer prose are discarded. Facts are full source units only. */
export function buildAnswerContentPlan(data:AnswerPageData,suggestion?:unknown):AnswerContentPlan{
  const purpose=analyzeWebsitePurpose(data);
  const detail=apparelDetailQuestions(data,purpose);
  const fixedBusiness=!!purpose.business&&!detail;
  const pool=answerSources(data),products=data.productContext?.status==='observed'&&!isNonCommerce(purpose)?data.productContext.sources:[];
  const productKeywords=products.length?marketKeywordCandidates({title:data.title,description:data.description,h1:data.h1,h2:data.h2,productSources:products}).map(c=>keyword(c.keyword,pool)).filter((k):k is AnswerKeyword=>!!k).slice(0,3):[];
  const sectorKeywords=purpose.sector?sectorTopicPatterns(purpose.sector.id).flatMap(re=>{
    const term=pool.map(p=>p.text.match(re)?.[0]).find(Boolean);const candidate=term&&keyword(term,pool);return candidate?[candidate]:[];
  }).filter((k,i,a)=>a.findIndex(v=>compact(v.term)===compact(k.term))===i):[];
  const businessKeywords=(purpose.business?.keywords||[]).map(k=>keyword(k,pool)).filter((k):k is AnswerKeyword=>!!k);
  const courseKeywords=purpose.label===academyLabel?academySubjects(data).map(k=>keyword(k,pool)).filter((k):k is AnswerKeyword=>!!k):[];
  const fallback=courseKeywords.length?courseKeywords:detail?fallbackKeywords(pool):businessKeywords.length?businessKeywords:productKeywords.length?productKeywords:sectorKeywords.length?sectorKeywords:fallbackKeywords(pool);
  // Prefer the submitted page's subject over a generic heading, operator logo or navigation term.
  const headline=pool.filter(s=>!s.url&&(s.kind==='title'||s.kind==='heading'));
  const phrase=purpose.label==='박물관·미술관·과학관'?/^(?:전시|관람)\s*(?:안내|시간|예약|일정)$/
    :purpose.kind==='education'?/(?:기업|직무|리더십|사내)\s*교육\s*과정/
    :purpose.sector?.id==='medical'?/^진료\s*시간(?:표|\s*안내)?$/:null;
  const hoursTitle=purpose.sector?.id==='medical'&&headline.find(s=>s.kind==='title')?.text
    .match(/^(?:(?:병원|외래)\s*)?진료\s*시간(?:표|\s*안내)?(?=\s*(?:$|[|｜–—]|-\s+))/)?.[0];
  const specific=hoursTitle||(phrase&&[...headline.map(s=>s.text),...(data.h2||[]).slice(0,10)].map(s=>clean(s).match(phrase)?.[0]).find(Boolean));
  if(specific&&!headline.some(s=>s.text.includes(specific)))pool.unshift({id:'page-heading',text:specific,kind:'heading',location:'입력 페이지 소제목',selector:'h2'});
  const legal=purpose.sector?.id==='legal'&&pool.find(s=>s.kind==='body'&&s.url===(data.finalUrl||data.url)&&
    /^[가-힣 ]{2,14}\s*[·,]\s*[가-힣 ]{1,12}(?:분쟁|소송|법무|회생|상속|이혼)$/.test(s.text))?.text;
  const pageTopic=!fixedBusiness&&!detail&&(specific||legal);
  const parsed=AnswerSuggestionSchema.safeParse(suggestion);
  const ai=parsed.success&&!purpose.community?parsed.data:null;
  const proposed=ai&&keyword(ai.primaryKeyword,pool);
  const primary=courseKeywords[0]||(pageTopic&&keyword(pageTopic,pool))||(fixedBusiness?fallback[0]||null:(proposed&&(!products.length||proposed.evidence.some(e=>e.kind==='product'))?proposed:null)||fallback[0]||null);
  const assisted=!!(ai&&primary&&compact(primary.term)===compact(ai.primaryKeyword));
  const secondaries=(assisted?ai!.secondaryKeywords.map(k=>keyword(k,pool)).filter((k):k is AnswerKeyword=>!!k):fallback.slice(1)).filter((k,i,a)=>(!products.length||k.evidence.some(e=>e.kind==='product'))&&compact(k.term)!==compact(primary?.term||'')&&a.findIndex(v=>compact(v.term)===compact(k.term))===i).slice(0,2);
  const limited=(data.bodyText||'').trim().length<80||data.isJsHeavy===true;
  const expanded=!detail&&isNonCommerce(purpose)&&purpose.business?.id!=='international_logistics'?nonCommerceQuestionGuides(purpose,providerIdentity(data),data.diagnosticSeed?.page.localPlaceEvidence):undefined;
  const guideFor=(intent:AnswerIntent):IntentGuide=>{const q=expanded?.find(q=>q.intent===intent);return detail?ANSWER_GUIDES[intent]:q?{...q,question:()=>q.question,template:()=>q.template}:purposeGuide(intent,purpose);};
  const intents:AnswerIntent[]=detail?['delivery','minimum','price']:expanded?.map(q=>q.intent)||defaultIntents(primary?.term||'',pool,purpose);
  const fallbackRows=intents.map(intent=>({question:guideFor(intent).question(primary?.term||'이 페이지'),intent,evidenceIds:[] as string[],missingFacts:guideFor(intent).fields}));
  const rows=fixedBusiness||expanded?fallbackRows.map(row=>{
    const {match}=guideFor(row.intent);
    const rule=expanded&&serviceRule(row.intent,row.question);
    const relevance=(s:AnswerSource)=>{
      const detailPage=Number(!!s.url&&s.url!==data.finalUrl);
      const route=purpose.business?.id==='international_logistics'&&row.intent==='price'&&/출발지/.test(s.text)&&/도착지/.test(s.text);
      const preferred=rule?.prefer?.test(s.text);
      return detailPage+(route||preferred?2:0);
    };
    const matched=pool.filter(p=>p.kind==='body'&&p.text.length>=12&&match.test(p.text))
      .sort((a,b)=>relevance(b)-relevance(a)||(rule?(a.url||'').localeCompare(b.url||''):0));
    const source=matched[0]?.url;
    return {...row,evidenceIds:matched.filter(p=>p.url===source).slice(0,2).map(p=>p.id)};
  }):assisted?ai!.questions.map((q,i)=>isNonCommerce(purpose)&&(!intents.includes(q.intent)||!detail&&outOfPurpose(q.question,purpose))?fallbackRows[i]:q):fallbackRows;
  const usedQuestions=new Set<string>();
  const questions:AnswerQuestion[]=primary?rows.map((row,i)=>{
    const guide=guideFor(row.intent);
    let question=row.question;
    if(usedQuestions.has(compact(question))||/https?:|<[^>]+>|자동완성|브리핑.*(순위|선정)|\d/.test(question))question=fallbackRows[i].question;
    usedQuestions.add(compact(question));
    const evidence=[...new Set(row.evidenceIds)].flatMap(id=>{const p=pool.find(p=>p.id===id&&p.kind==='body'&&p.text.length>=12&&guide.match.test(p.text));return p?[p]:[];}).slice(0,3);
    const missingFacts=[...new Set(row.missingFacts.map(clean).filter(s=>!/[<>\d]|https?:|보장|100%/.test(s)))];
    if(!evidence.length&&!missingFacts.length)missingFacts.push(...guide.fields);
    if(limited&&!missingFacts.includes('실제 페이지의 전체 답변과 운영 조건'))missingFacts.splice(4,1,'실제 페이지의 전체 답변과 운영 조건');
    const status=evidence.length?(missingFacts.length?'partial':'supported'):(!assisted||limited)?'review':'not_observed';
    const draft=evidence.map(e=>e.text).join('\n');
    return {id:`answer-${i+1}`,question,intent:row.intent,status,evidence,missingFacts,
      draft,...(guide.explanation?{explanation:guide.explanation}:{}),template:guide.template(primary.term),placement:guide.placement,
      steps:expanded?[`${guide.placement}에 질문을 소제목으로 넣어야 합니다.`,`${guide.fields.join(' / ')}을 항목별 답변으로 써야 합니다.`]:['해당 질문과 첫 문장 답변을 고객이 읽을 수 있는 본문 텍스트로 배치합니다.','수량·금액·기간·예외 조건은 실제 운영 기준과 대조한 뒤 게시합니다.','수정 후 같은 URL을 재진단하고, 실제 검색 노출은 별도로 확인합니다.']};
  }):[];
  const searchOnly=purpose.business?.documents.length&&purpose.business.documents.every(d=>d.source==='search_excerpt');
  const notice=searchOnly?purpose.business!.note:fixedBusiness?'입력 페이지와 자사 공개 상세·이용안내에서 확인한 자료로 만든 고객 질문입니다. 답변 근거마다 원문 URL을 구분하며 상품별 조건·가격·기간·효능·인증의 정확성과 최신성은 별도로 대조해야 합니다. 추천 질문만으로 실제 검색 수요나 광고 성과를 판단할 수 없습니다.':products.length?'입력 페이지와 확인한 자사 상품 표본으로 만든 추천 질문입니다. 상품명은 주제 선택의 근거이며 가격·효능·배송·사용법의 답변 근거가 아닙니다. 표본의 대표 키워드를 사이트 전체 주력 품목으로 단정하지 않습니다. 질문 선정에는 네이버 자동완성 순위나 브리핑 노출을 사용하지 않습니다. 게시 전 실제 상품 상세와 운영 조건을 확인해 주세요.':ANSWER_CONTENT_NOTICE;
  return AnswerContentPlanSchema.parse({version:1,source:'own-page',mode:limited?'limited':assisted&&!expanded?'ai-assisted':'basic',targetUrl:data.finalUrl||data.url,observedAt:data.seoEvidence?.capturedAt||new Date().toISOString(),scope:fixedBusiness||data.businessDocuments?.some(d=>d.url!==(data.finalUrl||data.url))?'submitted-page-and-business':products.length?'submitted-page-and-products':'submitted-page',coverage:limited?'limited':'partial',observation:'not-measured',notice,primaryKeyword:primary,secondaryKeywords:secondaries,topicScope:assisted?ai!.topicScope:'unknown',questions});
}

export function answerQuestionText(question:AnswerQuestion):string{
  return `Q. ${question.question}\nA. ${question.draft||question.template}${question.missingFacts.length?`\n[게시 전 확인: ${question.missingFacts.join(' / ')}]`:''}`;
}
export function answerPlanText(plan:AnswerContentPlan):string{
  return `${ANSWER_CONTENT_TITLE}\n대표 키워드: ${plan.primaryKeyword?.term||'확인 필요'}\n${plan.notice}\n\n${plan.questions.map(answerQuestionText).join('\n\n')}`;
}
