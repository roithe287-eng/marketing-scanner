import assert from 'node:assert/strict';
import {beforeEach,test,type TestContext} from 'node:test';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import {websiteHttp} from '../lib/security/safeFetch';
import {productSourcesFromHtml,ownProductUrl,collectOwnProductContext} from '../lib/ownProductSources';
import {analyzeCompetitors} from '../lib/competitorAnalysis';
import {MarketingReportSchema} from '../lib/reportSchema';
import {buildCompetitorDocument} from '../lib/competitorDocument';
import {load as parseHtml} from 'cheerio';
import CompetitorLandscape,{ProductCollection} from '../components/report/CompetitorLandscape';
import {fixture} from './fixtures/report';
import {loadPublicProductCatalog} from '../lib/publicProductCatalog';
import {extractWebsite} from '../lib/extractWebsite';
import {capturePageEvidence} from '../lib/pageEvidence';
import {buildPrompt} from '../lib/analyzeMarketing';
import {classifyIndustry} from '../lib/industryClassifier';
import {selectSearchCandidates,finalizeSearchCandidates} from '../lib/competitorSelection';

// This isolated test suite simulates separately authorized Naver API responses.
process.env.NAVER_REPORT_SEARCH_AUTHORIZED='true';

beforeEach(t=>{(t as TestContext).mock.method(websiteHttp,'fetch',(u:string|URL,init?:RequestInit)=>globalThis.fetch(u,init));});
const html=(body:string)=>new Response(body,{headers:{'content-type':'text/html;charset=utf-8'}});
const product=(name:string,category:string)=>`<title>온누리스토어 - ${name}</title><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Product',name,description:name,category,offers:{price:999,url:'https://unrelated.example/fake-offer'}})}</script>`;
const env=()=>{const keys=['OPENAI_API_KEY','NAVER_CLIENT_ID','NAVER_CLIENT_SECRET'] as const,values=keys.map(k=>process.env[k]);process.env.OPENAI_API_KEY='local-test';process.env.NAVER_CLIENT_ID='local-test';process.env.NAVER_CLIENT_SECRET='local-test';return ()=>keys.forEach((k,i)=>{if(values[i]===undefined)delete process.env[k];else process.env[k]=values[i];});};
const own={url:'https://onnuristore.com',title:'온누리스토어',ogTitle:'온누리스토어',description:'',keywords:'',h1:[],h2:[]};

test('public product JSON is usable even when visible HTML is empty; customer state, reviews, offers and related products never enter evidence',()=>{
  const input=product('자일리멜츠 마일드민트 80정 단품','푸드')+`<script type="application/json" id="__NEXT_DATA__">${JSON.stringify({props:{pageProps:{goods:{goodsName:'프레스샷 액상비타민',categoryName:'건강기능식품'},customer:{productName:'CUSTOMER_SECRET'},reviews:[{productName:'REVIEW_SECRET'}],relatedProducts:[{productName:'RELATED_SECRET'}],allCookies:{secret:'COOKIE_SECRET'}}}})}</script>`;
  const sources=productSourcesFromHtml(input,own.url+'/goods/181632');
  assert.deepEqual(sources.map(p=>p.name),['자일리멜츠 마일드민트 80정 단품','프레스샷 액상비타민']);
  assert.doesNotMatch(JSON.stringify(sources),/SECRET|999|unrelated/);
  assert.deepEqual(productSourcesFromHtml('<title>온누리스토어</title><footer>건강기능식품판매업신고</footer>',own.url),[]);
});

test('discovery permits only same-merchant public product URLs and deduplicates tracking parameters',()=>{
  assert.equal(ownProductUrl('/goods/181632?utm_source=naver&inflow=GS#review',own.url),own.url+'/goods/181632');
  assert.equal(ownProductUrl('https://www.onnuristore.com/goods/181632',own.url),'https://www.onnuristore.com/goods/181632');
  for(const value of ['https://onnuristore.com.evil.example/goods/123','http://127.0.0.1/goods/123','https://elsewhere.example/goods/123','/auth/login','/goods/list/search/비타민','/goods/event','/api/products/123','/mypage/products/123'])assert.equal(ownProductUrl(value,own.url),null,value);
});

