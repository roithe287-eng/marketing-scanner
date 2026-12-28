import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {ProductOfferAuditCard} from '../components/report/SearchAuditCards';
import type {ProductOfferAudit} from '../lib/searchEvidenceSchema';

const url='https://example.org/product/8?color=white&size=L';
const audit:ProductOfferAudit={
  visibleProduct:'원목 트레이 L <한정판>',
  product:'무광 & 유광 / '+ 'VeryLongProductName'.repeat(8),
  fields:[
    {id:'price',label:'판매가',page:'15,000원',markup:'14000',state:'mismatch'},
    {id:'currency',label:'통화',page:'KRW',markup:'KRW',state:'match'},
    {id:'inventory',label:'재고',page:'',markup:'',state:'review'},
  ],
};
function render(data:ProductOfferAudit){
  return load(renderToStaticMarkup(React.createElement(ProductOfferAuditCard,{url,audit:data})));
}

test('product links remain separate from full names, including escaped text and long strings',t=>{
  const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
  const $=render(audit);
  assert.equal($('.offer-review[open]').length,1);
  assert.equal($('.offer-link > strong').text(),audit.product);
  const link=$('.offer-link > a');
  assert.equal(link.attr('href'),url);
  assert.equal(link.text(),'원문 열기 ↗');
  assert.equal(link.attr('aria-label'),audit.product+' 원문 열기');
  assert.equal(link.attr('rel'),'noopener noreferrer');
  assert.deepEqual($('.offer-identities > div').toArray().map(row=>[$('dt',row).text(),$('dd',row).text()]),
    [['화면 상품명',audit.visibleProduct],['구조화 상품명',audit.product]]);
  assert.deepEqual($('tbody tr').toArray().map(row=>$('[data-evidence-state]',row).attr('data-evidence-state')),['mismatch','match','review']);
  assert.equal($('tbody tr').length,3);
});

test('missing visible name never exposes empty comparison inputs or an automatic mismatch',t=>{
  const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
  const $=render({...audit,visibleProduct:undefined,fields:[]});
  assert.equal($('.offer-review[open], .offer-identities, .ms-review, table').length,0);
  assert.match($('.offer-review .report-note').first().text(),/저장되지 않았습니다/);
  assert.equal($('.offer-link a').attr('href'),url);
});
