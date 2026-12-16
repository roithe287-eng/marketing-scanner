import test from 'node:test';
import assert from 'node:assert/strict';
import {retailEvidence} from '../lib/retailEvidence';
import {reviewIndustry} from '../lib/industryClassifier';
import type {OwnProductSource} from '../lib/ownProductSchema';

const url='https://shop.example.org/';
const original={status:'matched' as const,category:'ecommerce' as const,label:'이커머스',sourceUrl:url,
 evidence:[{url,field:'action' as const,text:'구매하기'}]};
const input={title:'공식몰',description:'',bodyText:'',url,finalUrl:url,h1:[],h2:[]};
const items=(...names:string[])=>({url,brand:'',productLinks:[],catalogLinks:[],sparse:false,commerce:true,
 sources:names.map((name,i):OwnProductSource=>({url:url+i,name,kind:'catalog_product',description:'',categories:[]}))});
test('two product terms require independent items or a corroborating headline',()=>{
 assert.equal(retailEvidence({...input,description:'여성의류 쇼핑몰',bodyText:'고객센터\n원피스\n슬랙스'},original).label,'패션·의류 판매');
 const products=items('올리브 글로스','아이래쉬 블러쉬');
 const data={...input,productDiscovery:products};
 const d=retailEvidence(data,original);
 assert.equal(d.label,'화장품·뷰티용품 판매');
 assert.equal(new Set(d.evidence.map(e=>e.url)).size,2);
 assert.equal(retailEvidence({...input,productDiscovery:items('세럼 블러쉬 1호','세럼 블러쉬 2호')},original).label,original.label);
 products.sources[1].url='https://other.example.net/item';
 assert.equal(retailEvidence(data,original).label,original.label);
 assert.equal(retailEvidence({...input,title:'종합 쇼핑몰',productDiscovery:items('장미 글로스','립앤치크 세트')},original).label,original.label);
});
test('price rows retain source details for an identified food shop without inferring a sale',()=>{
 const data={...input,title:'정육 공식몰',bodyText:'소고기\n돼지고기\n상품명 : 신선한 소고기 판매가 : 20,000원\n상품명 : 신선한 돼지고기 판매가 : 10,000원\n장바구니'};
 const d=reviewIndustry(data);
 assert.equal(d.status,'matched');assert.equal(d.label,'식품·음료 판매');
 assert.ok(d.evidence.length>=2&&d.evidence.every(e=>e.url===url));
 assert.equal(reviewIndustry({...data,collectionNotice:'access denied'}).status,'review');
});
test('one item, a review, or a bare shop title cannot establish a specialist industry',()=>{
 for(const bodyText of ['세럼','상품리뷰\n세럼\n블러쉬','원피스\n슬랙스','']){
   const d=retailEvidence({...input,title:'뷰티 제품 공식몰',bodyText},original);
   assert.equal(d.label,'이커머스');
   assert.equal(d.evidence.length,2);
 }
 assert.equal(retailEvidence({...input,title:'꽃자재',bodyText:'플로랄폼\n플라워푸드'},original).label,'꽃·원예용품 판매');
});
test('navigation can resume at a catalogue, but review content alone is not stock',()=>{
 const d={...input,title:'닭가슴살 공식몰',bodyText:'상품리뷰\n삼계탕\n닭가슴살\n카테고리\n냉동 닭가슴살\n신선 닭고기'};
 const results=retailEvidence(d,original);
 assert.equal(results.label,'식품·음료 판매');
 assert.ok(results.evidence.every(r=>r.text!=='삼계탕'));
});