test('a sparse Onnuri storefront recovers its own products via official URL discovery, keeps API snippets out of AI, and still excludes recruitment competitors',async t=>{
  const restore=env(),ownPages:string[]=[],queries:string[]=[];let prompt='';
  t.mock.method(globalThis,'fetch',async(input:unknown,init?:RequestInit)=>{
    const u=new URL(String(input));
    if(u.hostname==='api.openai.com'){prompt=String(init?.body);assert.match(prompt,/프레스샷 액상비타민/);assert.doesNotMatch(prompt,/API_SNIPPET_SECRET|API_TITLE_SECRET/);return Response.json({choices:[{message:{content:'{"keyword":"비타민"}'}}]});}
    if(u.hostname==='openapi.naver.com'){
      const q=u.searchParams.get('query')!;queries.push(q);
      return Response.json({items:q.startsWith('site:')?[
        {link:own.url+'/goods/123?utm_source=naver',title:'API_TITLE_SECRET 첫 상품',description:'API_SNIPPET_SECRET'},
        {link:own.url+'/goods/123?inflow=GS',title:'API_TITLE_SECRET 첫 상품',description:'API_SNIPPET_SECRET'},
        {link:own.url+'/goods/124',title:'다른 상품',description:'API_SNIPPET_SECRET'},
        {link:'https://saramin.co.kr/goods/333',title:'기업 채용',description:'API_SNIPPET_SECRET'},
      ]:[{link:'https://saramin.co.kr/',title:'비타민 채용',description:''},{link:'https://vitamins.example/',title:'비타민 전문몰',description:'API_SNIPPET_SECRET'}]});
    }
    if(u.hostname==='onnuristore.com'){
      if(u.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
      if(u.pathname==='/sitemap.xml')return new Response('',{status:404});
      ownPages.push(u.href);
      if(u.pathname==='/')return html('<title>온누리스토어</title><main><div id="products"></div></main>');
      if(u.pathname==='/goods/123')return html(product('프레스샷 액상비타민','건강기능식품'));
      if(u.pathname==='/goods/124')return html(product('차일드라이프 어린이 비타민','건강기능식품'));
      throw new Error('Unexpected merchant page');
    }
    assert.equal(u.hostname,'vitamins.example');if(u.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
    return html('<title>비타민 전문몰</title><meta name="description" content="영양제와 비타민 판매"><main><button>구매하기</button></main>');
  });
  try{
    const result=await analyzeCompetitors(own);assert.ok(result);assert.equal(result.searchKeyword,'비타민');
    assert.deepEqual(queries,['site:onnuristore.com','비타민 쇼핑몰']);assert.equal(ownPages.length,3);assert.equal(new Set(ownPages).size,3);
    assert.equal(result.research.productContext?.status,'observed');assert.equal(result.research.productContext?.sources.length,2);
    assert.equal(result.ourSite.metaDescription,'');assert.deepEqual(result.competitors.map(p=>p.domain),['vitamins.example']);
    assert.ok(result.research.keywordEvidence.some(e=>e.field.startsWith('상품명')));
    const report=MarketingReportSchema.parse({...fixture,competitorAnalysis:result});
    const markup=renderToStaticMarkup(React.createElement(CompetitorLandscape,{report}));assert.match(markup,/확인한 상품군의 비교 키워드|자사 상품 원문 확인/);assert.match(markup,/표본 2개/);
    assert.match(buildCompetitorDocument(report).map(b=>b.text).join('\n'),/프레스샷 액상비타민/);
    assert.doesNotMatch(prompt,/API_SNIPPET_SECRET/);
  }finally{restore();}
});

test('existing public product links avoid an unnecessary search API call',async t=>{
  t.mock.method(globalThis,'fetch',async(input:unknown)=>{
    const u=new URL(String(input));assert.equal(u.hostname,'onnuristore.com');
    if(u.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
    if(u.pathname==='/')return html('<a href="/goods/181632">商品</a>');
    assert.equal(u.pathname,'/goods/181632');return html(product('자일리멜츠 마일드민트 80정 단품','푸드'));
  });
  const result=await collectOwnProductContext(own.url);assert.equal(result.discovery,'public_links');assert.equal(result.sources.length,1);assert.equal(result.attemptedPages,2);
});

test('shopping search can recover merchant product URLs when the web index has no product links, without trusting mall names or third-party summaries',async t=>{
  const restore=env();
  t.mock.method(globalThis,'fetch',async(input:unknown)=>{
    const u=new URL(String(input));
    if(u.hostname==='openapi.naver.com')return Response.json({items:u.pathname.endsWith('shop.json')?[
      {link:own.url+'/goods/181632',title:'API title is not evidence',mallName:'온누리스토어'},
      {link:'https://another.example/goods/123',title:'Other retailer',mallName:'온누리스토어'},
    ]:[{link:own.url,title:'온누리스토어',description:'API description is not evidence'}]});
    assert.equal(u.hostname,'onnuristore.com');
    if(u.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
    if(u.pathname==='/sitemap.xml')return new Response('',{status:404});
    if(u.pathname==='/')return html('<title>온누리스토어</title><main>JS storefront</main>');
    assert.equal(u.pathname,'/goods/181632');return html(product('자일리멜츠 마일드민트 80정 단품','푸드'));
  });
  try{const context=await collectOwnProductContext(own.url);assert.equal(context.status,'observed');assert.equal(context.discovery,'naver_shop');assert.equal(context.sources.length,1);assert.doesNotMatch(JSON.stringify(context.sources),/API title|API description|Other retailer/);assert.deepEqual(context.discoveryAttempts?.map(a=>a.productLinkCount),[0,0,1]);}finally{restore();}
});

test('robots path restrictions and cross-origin redirects are respected before product requests',async t=>{
  const seen:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:unknown)=>{
    const u=new URL(String(input));seen.push(u.href);assert.equal(u.hostname,'onnuristore.com');
    if(u.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /goods/private\nAllow: /');
    if(u.pathname==='/')return html('<a href="/goods/private">private</a><a href="/goods/123">public</a>');
    assert.equal(u.pathname,'/goods/123');return new Response('',{status:302,headers:{location:'https://another.example/goods/123'}});
  });
  const result=await collectOwnProductContext(own.url);assert.equal(result.sources.length,0);assert.equal(result.status,'blocked');assert.ok(!seen.some(u=>u.includes('/goods/private')));
});

test('unavailable robots or blocked responses produce a collection limitation, never a fabricated product classification',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('unavailable',{status:503}));
  const context=await collectOwnProductContext(own.url);assert.equal(context.status,'unavailable');assert.deepEqual(context.sources,[]);
  const restore=env();delete process.env.OPENAI_API_KEY;
  try{const result=await analyzeCompetitors(own);assert.ok(result);assert.equal(result.searchKeyword,'');assert.equal(result.research.selectionStatus,'insufficient_source');assert.match(result.research.selectionMessage!,/공개 원문에서 비교할 상품군을 확인하지 못했습니다/);}finally{restore();}
});

test('the public main-page catalog retains displayed product fields only, without credentials or private commerce data',async t=>{
  const requests:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:unknown,init?:RequestInit)=>{
    const u=new URL(String(input));requests.push(u.href);assert.equal(u.hostname,'api.onnuristore.com');
    const headers=new Headers(init?.headers);assert.equal(headers.get('authorization'),null);assert.equal(headers.get('cookie'),null);
    if(u.pathname==='/robots.txt')return new Response('',{status:404});
    assert.equal(u.pathname,'/api/v1/open/main/brand-pages');
    return Response.json({data:Array.from({length:15},(_,i)=>({brandName:`브랜드 ${i}`,customer:{secret:'CUSTOMER_SECRET'},mainDisplayProductItems:[{productItemId:i+100,displayName:'숨긴 상품',isDisplay:false},{productItemId:i+200,displayName:`공개 비타민 ${i}`,isDisplay:true,isActive:true,stockCount:'STOCK_SECRET',costPrice:'COST_SECRET',commission:'COMMISSION_SECRET',orderProductCount:'ORDER_SECRET'}]}))});
  });
  const products=await loadPublicProductCatalog(own.url);assert.equal(products.length,12);assert.equal(products[0].url,own.url+'/goods/200');assert.equal(products[0].kind,'catalog_product');
  assert.doesNotMatch(JSON.stringify(products),/SECRET|숨긴 상품|stock|cost|commission|order/i);assert.equal(requests.length,2);
});

