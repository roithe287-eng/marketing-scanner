import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {captureProductSeed} from '../lib/productDiscovery';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {reportGoal} from '../lib/reportGoal';

function bedding({title='봄잠 침구 전문 쇼핑몰',order=true,buy=false,second=true}={}){
  const url='https://shop.example.org/';
  const html=`<header><a href="/order/basket.html">장바구니</a>${order?'<a href="/orders">주문조회</a>':''}</header>
    <main><h1>${title}</h1>
      <article><a href="/shop/shopdetail.html?branduid=71">순면 차렵이불 50% 45,000원 90,000원</a></article>
      ${second?'<article><a href="/shop/shopdetail.html?branduid=78">베개커버 23,000원</a></article>':''}
      <a href="/qna">대량구매 문의</a>${buy?'<button>구매하기</button>':''}
    </main>`;
  const $=load(html);
  const data={url,finalUrl:url,title,description:'순면 차렵이불과 베개커버 온라인 판매',h1:[title],h2:[],
    bodyText:$('body').text(),ctaButtons:$('a,button').toArray().map(el=>$(el).text()),
    productDiscovery:captureProductSeed(html,url),siteEditing:captureSiteEditing($,url,new Headers())};
  const industryDecision=reviewIndustry(data);
  return {industryDecision,purpose:analyzeWebsitePurpose({...data,industryDecision})};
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
