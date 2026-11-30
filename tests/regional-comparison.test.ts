import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {areaLabel,localSearchTerms,observedArea} from '../lib/localArea';
import {analyzeCompetitors,captureCompetitorPage} from '../lib/competitorAnalysis';
import {captureSiteDiagnosticSeed} from '../lib/siteDiagnostics';
import {buildLocalPlaceReview} from '../lib/localPlaceReview';
import {buildHospitalPlaceReview} from '../lib/hospitalPlace';
import {websiteHttp} from '../lib/security/safeFetch';
import {localPlaceItem} from '../lib/collectLocalPlace';
import LocalPlacePanel from '../components/report/LocalPlacePanel';
import CompetitorUrlPanel from '../components/report/CompetitorUrlPanel';
import {hospitalPlaceReport} from './fixtures/hospital-place-report';

const ownUrl='https://clinic.example/';
const clinic=(name:string,address:string,nav='')=>`<title>${name} | 지방흡입, 비만클리닉, 지방분해주사</title>
  <header>${nav}</header><main><h1>${name}</h1><p>외래 진료를 제공합니다. 지방흡입을 안내합니다.</p>
  <button>진료 예약</button><h3>진료시간</h3><p>월~금 오전 10시~오후 8시</p><address>${address}</address></main>`;
const own=clinic('아트너의원 대구본점','대구 중구 달구벌대로 2094','<button>대구본점</button><ul><li><a href="https://sister.example/">대구 동성로점</a></li></ul>');
const samples=[
  ['far','다른의원','서울특별시 중구 을지로 12'],['wide','온빛의원','대구광역시 달서구 달구벌대로 10'],
  ['sister','아트너의원 동성로점','대구 중구 동성로 39'],['near','해봄의원','대구광역시 중구 중앙대로 22'],
] as const;

test('addresses, branch names and explicitly wider search terms retain their geography',()=>{
  assert.equal(areaLabel(observedArea('대구광역시 중구 달구벌대로','서울점')),'대구 중구');
  assert.equal(areaLabel(observedArea('','아트너의원 대구본점 | 서울 피부과')),'대구');
  assert.equal(areaLabel(observedArea('경기도 광주시 역동로 12')),'경기 광주');
  assert.equal(areaLabel(observedArea('광주광역시 북구')),'광주 북구');
  assert.equal(areaLabel(observedArea('경기도 수원시 영통구')),'경기 수원 영통구');
  assert.equal(observedArea('','서울 부산 대구 지점 안내'),undefined);
  assert.equal(observedArea('','중구'),undefined);
  assert.equal(areaLabel(observedArea('','아트너의원대구점')),'대구');
  assert.equal(areaLabel(observedArea('','아트너의원 | 대구 중구')),'대구 중구');
  assert.equal(areaLabel(observedArea('수원시 영통구 매탄로')),'경기 수원 영통구');
  assert.deepEqual(localSearchTerms('대구 지방흡입',{area:'대구',district:'중구'}),['대구 중구 지방흡입','대구 지방흡입']);
});

test('a district search verifies candidate addresses before ranking by area and excluding linked branches',async t=>{
  t.mock.method(globalThis,'fetch',async(input:unknown,init?:RequestInit)=>{
    const url=String(input);
    assert.ok(url.includes('/v1/responses'));
    const body=JSON.parse(String(init?.body));
    const terms=JSON.parse(body.input).searchTerms as string[];
    assert.ok(terms[0].startsWith('대구 중구 '),JSON.stringify(terms));
    assert.ok(terms.includes(terms[0].replace(' 중구','')));
    return Response.json({status:'completed',output:[{type:'web_search_call',status:'completed'},
      {type:'message',content:[{type:'output_text',annotations:samples.map(([host,name])=>({
        type:'url_citation',title:'대구 중구 지방흡입 '+name,url:`https://${host}.example/`,
      }))}]}]});
  });
  const savedKey=process.env.OPENAI_API_KEY,savedFlag=process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
  process.env.OPENAI_API_KEY='fixture';delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
  t.after(()=>{for(const [key,value] of [['OPENAI_API_KEY',savedKey],['NAVER_REPORT_SEARCH_AUTHORIZED',savedFlag]] as const){
    if(value===undefined)delete process.env[key];else process.env[key]=value;
  }});
  t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>{
    const u=new URL(input);
    if(u.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
    assert.notEqual(u.hostname,'sister.example');
    const row=samples.find(([host])=>u.hostname===host+'.example');
    return new Response(row?clinic(row[1],row[2]):own,{headers:{'content-type':'text/html;charset=utf-8'}});
  });
  const page=captureCompetitorPage(own,ownUrl);
  assert.equal(page.scope?.district,'중구');
  assert.deepEqual(page.scope?.branchHosts,['sister.example']);
  const result=await analyzeCompetitors({url:ownUrl,scope:page.scope,title:page.metaTitle!,description:'지방흡입 진료 안내',ogTitle:'',keywords:'지방흡입',h1:['아트너의원 대구본점']});
  assert.ok(result);
  assert.deepEqual(result.competitors.map(c=>c.domain),['near.example','wide.example']);
  const $=load(renderToStaticMarkup(createElement(CompetitorUrlPanel,{analysis:result})));
  assert.match($('.competitor-local-area').text(),/대구 중구/);
  assert.match($('.competitor-area-tag').first().text(),/대구 중구 · 같은 구·군/);
  assert.match($('.competitor-area-tag').last().text(),/대구 달서구 · 같은 도시/);
});

test('Place shows the branch region and a working map query without relying on an API result',()=>{
  const diagnostics=hospitalPlaceReport().siteDiagnostics!;
  diagnostics.targetUrl=ownUrl;
  const page=captureSiteDiagnosticSeed(own,ownUrl).page;
  diagnostics.pages=[page]; delete diagnostics.localPlaceLookup;
  const place=buildLocalPlaceReview(diagnostics)!;
  assert.equal(place.mapQuery,'대구 중구 지방흡입');
  const $=load(renderToStaticMarkup(createElement(LocalPlacePanel,{review:place})));
  assert.match($('.lp-identity').text(),/대구 중구/);
  assert.ok($('.lp-identity a').toArray().some(a=>decodeURIComponent($(a).attr('href')!).endsWith('/대구 중구 지방흡입')));
  assert.equal(buildHospitalPlaceReview(diagnostics)?.profile.address,'대구 중구 달구벌대로 2094');
  const listing=(roadAddress:string)=>localPlaceItem({title:place.evidence.name,roadAddress,link:ownUrl},place.evidence,ownUrl)!;
  diagnostics.localPlaceLookup={status:'observed',observedAt:diagnostics.observedAt,queries:[],note:'',items:[listing('서울 중구 을지로 12'),listing('대구 달서구 달구벌대로 11'),listing('대구 중구 달구벌대로 2094')]};
  const ordered=buildLocalPlaceReview(diagnostics)!.lookup.items;
  assert.deepEqual(ordered.map(item=>item.match),['consistent','candidate','candidate']);
  assert.match(ordered[0].roadAddress,/대구 중구/);
  assert.match(ordered[2].roadAddress,/서울 중구/);
});