test('catalog evidence survives unavailable detail pages and avoids dependence on search-engine indexing',async t=>{
  const requests:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:unknown)=>{
    const u=new URL(String(input));requests.push(u.href);assert.notEqual(u.hostname,'openapi.naver.com');
    if(u.pathname==='/robots.txt')return u.hostname==='api.onnuristore.com'?new Response('',{status:404}):new Response('User-agent: *\nAllow: /');
    if(u.hostname==='api.onnuristore.com')return Response.json({data:Array.from({length:6},(_,i)=>({mainDisplayProductItems:[{productItemId:i+100,displayName:`공개 비타민 ${i}`,isDisplay:true}]}))});
    if(u.pathname==='/')return html('<title>온누리스토어</title><main>dynamic</main>');
    return new Response('Unavailable',{status:503});
  });
  const context=await collectOwnProductContext(own.url);assert.equal(context.status,'observed');assert.equal(context.discovery,'public_catalog');assert.equal(context.sources.length,6);assert.equal(context.attemptedPages,5);
  assert.equal(requests.filter(u=>u.includes('/goods/')).length,4);assert.equal(new Set(context.sources.map(s=>s.url)).size,6);
});

test('the catalog adapter never probes unrelated sites or bypasses a robots restriction',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async(input:unknown)=>{calls++;assert.equal(new URL(String(input)).pathname,'/robots.txt');return new Response('User-agent: *\nDisallow: /api/');});
  assert.deepEqual(await loadPublicProductCatalog('https://onnuristore.com.other.example'),[]);assert.equal(calls,0);
  assert.deepEqual(await loadPublicProductCatalog(own.url),[]);assert.equal(calls,1);
});

