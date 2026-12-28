import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {captureProductSeed,productSourcesFromHtml} from '../lib/productDiscovery';
import {auditProductOffer} from '../lib/productOfferAudit';
import {retailFamilies,verifiedRetailCollection} from '../lib/retailOffer';
import {buildAnswerContentPlan,type AnswerPageData} from '../lib/answerContent';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {ExpandableReport,ExpandReportButton,ReportExpanded} from '../components/report/ReportChapter';
import PageActionList from '../components/report/PageActionList';
import {actionGroups,type PageAction} from '../lib/pageActions';
import {interfaceGroups,type InterfaceAction} from '../lib/interfaceActions';

const url='https://shop.example/product/serum/9/';
const name='수분 세럼 30ml';
const product={'@type':'Product',name,offers:{'@type':'Offer',price:9900,priceCurrency:'KRW',url}};
test('storefront placeholders, navigation and sharing controls never become merchandise',()=>{
  const html='<meta property="og:title" content="강아지 장난감"><h1>{#item}</h1><p>장바구니 배송</p>'+
    '<ul><li><a href="/product/item/22/">뒤로가기</a></li><li><a href="/product/item/23/">추천메일 보내기</a></li></ul>';
  const items=productSourcesFromHtml(html,url);
  assert.deepEqual(items.map(p=>p.name),['강아지 장난감']);
  assert.deepEqual(retailFamilies('몰',items,url),['반려동물 용품']);
  assert.deepEqual(retailFamilies('어린이 장난감',[],url),['유아동 용품']);
});
test('an exact structured price on a titled product page supports retail without a second SKU',()=>{
  const title='한 해 달력스티커 세트', bodyText='장바구니 바로구매 주문수량 배송';
  const data={url,finalUrl:url,title,description:'',bodyText,h1:[title],h2:[],schemaTypes:['Product','Offer'],ctaButtons:['바로구매'],
    productDiscovery:captureProductSeed('<script type="application/ld+json">'+JSON.stringify({...product,name:title})+'</script>'+bodyText,url)};
  assert.equal(verifiedRetailCollection(data),true);
  const decision=reviewIndustry(data);
  assert.equal(decision.status,'matched');
  if(decision.status==='matched')assert.equal(decision.label,'도서·문구 판매');
  assert.equal(analyzeWebsitePurpose({...data,industryDecision:decision}).kind,'commerce');
  assert.equal(verifiedRetailCollection({...data,bodyText:'장바구니'}),false);
  assert.equal(verifiedRetailCollection({...data,finalUrl:url+'different/'}),false);
  assert.equal(verifiedRetailCollection({...data,schemaTypes:['Article']}),false);
});
test('separate regular, sale and coupon prices keep a manual check and do not fabricate a mismatch',()=>{
  const $=load('<dl><dt>판매가</dt><dd>21,000원</dd><dt>할인판매가</dt><dd>9,900원 [53%]</dd><dt>쿠폰적용가</dt><dd>8,910원 [10%]<a>다운로드</a></dd></dl>');
  const audit=auditProductOffer($,[product],url)!;
  assert.deepEqual(audit.fields[0],{id:'price',label:'판매가',page:'판매가 21,000원 · 할인판매가 9,900원 · 쿠폰적용가 8,910원',markup:'9900',state:'review'});
  assert.equal(audit.fields[1].state,'match');
  assert.equal(audit.visibleProduct,undefined);
});
test('canonical category suffix is allowed only for the same URL and declared product',()=>{
  const $=load('<link rel="canonical" href="'+url+'"><table><tr><th>판매가</th><td><span id="span_product_price_text">21,000원</span></td></tr><tr><th>할인판매가</th><td>9,900원 (11,100원 할인)</td></tr></table>');
  const current=url+'category/2/display/3/';
  assert.equal(auditProductOffer($,[product],current)?.fields[0].markup,'9900');
  for(const other of [url+'?option=A',current.replace('/9/','/99/'),current+'?size=M'])
    assert.equal(auditProductOffer($,[product],other)?.fields[0].markup,'');
  $('link').remove();
  assert.equal(auditProductOffer($,[product],current)?.fields[0].markup,'');
});
test('a museum visitor guide can outrank an operator heading in the recommendation',()=>{
  const data={url:'https://museum.example/',finalUrl:'https://museum.example/',title:'지역미술관',h1:['문화재단법인'],h2:['관람안내'],description:'지역 미술관',bodyText:'기획전\n관람시간\n전시해설',ctaButtons:['관람시간']};
  const page={...data,industryDecision:reviewIndustry(data)};
  assert.equal(buildAnswerContentPlan(page as AnswerPageData).primaryKeyword?.term,'관람안내');
});
test('full disclosure shows both checklists without changing the initial filtered view',()=>{
  const h=React.createElement;
  const items=actionGroups.map((group,i)=>({group,id:'a'+i,title:'체크 항목',state:'seen',fact:'기록',action:'수정'})) as PageAction[];
  const extra=interfaceGroups.map((group,i)=>({group,id:'b'+i,title:'점검 항목',state:'manual',fact:'기록',action:'확인'})) as InterfaceAction[];
  const checklist=h(PageActionList,{items,extra});
  const $=load(renderToStaticMarkup(h(ExpandableReport,{children:h('section',null,h(ExpandReportButton),checklist)})));
  assert.equal($('#report-area .report-expand-all[aria-expanded=false]').length,1);
  assert.equal($('.scanner-actions [data-check]').length,1);
  const all=load(renderToStaticMarkup(h(ReportExpanded.Provider,{value:true},checklist)));
  assert.equal(all('[data-check]').length,items.length+extra.length);
  assert.equal(all('.scanner-paging,.scanner-options').length,0);
});
