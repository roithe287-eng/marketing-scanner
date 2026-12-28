import test from 'node:test';
import assert from 'node:assert/strict';
import {naverEvidence,naverSearchLinks,pastedQuery} from '../lib/naverClipboard';
import {compareAmount,labelFacts,singleAmount} from '../lib/productLabel';
import type {ProductOfferAudit} from '../lib/searchEvidenceSchema';

const site='https://www.example.com/';
const n=(text:string,html='')=>naverEvidence(text,html,site,'가나제조','가나제조 부품','AI 탭');
test('AI Tab question can be reused without sending additional search parameters',()=>{
  const q='자동차 & 부품 #2';
  const links=naverSearchLinks(q);
  assert.equal(pastedQuery(links.tab+'&extra=off'),q);
  assert.equal(pastedQuery(links.brief),q);
  assert.equal(new URL(links.tab).searchParams.get('ssc'),'tab.ait.all');
  for(const url of [links.tab+'&query=aa',links.tab.replace('.com','.com.test'),links.tab.replace('search.naver?','not-search?')])assert.equal(pastedQuery(url),undefined);
});
test('source links deduplicate by host and path, not fragments or referrals',()=>{
  const evidence=n('제조사 안내','<a href="https://www.example.com/car?x=1&amp;y=2">제품</a><a href="https://www.example.com/car#p">공식</a>');
  assert.equal(evidence.kind,'cited');
  assert.deepEqual(evidence.links,['www.example.com/car']);
  assert.equal(n('가나제조 부품\n가나제조는 부품을 생산합니다.').kind,'mentioned');
});
test('a query, a partial screen or a different section cannot establish a citation',()=>{
  for(const input of ['가나제조 부품','AI 브리핑\n가나제조는 대표입니다.', '관련 질문\n가나제조는?', '답변을 생성 중입니다 가나제조','가격비교 가나제조','본문 바로가기\n가나제조', '새로운 대화\n가나제조'])assert.equal(n(input,'<a href="https://example.com/">공식</a>').kind,'empty');
  for(const h of ['<img src="https://example.com">','<a data-href="https://example.com/">', '<a href="javascript:void(0)">','<a href="https://example.com.invalid">','<a href="https://a@example.com/">'])assert.equal(n('외부 브랜드',h).kind,'empty');
  assert.equal(n('관련된 정보입니다.\n관련 질문\n가나제조는?', '<a href="https://example.com/">연관</a>').kind,'empty');
});
test('discount from labelled prices stays separate from transcribed badge',()=>{
  const raw='1025 독도 토너 200ml\n소비자가 15,000원 (취소선)\n판매가 11,900원';
  assert.deepEqual(labelFacts(raw),['용량·중량 200 ml','판매가 11,900원','가격 차이 3,100원','계산 할인율 20.7%']);
  assert.equal(labelFacts('21%↓\n'+raw).at(-1),'이미지 표기 21%');
  assert.equal(labelFacts('25%↓\n'+raw).at(-1),'할인 조건 확인 필요');
  assert.equal(labelFacts('소비자가 ~26,000원~\n판매가 19,500원').at(-1),'계산 할인율 25%');
  for(const x of [raw+' 쿠폰',raw+' 적립',raw+' 배송비 3,000원',raw.replace('판매가','회원가'),raw.replace('소비자가','')])assert.ok(!labelFacts(x).some(f=>f.includes('계산')));
});
test('volume comparison can stand alone for discounted items without assuming price',()=>{
  const item={product:'꽃 0.2 L',visibleProduct:'꽃 200ml'} as ProductOfferAudit;
  assert.equal(compareAmount(item,'200ml 21% 할인')?.match,true);
  assert.equal(compareAmount(item,'220ml 21% 할인')?.match,false);
  for(const text of ['용기','500g','100ml x 2','200ml + 100ml'])assert.equal(compareAmount(item,text),undefined);
  assert.equal(singleAmount('포 맨 수분 크림 75ml')?.amount,75);
});

test('an exact repeated order row, delivery and empty cart do not replace the product price',()=>{
  const title='1025 독도 토너 200ml';
  const raw=title+'\n소비자가 15,000원 (취소선)\n판매가 11,900원\n배송방법 택배\n배송비 2,500원 (30,000원 이상 구매 시 무료)\n'+title+' 11,900\nTOTAL: 0 (0개)';
  assert.deepEqual(labelFacts(raw),['용량·중량 200 ml','판매가 11,900원','가격 차이 3,100원','계산 할인율 20.7%']);
  for(const x of [raw.replace('11,900\n','12,900\n'),raw.replace('택배','택배 쿠폰 적용'),raw.replace('TOTAL: 0','TOTAL: 300'),raw.replace('배송비','회원 배송비'),raw.replace('200ml','500ml'),raw+'\n옵션 3,500원'])
    assert.ok(!labelFacts(x).some(y=>y.includes('계산')),x);
});

import {compactOrderRows} from '../lib/productLabel';
import {sparseBody} from '../lib/captureQuality';
test('two-size bundles keep both quantities and never report a unit price',()=>{
  const title='1025 독도 토너 200ml + 독도 토너 500ml 2종 세트';
  const price=[title,'소비자가 45,000원 (취소선)','판매가 40,000원','배송방법 택배','배송비 2,500원 (30,000원 이상 구매 시 무료)'];
  const cart=[...price,title,'40,000원','TOTAL : 0원 (0개)'];
  assert.deepEqual(compactOrderRows(cart),price);
  assert.deepEqual(compactOrderRows([...price,title+' 40000']),price);
  assert.equal(compactOrderRows([...price,title+' 39,000원']).at(-1),title+' 39,000원');
  const text=price.join('\n');
  assert.deepEqual(labelFacts(text),['세트 구성 200 ml + 500 ml','세트 판매가 40,000원']);
  for(const v of [text+' 쿠폰',text+'\n옵션 4,000원',text+'\n판매가 39,000원',text.replace('2종','12종'),text.replace('500ml','500g'),text.replace('500ml','500ml × 2')])assert.deepEqual(labelFacts(v),[]);
});
test('a toolbar on an otherwise blank screen does not prove the page was rendered',()=>{
  const px=new Uint8ClampedArray(480*300*4).fill(255);
  px.fill(0,0,480*50*4);
  assert.equal(sparseBody(px,480,300),true);
  px.fill(70,480*110*4,480*140*4);
  assert.equal(sparseBody(px,480,300),false);
});
