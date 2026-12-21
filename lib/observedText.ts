// Trim field captions without changing product names, variants, units or prices.
export const productLabel=(name:string)=>name.replace(/^\s*(?:상품명|제품명|product name)\s*[:：]\s*/i,'').trim();

// Language pickers and consent prompts are page controls, not descriptions.
export function isSitePrompt(text:string) {
  return /^(?:please\s+)?(?:choose|select)\s+(?:the\s+|your\s+)?(?:destination|shipping|country|language|region)\b|^(?:배송\s*)?(?:국가|언어|지역)(?:와|과|\s*및|\s*[/·])?\s*(?:국가|언어|지역)?(?:를|을)?\s*선택(?:해|하|\s|$)|^(?:we use cookies\b|accept all cookies\b|쿠키 (?:설정|사용에 동의))/i.test(text.trim());
}

// Match the action, not the end of a product category or social network label.
export function actionText(value:string) {
  return value.replace(/청결제|facebook|notebook|e-?book\b|textbook/gi,' ');
}
