// Trim field captions without changing product names, variants, units or prices.
export const productLabel=(name:string)=>name.replace(/^\s*(?:(?:영문|국문)?\s*(?:상품명|제품명)|product name)\s*[:：]\s*/i,'').trim();

// A catalogue value can identify a product, but is not the introduction of the shop.
export const isCatalogueField=(text:string)=>/^(?:(?:영문|국문)?\s*(?:상품명|제품명|상품\s*요약설명|상품\s*간략설명)|product name|판매가|소비자가|할인판매가|회원가|적립금|배송비|원산지|제조사|상품코드|상품색상|옵션|브랜드)\s*[:：]/i.test(text.trim());

// A store can have hundreds of short key/value rows and no visible introduction.
// Prefer an empty slot to matching arbitrary text from a category or product card.
export const isFieldRow=(text:string)=>/^[^\n:：]{1,32}\s*[:：]/u.test(text.trim());

// Language pickers and consent prompts are page controls, not descriptions.
export function isSitePrompt(text:string) {
  return /^(?:please\s+)?(?:choose|select)\s+(?:the\s+|your\s+)?(?:destination|shipping|country|language|region)\b|^(?:배송\s*)?(?:국가|언어|지역)(?:와|과|\s*및|\s*[/·])?\s*(?:국가|언어|지역)?(?:를|을)?\s*선택(?:해|하|\s|$)|^(?:we use cookies\b|accept all cookies\b|쿠키 (?:설정|사용에 동의))/i.test(text.trim());
}

// Match the action, not the end of a product category or social network label.
export function actionText(value:string) {
  return value.replace(/청결제|facebook|notebook|e-?book\b|textbook/gi,' ');
}
