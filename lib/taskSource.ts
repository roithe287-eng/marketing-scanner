import {productLabel,isSitePrompt} from './observedText';
import {shareText,type ScannerBrief} from './briefText';
import {reportSiteLabel} from './reportReadingFocus';
import type {MarketingReport} from './reportSchema';
import {editingEvidence} from './siteGuidebook';
import {sameSite} from './siteIdentity';

export type TaskQuote={label:string; text:string};
const controls=/^(?:메뉴|메뉴 열기|홈|메인|Home|홈페이지|메인화면|본문 바로가기|로그인|로그아웃|회원가입|닫기|검색|옵션 선택|사이트맵|팝업레이어 알림|더보기|자세히 보기|더 보기|제목 없음)$/i;
function sourceText(value?:string) {
  const cleaned=shareText(value||'');
  // Keep complete, non-sensitive excerpts. Never cut a price, condition or time limit in half.
  if(!cleaned||cleaned.length>160||isSitePrompt(cleaned)||controls.test(cleaned)||/\[[^\]]*제외\]|[<>]|(?:\d[ -]?){10,}/u.test(cleaned))return '';
  return cleaned;
}
function first(values:readonly string[]=[]){
  for(const value of values){
    const text=sourceText(value);
    if(text)return text;
  }
  return '';
}

/** Only text from this scan can be quoted as source material. No AI copy, competitors or industry defaults. */
export function taskSource(report:MarketingReport){
  const page=editingEvidence(report);
  const decision=report.industryDecision;
  if(!page||!sameSite(page.finalUrl,report.url)||
    (decision?.status==='review'&&['restricted','redirected'].includes(decision.reason)))return;
  const product=report.productContext;
  const name=sourceText(reportSiteLabel(report));
  const title=page.metadataTruncated?.title?'':sourceText(page.title);
  const heading=first(page.h1);
  const subtitle=first(page.h2);
  const description=page.metadataTruncated?.description?'':sourceText(page.description);
  const item=product?.status==='observed'?first(product.sources.filter(s=>sameSite(s.url,report.url)).map(s=>productLabel(s.name))):'';
  const buttons=(page.ctaButtons||[]).map(sourceText).filter(Boolean);
  const button=buttons.find(t=>/예약|신청|구매|주문|장바구니|문의|상담|다운로드|견적|배송|구독|찾기|접수/.test(t))||buttons[0]||'';
  const image=first(page.siteEditing?.elements.filter(e=>e.kind==='image')
    .map(e=>e.attributes?.alt||'').filter(t=>!/[.](?:png|webp|jpe?g|gif|svg)$/i.test(t)));
  return {name,title,heading,subtitle,description,item,button,image};
}

export type TaskSource=ReturnType<typeof taskSource>;
const labels={
  title:'문서 제목',heading:'대표 제목',subtitle:'소제목',description:'페이지 설명',
  item:'상품 원문',button:'수집한 버튼',image:'이미지 설명',
} as const;

export function taskReference(source:TaskSource,id:string,title:string,evidence=''):TaskQuote|undefined {
  if(!source)return;
  const preferred=(...fields:(keyof typeof labels)[])=>{
    for(const field of fields) {
      const text=source[field];
      if(text&&!evidence.includes(text))return {label:labels[field],text};
    }
  };
  const key=id.replace(/^(?:page|edit)-/,'');
  // Nearby copy is a reference, not proof of a missing attribute or completed action.
  if(/^(cta|links|labels|destination|goal|submit|completion|fields|placeholder|link-name|button-name)$/.test(key)||/버튼|CTA|폼|전환 경로/i.test(title))
    return preferred('button','subtitle','item','title');
  if(/^(images|source|space|image-name|share-image)$/.test(key)||/이미지|대체 문구/.test(title))
    return preferred('image','item','heading','title');
  if(/^(description|share-desc|share-copy)$/.test(key)||/검색 설명|메타 설명/.test(title))
    return preferred('description','heading','title');
  if(/^(title|share-title|canonical|index)$/.test(key)||/검색 제목|페이지 제목/.test(title))
    return preferred('title','heading','description');
  if(/^(subheads|repeat|sequence|empty-heading)$/.test(key))
    return preferred('subtitle','heading','title');
  if(/^(screen|reading|zoom)$/.test(key))
    return preferred('item','heading','button','subtitle','title');
  if(/상품|옵션|주문|가격|제품|구조화/.test(title))
    return preferred('item','heading','title','subtitle');
  return preferred('heading','title','item','subtitle','description');
}

/** Carry exactly the same redacted comparison text into the editable card and its AI prompt. */
export function sourceBrief(row:ScannerBrief,source:TaskSource):ScannerBrief {
  if(row.sample)return row;
  const ref=taskReference(source,row.id,row.title,row.evidence);
  return ref?{...row,evidence:row.evidence+' · 대조할 '+ref.label+' “'+ref.text+'”'}:row;
}
