import {AccessError} from './security/request';
import {publicUrl} from './security/safeFetch';
import {sameSite} from './siteIdentity';

export function captureTarget(value:string){
  const u=publicUrl(value);
  if(!/^https?:$/.test(u.protocol)||/(^|\.)(naver\.com|naver\.me|naver\.net|daum\.net|google\.com|google\.co\.kr|bing\.com|mktscanner\.com)\.?$/i.test(u.hostname)||
    /(?:^|\/)(?:sign[-_]?in|login|oauth|admin|checkout|order|pay|cart|mypage|account|member|reset|auth|private|invoice|logout)(?:[/.?_-]|$)/i.test(decodeURIComponent(u.pathname))||
    Array.from(u.searchParams.keys()).some(k=>!/^(?:id|no|idx|product_no|cate_no|display_group|category|productId|goodsNo|itemId|productCode|lang|page|utm_\w+|gclid|fbclid)$/i.test(k)))
    throw new AccessError(422,'공개 홈페이지나 상품 상세 주소를 이용하세요.');
  for(const k of Array.from(u.searchParams.keys()))if(/^(?:utm_|gclid|fbclid)/i.test(k))u.searchParams.delete(k);
  u.hash='';return u;
}

export function permittedMedia(url:URL,base:URL){
  if(url.protocol!=='https:'&&url.origin!==base.origin)return false;
  if(/(?:^|\.)(?:naver\.com|naver\.me|mktscanner\.com)\.?$/i.test(url.hostname))return false;
  return url.origin===base.origin||sameSite(url.href,base.href)||
    /(?:^|\.)(?:cafe24img\.com|pstatic\.net|makeshop\.co\.kr|imweb\.me|imweb\.com|shopify\.com|s3\.ap-northeast-2\.amazonaws\.com|cdn\.jsdelivr\.net|cloudfront\.net)$/i.test(url.hostname);
}

export function sameCaptureSite(from:URL,to:URL){
  return sameSite(from.href,to.href)||sameSite(to.href,from.href);
}
