// Retain only a short, typed phrase from the seller's body, never the entire
// candidate page, a list of prices, contact details, or a search snippet.
export const offerFacts=[
  {label:'최소 주문 수량',owner:'영업',topic:/최소\s*(?:주문|발주|수량)|소량|MOQ/i,
    value:/(?:최소\s*(?:주문|발주)(?:\s*수량)?|MOQ)\s*[:：]?\s*\d{1,6}\s*(?:개|세트|장|대|벌|박스|kg|EA)(?:\s*이상)?/i},
  {label:'제작·납품 기간',owner:'생산·물류',topic:/납기|제작\s*(?:기간|일정)|납품|리드\s*타임/,
    value:/(?:제작\s*기간|납품\s*기간|납기)\s*[:：]?\s*(?:영업일\s*)?\d{1,3}(?:\s*[~-]\s*\d{1,3})?\s*(?:영업일|일|주)(?:\s*이내)?/},
  {label:'배송비',owner:'쇼핑몰 운영',topic:/배송비|배송료|운송비|무료\s*배송/,
    value:/(?:기본\s*)?(?:배송비|배송료)\s*[:：]?\s*(?:무료|\d{1,3}(?:,\d{3}){1,2}\s*원|\d{1,7}\s*원)/},
  {label:'영업시간',owner:'매장 운영',topic:/영업|운영\s*시간|몇\s*시|문을?\s*열/,
    value:/(?:영업|운영)\s*시간\s*[:：]?\s*(?:평일\s*)?(?:[01]?\d|2[0-3]):[0-5]\d\s*[~-]\s*(?:[01]?\d|2[0-3]):[0-5]\d/},
  {label:'교환·반품 기한',owner:'고객지원',topic:/교환|반품|환불/,
    value:/(?:교환|반품)(?:\s*가능)?\s*(?:기한|기간)\s*[:：]?\s*(?:수령\s*(?:후|일로부터)\s*)?\d{1,3}\s*일(?:\s*이내)?/},
] as const;

export function offerPhrases(body:string):string[]{
  const lines=body.slice(0,4000).split(/\n/).filter(line=>!/(?:예시|후기|종료|제외|미정|경쟁사|아닙|불가|변경\s*전|할인\s*전)/.test(line));
  return offerFacts.flatMap(({value})=>{
    const matches=lines.flatMap(s=>Array.from(s.matchAll(new RegExp(value,'gi')),m=>m[0]));
    return new Set(matches).size===1?[matches[0]]:[];
  });
}
