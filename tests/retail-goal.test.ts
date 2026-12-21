import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {captureProductSeed} from '../lib/productDiscovery';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {reportGoal} from '../lib/reportGoal';

function bedding({cards='',title='봄잠 침구 전문 쇼핑몰',order=true,buy=false,second=true}={}){
  const url='https://shop.example.org/';
  const html=`<header><a href="/order/basket.html">장바구니</a>${order?'<a href="/orders">주문조회</a>':''}</header>
    <main><h1>${title}</h1>
      ${cards||`<article><a href="/shop/shopdetail.html?branduid=71">순면 차렵이불 50% 45,000원 90,000원</a></article>
      ${second?'<article><a href="/shop/shopdetail.html?branduid=78">베개커버 23,000원</a></article>':''}`}
      <a href="/qna">대량구매 문의</a>${buy?'<button>구매하기</button>':''}
    </main>`;
  const $=load(html);
  const data={url,finalUrl:url,title,description:'순면 차렵이불과 베개커버 온라인 판매',h1:[title],h2:[],
    bodyText:$('body').text(),ctaButtons:$('a,button').toArray().map(el=>$(el).text()),
    productDiscovery:captureProductSeed(html,url),siteEditing:captureSiteEditing($,url,new Headers())};
  const industryDecision=reviewIndustry(data);
  return {data,industryDecision,purpose:analyzeWebsitePurpose({...data,industryDecision})};
}

test('priced retail catalogues keep checkout as a review target when only bulk enquiries are visible',()=>{
  for(const order of [true,false]){
    const {industryDecision,purpose}=bedding({order});
    assert.equal(industryDecision.status,'matched');
    assert.equal(industryDecision.label,'홈패브릭 판매');
    assert.equal(purpose.kind,'commerce');
    assert.deepEqual(purpose.goal,{key:'purchase',label:'상품 상세·구매 경로 점검',observed:false,evidence:[]});
    assert.equal(purpose.checks.find(c=>c.id==='goal')?.status,'review');
    assert.doesNotMatch(reportGoal(purpose)!.label,/문의|구매 완료/);
  }
});

test('observed checkout excludes the secondary enquiry link from its evidence',()=>{
  const {purpose}=bedding({buy:true});
  assert.equal(reportGoal(purpose)?.label,'구매 완료');
  assert.deepEqual(purpose.goal.evidence.map(e=>e.text),['구매하기']);
});

test('wholesale shops and insufficient catalogue evidence retain the actual quote enquiry',()=>{
  for(const input of [{title:'봄잠 침구 도매 전문 쇼핑몰'},{second:false}]){
    const {purpose}=bedding(input);
    assert.equal(purpose.goal.key,'contact');
    assert.equal(reportGoal(purpose)?.label,'견적 문의 접수');
  }
});

function card(id:number,name:string,price:string,alt=name){
  return `<article><a href="/shop/shopdetail.html?branduid=${id}"><img alt="${alt}"></a>
    <p>${name} <span>${price}</span></p></article>`;
}

test('a separate price below each product name also supports a retail goal',()=>{
  const cards=card(1,'여름 순면 차렵이불 세트','판매가 35,000원')+card(2,'여름 순면 베개커버 세트','15,000원');
  const {purpose}=bedding({order:false,cards});
  assert.equal(purpose.goal.key,'purchase');
  assert.equal(purpose.goal.observed,false);
});

test('distinct discount cards with image labels and review counters support a retail goal',()=>{
  const first=card(1,'여름 순면 차렵이불 세트 (SS/Q)','60% 124,900원 313,000원 리뷰 0','침구 상품 이미지');
  const second=card(2,'봄맞이 베개커버 세트','25% 15,000원 20,000원 리뷰 6','침구 상품 이미지');
  const {purpose,data,industryDecision}=bedding({order:false,cards:first+second});
  assert.equal(purpose.goal.key,'purchase');
  assert.equal(purpose.goal.observed,false);
  const mobile={...data,industryDecision,productDiscovery:{...data.productDiscovery,productLinks:[],sources:[]}};
  assert.equal(analyzeWebsitePurpose(mobile).goal.key,'purchase');
  assert.equal(analyzeWebsitePurpose({...mobile,bodyText:mobile.bodyText.replace('장바구니','')}).goal.key,'contact');
  for(const cards of [first+first,first+card(2,'여름 베개커버','가격 문의'),card(1,'순면 여름 이불 세트','')+card(2,'여름 베개커버 세트','정상가 20,000원 15,000원')]){
    assert.equal(bedding({order:false,cards}).purpose.goal.key,'contact');
  }
});