test('main diagnosis sees real product context while raw SEO observations remain unchanged and shared/PDF reports preserve the source',async t=>{
  t.mock.method(globalThis,'fetch',async(input:unknown)=>String(input).endsWith('/robots.txt')?new Response('User-agent: *\nAllow: /'):html('<title>온누리스토어</title><main>동적 상품 영역</main>'));
  const data=await extractWebsite(own.url);
  const raw=capturePageEvidence(data);
  data.productContext={status:'observed',discovery:'public_catalog',attemptedPages:0,note:'공개 상품 목록 표본 · HTML SEO와 별도',sources:[{url:own.url+'/goods/123',name:'프레스샷 액상비타민',description:'',categories:[],kind:'catalog_product'}]};
  assert.match(buildPrompt(data),/프레스샷 액상비타민/);assert.match(buildPrompt(data),/판매 상품 부재·사이트 전체 상품 정보 부족으로 진단하지 않는다/);
  assert.deepEqual({...capturePageEvidence(data),capturedAt:raw.capturedAt},raw);assert.deepEqual(data.h1,[]);assert.ok(!data.schemaTypes.includes('Product'));assert.doesNotMatch(data.bodyText,/비타민/);
  assert.equal(await classifyIndustry(data),'ecommerce');
  const report=MarketingReportSchema.parse({...fixture,productContext:data.productContext});
  assert.equal(report.productContext?.sources[0].name,'프레스샷 액상비타민');
  const {buildReportDocument}=await import('../lib/reportDocument');assert.match(buildReportDocument(report).map(b=>b.text).join('\n'),/상품 정보 보완 · 공개 상품 표본 1개/);
});

