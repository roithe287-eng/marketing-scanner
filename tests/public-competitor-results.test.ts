import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {createElement} from 'react';
import {load} from 'cheerio';
import {renderToStaticMarkup} from 'react-dom/server';
import {analyzeCompetitors} from '../lib/competitorAnalysis';
import {buildCompetitionScope} from '../lib/competitionScope';
import {commercialSearchSnapshot} from '../lib/naverReportPolicy';
import {publicCompetitorCitations} from '../lib/publicCompetitorSearch';
import {MarketingReportSchema} from '../lib/reportSchema';
import {buildCompetitorDocument} from '../lib/competitorDocument';
import {websiteHttp} from '../lib/security/safeFetch';
import CompetitorUrlPanel from '../components/report/CompetitorUrlPanel';
import {fixture} from './fixtures/report';

const ownUrl='https://erp-owner.example/';
const own={url:ownUrl,title:'회계 ERP 소프트웨어 솔루션',ogTitle:'',description:'업무용 소프트웨어를 개발합니다. 기업 회계 ERP 솔루션을 제공합니다.',h1:['기업 회계 ERP'],keywords:'회계 ERP',bodyText:'회계 ERP 솔루션을 제공하고 업무용 소프트웨어를 개발합니다.'};
const titleFor='기업 ERP 회계 시스템 솔루션';
const peer='https://verified-peer.example/services/accounting';
const oldAlias='https://verified-peer.example/offer';
const blocked='https://blocked-peer.example/';
const unrelated='https://unrelated-provider.example/';
const aliasDomains='https://alternate-owner.example/';
const unknown='https://unknown-provider.example/';
const searchedOnly='https://invented-by-text.example/';
const marketplace='https://coupang.com/erp/';
const citation=(url:string,title=titleFor)=>({type:'url_citation',url,title});
const response=(annotations:unknown[])=>({status:'completed',output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:`검증되지 않은 모델 출력 ${searchedOnly}`,annotations}]}]});
function withoutNaver(t:TestContext){
  const saved={key:process.env.OPENAI_API_KEY,authorized:process.env.NAVER_REPORT_SEARCH_AUTHORIZED};
  process.env.OPENAI_API_KEY='test-only';
  delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
  t.after(()=>{if(saved.key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=saved.key;if(saved.authorized===undefined)delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;else process.env.NAVER_REPORT_SEARCH_AUTHORIZED=saved.authorized;});
}

test('public competitor discovery accepts citations only after a completed web search',()=>{
  const sources=publicCompetitorCitations(response([citation(peer+'#features'),citation(peer),citation(ownUrl),citation('http://127.0.0.1:1234/')]),ownUrl);
  assert.deepEqual(sources.map(source=>source.link),[peer]);
  assert.throws(()=>publicCompetitorCitations({status:'completed',output:[{type:'message',content:[{type:'output_text',annotations:[citation(peer)]}]}]},ownUrl));
});

test('general industries obtain verified direct URLs even without Naver search authorization',async t=>{
  withoutNaver(t);
  let hostedLookups=0;
  t.mock.method(globalThis,'fetch',async(input:string|URL,options:RequestInit)=>{
    assert.equal(String(input),'https://api.openai.com/v1/responses');
    hostedLookups++;
    const request=JSON.parse(String(options.body));
    assert.equal(request.tools[0].type,'web_search');
    assert.equal(request.tool_choice,'required');
    assert.equal(request.store,false);
    return Response.json(response([citation(oldAlias),citation(blocked),citation(unrelated),citation(unknown),citation(aliasDomains),citation(marketplace)]));
  });
  const visited:string[]=[];
  t.mock.method(websiteHttp,'fetch',async (input:string|URL,options:RequestInit)=>{
    const url=new URL(input);
    visited.push(url.href);
    assert.match(new Headers(options.headers).get('User-Agent')||'',/^JinjjaScanner\//);
    assert.equal(options.redirect,'manual');
    if(url.pathname==='/robots.txt')return new Response(url.hostname==='blocked-peer.example'?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /',{headers:{'content-type':'text/plain'}});
    if(url.href===oldAlias)return new Response(null,{status:302,headers:{location:'/services/accounting'}});
    if(url.href===peer)return new Response('<title>한빛 업무 ERP</title><main><h1>기업 회계 ERP 솔루션</h1><p>회계 ERP 솔루션을 운영합니다. 업무용 소프트웨어를 개발합니다.</p><button>데모 문의</button></main>',{headers:{'content-type':'text/html; charset=utf-8'}});
    if(url.href===unrelated)return new Response('<title>교육 LMS 소프트웨어</title><main><h1>학습 관리 시스템 개발</h1><p>학습 운영 솔루션을 개발합니다.</p></main>',{headers:{'content-type':'text/html'}});
    if(url.href===aliasDomains)return new Response(`<title>${own.title}</title><link rel="canonical" href="${ownUrl}"><main><h1>회계 ERP 소프트웨어</h1><p>업무용 소프트웨어를 개발합니다.</p></main>`,{headers:{'content-type':'text/html'}});
    if(url.href===unknown)return new Response('<title>홈</title><main>브랜드 안내</main>',{headers:{'content-type':'text/html'}});
    assert.fail(`unexpected candidate request ${url}`);
  });
  const analysis=await analyzeCompetitors({...own,scope:buildCompetitionScope(own)});
  assert.ok(analysis);
  assert.equal(hostedLookups,1);
  assert.equal(analysis.research.provider,'public_web');
  assert.deepEqual(analysis.competitors.map(item=>item.link),[peer],JSON.stringify({research:analysis.research.selectionStatus,excluded:analysis.filtering.excluded,visited}));
  assert.deepEqual(analysis.competitors[0].matchedOffer,['업무·회계 ERP']);
  assert.equal(analysis.competitors[0].searchRank,undefined);
  assert.ok(analysis.competitors[0].sourceExcerpt?.includes('ERP'));
  assert.ok(!visited.includes(blocked));
  assert.ok(!visited.includes(marketplace));
  assert.ok(!visited.includes(searchedOnly));
  assert.ok(analysis.filtering.excluded.some(item=>item.link===unrelated));
  assert.ok(analysis.filtering.excluded.some(item=>item.link===unknown));
  assert.ok(analysis.filtering.excluded.some(item=>item.link===aliasDomains&&item.reason.includes('자사')));
  const report=MarketingReportSchema.parse({...fixture,url:ownUrl,competitorAnalysis:analysis});
  assert.ok(commercialSearchSnapshot(report).competitorAnalysis);
  const blocks=buildCompetitorDocument(report);
  assert.ok(blocks.some(block=>block.href===peer));
  assert.doesNotMatch(blocks.map(block=>block.text).join('\n'),/네이버 웹문서 API|검색 결과 제목/);
  const html=renderToStaticMarkup(createElement(CompetitorUrlPanel,{analysis:report.competitorAnalysis!,linkToDetails:true}));
  assert.match(html,/비교 기준.*원문 조회를 시도한 곳.*비교 후보/);
  assert.ok(html.includes(`href="${peer}"`));
  assert.ok(!html.includes(`href="${marketplace}"`));
  const destination=peer+'?lang=ko&utm_source=example&category=A%2BB#plans';
  const analysisWithQuery={...report.competitorAnalysis!,competitors:[{...report.competitorAnalysis!.competitors[0],link:destination}]};
  const $=load(renderToStaticMarkup(createElement(CompetitorUrlPanel,{analysis:analysisWithQuery,linkToDetails:true})));
  assert.equal($('.report-competitor-original').attr('href'),destination);
  assert.equal($('.candidate-address small').text(),'/services/accounting?lang=ko&category=A%2BB#plans');
  assert.equal($('.report-competitor-url-card .work-link').attr('href'),'#report-competitor-page-1');

});

test('provider faults are reported separately from a completed comparison with no matches',async t=>{
  withoutNaver(t);
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  const analysis=await analyzeCompetitors({...own,scope:buildCompetitionScope(own)});
  assert.equal(analysis?.research.selectionStatus,'lookup_unavailable');
  assert.deepEqual(analysis?.competitors,[]);
});

test('discovery accepts structured URL sources only from completed search actions, and keeps item parameters intact',()=>{
  const url=peer+'?id=4%2B5&utm_source=openai';
  const data={status:'completed',output:[
    {type:'web_search_call',status:'completed',action:{type:'search',sources:[{type:'url',url},{type:'url',url:ownUrl},{type:'text',url:searchedOnly}]}},
    {type:'web_search_call',status:'failed',action:{type:'search',sources:[{type:'url',url:blocked}]}},
    ...response([]).output,
  ]};
  assert.deepEqual(publicCompetitorCitations(data,ownUrl).map(x=>x.link),[peer+'?id=4%2B5']);
});

const erpHtml='<title>한빛 업무 ERP</title><main><h1>기업 회계 ERP 솔루션</h1><p>회계 ERP 솔루션을 운영합니다. 업무용 소프트웨어를 개발합니다.</p><button>데모 문의</button></main>';
test('four unsuccessful sources trigger one bounded discovery of other operators, with distinct exclusion evidence',async t=>{
  withoutNaver(t);
  const gone='https://gone.example/',restricted='https://restricted.example/';
  const requests:{excludedDomains?:string[],searchTerms:string[]}[]=[];
  t.mock.method(globalThis,'fetch',async(_:unknown,opts:RequestInit)=>{
    const request=JSON.parse(String(opts.body));
    requests.push(JSON.parse(request.input));
    return Response.json(response((requests.length===1?[blocked,gone,restricted,unknown]:[blocked+'other',gone,ownUrl,marketplace,peer,peer+'#contact']).map(s=>citation(s))));
  });
  const visits:string[]=[];
  t.mock.method(websiteHttp,'fetch',async (input:string|URL)=>{
    const url=new URL(input);
    if(url.pathname==='/robots.txt')return new Response(url.hostname==='blocked-peer.example'?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /');
    visits.push(url.href);
    if(url.href===gone)return new Response(null,{status:404});
    const content=url.href===peer?erpHtml:url.href===restricted?'<meta name="robots" content="noindex">':'<title>홈</title><main>브랜드 안내</main>';
    return new Response(content,{headers:{'content-type':'text/html'}});
  });
  const result=await analyzeCompetitors({...own,scope:buildCompetitionScope(own)});
  assert.ok(result);
  assert.equal(requests.length,2);
  assert.ok(requests[1].excludedDomains?.includes('blocked-peer.example'));
  assert.notDeepEqual(requests[0].searchTerms,requests[1].searchTerms);
  assert.deepEqual(visits.sort(),[gone,restricted,unknown,peer].sort());
  assert.equal(result.research.successfulPages,2);
  assert.deepEqual(result.research.recovery,{mode:'expanded',firstChecked:4,additionalChecked:1});
  assert.deepEqual(result.competitors.map(c=>c.link),[peer]);
  const reasons=result.filtering.excluded.map(e=>e.reason).join(' ');
  for(const part of ['404','수집 제한','수집 규칙','직접 제공'])assert.match(reasons,new RegExp(part));
  const report=MarketingReportSchema.parse({...fixture,url:ownUrl,competitorAnalysis:result});
  assert.match(renderToStaticMarkup(createElement(CompetitorUrlPanel,{analysis:report.competitorAnalysis!})),/다른 업체 1곳/);
  assert.ok(buildCompetitorDocument(report).some(x=>x.text.includes('다른 업체 1곳')));
});

test('enough other operators in the first response reuse its reserve without a second search or ninth page',async t=>{
  withoutNaver(t);
  let count=0,checked=0;
  t.mock.method(globalThis,'fetch',async()=>{
    count++;
    return Response.json(response(Array.from({length:12},(_,i)=>citation('https://erp'+i+'.example/'))));
  });
  t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>{
    const url=new URL(input);
    if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
    checked++;
    return url.hostname==='erp6.example'?new Response(erpHtml,{headers:{'content-type':'text/html'}}):new Response(null,{status:404});
  });
  const result=await analyzeCompetitors({...own,scope:buildCompetitionScope(own)});
  assert.equal(count,1);
  assert.equal(checked,8);
  assert.equal(result?.research.recovery?.mode,'reserve');
  assert.equal(result?.research.budgetDeferredCount,4);
  assert.deepEqual(result?.competitors.map(c=>c.domain),['erp6.example']);
});

test('the quoted catalogue item proves the shared product even when the store lists other goods first',async()=>{
  const {captureCompetitorPage}=await import('../lib/competitorAnalysis');
  const html='<title>커피 원두 드립백 쇼핑몰</title><main><h1>원두 커피와 드립백</h1><script type="application/ld+json">'+JSON.stringify(['예가체프 원두','제주 드립백 10개입'].map((name,i)=>({'@type':'Product',name,url:'https://coffee.example/product/'+i+'/'})))+'</script><button>장바구니</button><button>구매하기</button></main>';
  const capture=(item:string)=>captureCompetitorPage(html,'https://coffee.example/',new Headers(),[item]);
  assert.equal(capture('드립백').sourceExcerpt,'제주 드립백 10개입');
  assert.equal(capture('원두').sourceExcerpt,'예가체프 원두');
  assert.deepEqual(capture('드립백').scope,capture('원두').scope);
});

test('pet toy discovery keeps the category, respects blocked shops and never seeds children’s toys with pet sellers',async t=>{
  withoutNaver(t);
  const queries:string[][]=[],visited:string[]=[];
  t.mock.method(globalThis,'fetch',async(_:unknown,opts:RequestInit)=>{
    queries.push(JSON.parse(JSON.parse(String(opts.body)).input).searchTerms);
    return Response.json(response([citation(marketplace)]));
  });
  t.mock.method(websiteHttp,'fetch',async (input:string|URL)=>{
    const url=new URL(input);
    if(url.hostname!==new URL(ownUrl).hostname)visited.push(url.hostname);
    assert.equal(url.pathname,'/robots.txt');
    return new Response('User-agent: *\nDisallow: /');
  });
  const analyze=(family:string,label:string)=>{
    const site={...own,title:label+' 전문 쇼핑몰',keywords:label,description:label+' 판매가 5000원',h1:[label],bodyText:label+' 구매하기 장바구니',ctaButtons:['장바구니','구매하기']};
    return analyzeCompetitors({...site,scope:{...buildCompetitionScope(site),kind:'commerce',profile:'commerce',specialties:[family],retailItems:['장난감']}});
  };
  const pets=await analyze('반려동물 용품','강아지 장난감');
  assert.ok(queries.some(q=>q.some(x=>x.includes('반려동물 용품 강아지 장난감'))));
  assert.ok(visited.includes('dingdonge.com')&&visited.includes('dogcatmall.com'));
  assert.equal(pets?.competitors.length,0);
  visited.length=0;
  await analyze('유아동 용품','어린이 장난감');
  assert.deepEqual(visited,[]);
});