test('repeated concrete product names override one broad category and merchant scans exclude information-only sites',async t=>{
  const restore=env(),names=['프레스샷 액상비타민','베지핏 비타민B','테라브레스 구강청결제'];const queries:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:unknown)=>{
    const u=new URL(String(input));
    if(u.hostname==='api.openai.com')return Response.json({choices:[{message:{content:'{"keyword":"건강용품"}'}}]});
    if(u.hostname==='openapi.naver.com'){queries.push(u.searchParams.get('query')!);return Response.json({items:[{link:'https://health-info.example/',title:'비타민 안내센터',description:'비타민 권장량 안내'},{link:'https://vitamin-shop.example/',title:'비타민 전문몰',description:'비타민 전문몰'}]});}
    if(u.pathname==='/robots.txt')return u.hostname==='api.onnuristore.com'?new Response('',{status:404}):new Response('User-agent: *\nAllow: /');
    if(u.hostname==='api.onnuristore.com')return Response.json({data:names.map((displayName,i)=>({mainDisplayProductItems:[{productItemId:i+1,displayName}]}))});
    if(u.hostname==='onnuristore.com')return u.pathname==='/'?html('<title>온누리스토어</title>'):html(product(names[Number(u.pathname.split('/').pop())-1],'헬스/건강용품'));
    if(u.hostname==='health-info.example')return html('<title>비타민 안내센터</title><meta name="description" content="비타민 권장량 안내">');
    assert.equal(u.hostname,'vitamin-shop.example');return html('<title>비타민 전문몰</title><meta name="description" content="비타민 상품 쇼핑몰"><button>구매하기</button>');
  });
  try{const result=await analyzeCompetitors(own);assert.ok(result);assert.equal(result.searchKeyword,'비타민');assert.equal(result.keywordSource,'fallback');assert.deepEqual(queries,['비타민 쇼핑몰']);assert.equal(result.research.attemptedKeywords[0],'비타민 쇼핑몰');assert.deepEqual(result.competitors.map(c=>c.domain),['vitamin-shop.example']);assert.ok(result.filtering.excluded.some(c=>c.domain==='health-info.example'&&c.reason.includes('직접 제공하는 상품')));}finally{restore();}
});

test('merchant research inspects late shopping candidates before information pages while preserving API rank',()=>{
  const items=[...Array.from({length:8},(_,i)=>({link:`https://info${i}.example/`,title:'비타민 안내센터',description:'비타민의 종류'})),{link:'https://shop.example/',title:'비타민 전문몰',description:'비타민 쇼핑몰'}];
  const selected=selectSearchCandidates(items,'onnuristore.com','비타민',8,true);assert.equal(selected.candidates[0].domain,'shop.example');assert.equal(selected.candidates[0].searchRank,9);
  const pages=selected.candidates.map(c=>({...c,metaTitle:c.title,metaDescription:c.description}));const result=finalizeSearchCandidates(pages,'비타민',selected.excluded,5,true);assert.deepEqual(result.map(c=>c.domain),['shop.example']);
});

test('product samples keep their exact source link, label and safe fallback without hiding long names',()=>{
  const name='싱글오리진 커피 '.repeat(20).trim();
  const url='https://shop.example/products/item?no=17&color=black#detail';
  const good={name,url,description:'',categories:['원두','커피'],kind:'product_page' as const};
  const $=parseHtml(renderToStaticMarkup(React.createElement(ProductCollection,{context:{
    status:'observed',discovery:'public_links',note:'',attemptedPages:2,sources:[good,{...good,name:'다른 상품',url:'javascript:void(0)'}]
  }})));
  const links=$('.own-product-sources a');
  assert.equal(links.length,1);
  assert.equal(links.attr('href'),url);
  assert.equal(links.attr('aria-label'),'상품 원문 확인 · 1. '+name);
  assert.equal($('.own-product-category').first().text(),'원두 / 커피');
  assert.equal($('.own-product-unavailable').text(),'원문 주소 확인 필요');
});

test('a generic option route can join a named product only for the same unambiguous path, number and host',()=>{
  const product={name:'싱글오리진',url:'https://shop.example/product/bean/8534/',description:'',categories:[],kind:'product_page' as const};
  const option={...product,name:'옵션 선택',url:'https://www.shop.example/product/bean/8534/category/1/display/3/'};
  const sources=[option,product,...['other.example/product/bean/8534/','shop.example/product/bean/8535/','shop.example/product/other/8534/','shop.example/product/bean/8534/?sku=red'].map(part=>({...option,url:'https://'+part}))];
  const $=parseHtml(renderToStaticMarkup(React.createElement(ProductCollection,{context:{status:'observed',discovery:'public_catalog',note:'',attemptedPages:1,sources}})));
  assert.equal($('.own-product-sources>li').length,5);
  assert.equal($('.product-option-link').length,1);
  assert.equal($('.product-option-link').attr('href'),option.url);
  assert.equal($('.product-option-link').closest('li').find('strong').text(),product.name);
  assert.deepEqual($('.own-product-sources a').toArray().map(a=>$(a).attr('href')).sort(),sources.map(s=>s.url).sort());
  assert.equal(sources[0].name,'옵션 선택');
});
