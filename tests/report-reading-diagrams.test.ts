import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {nonCommerceGoalReport} from './fixtures/noncommerce-goal-report';
import {visualReviewReport} from './fixtures/visual-review-report';
import {buildReportInsights} from '../lib/reportInsights';
import {reportReadingFacts} from '../lib/reportReadingFacts';
import {strategyRequest} from '../lib/strategyRequest';
import ServiceStrategyPanel from '../components/report/ServiceStrategyPanel';
import SeoCheckMatrix from '../components/report/SeoCheckMatrix';
import IndustryBenchmarkCard from '../components/IndustryBenchmarkCard';
import type {OfficialSeoCheck} from '../lib/officialSeoSchema';
import type {IndustryBenchmark} from '../lib/reportSchema';

Object.assign(globalThis,{React});
const plain=(s:string)=>s.replace(/\s+/gu,'');
const legal=()=>nonCommerceGoalReport('legal-goal').serviceStrategy!;

test('collapsed and expanded channel diagrams retain all authored material, CTAs and source URLs',()=>{
  const plan=legal(),before=JSON.stringify(plan);
  const $=load(renderToStaticMarkup(React.createElement(ServiceStrategyPanel,{plan,view:'acquisition'})));
  const rows=$('[data-reading-graphic="channel-matrix"] tbody tr');
  assert.equal(rows.length,plan.channels.length);
  plan.channels.forEach((c,i)=>{
    const row=rows.eq(i);
    for(const value of [c.label,c.role,c.creative,c.setup,c.review,c.conversion])assert.ok(plain(row.text()).includes(plain(value)),value);
    assert.equal(row.find('details').length,1);assert.ok(plain(row.find('details').text()).includes(plain(c.setup)));
  });
  const cards=$('[data-reading-graphic="content-storyboard"] article');
  assert.equal(cards.length,plan.content.length);
  plan.content.forEach((c,i)=>{
    const row=cards.eq(i);
    for(const value of [c.title,c.angle,c.cta,...c.outline])assert.ok(plain(row.text()).includes(plain(value)),value);
    for(const url of c.sourceUrls)assert.ok(row.find('a').toArray().some(a=>$(a).attr('href')===url));
  });
  assert.equal(JSON.stringify(plan),before);
});

test('sections preserve every metric definition, measured unit and experiment condition',()=>{
  const plan=legal(),$=load(renderToStaticMarkup(React.createElement(ServiceStrategyPanel,{plan,view:'conversion'})));
  const text=plain($('[data-reading-graphic]').text());
  for(const item of [...plan.metrics,...plan.experiments,...plan.funnel]){
    for(const value of Object.values(item))assert.ok(text.includes(plain(value)),value);
  }
});

test('AI handoff uses the selected section and is only offered by the private report entry',()=>{
  const plan=legal();
  for(const view of ['acquisition','conversion'] as const){
    const expected=strategyRequest(plan,view);
    assert.ok(expected.includes(plan.targetUrl));assert.ok(expected.includes(plan.notice));
    const values=view==='acquisition'?plan.channels.flatMap(c=>[c.creative,c.setup,c.conversion,c.review]):plan.experiments.flatMap(e=>[e.hypothesis,e.change,e.metric,e.decision]);
    values.forEach(item=>assert.ok(expected.includes(item),item));
    const render=(allowAiBrief:boolean)=>load(renderToStaticMarkup(React.createElement(ServiceStrategyPanel,{plan,view,allowAiBrief})));
    assert.equal(render(false)('.strategy-ai-request').length,0);
    assert.equal(render(true)('.strategy-ai-request textarea').text(),expected);
  }
});

test('summary numbers count unique URLs and keywords, and provisional issues have one status only',()=>{
  const report=nonCommerceGoalReport('legal-goal'),p=report.serviceStrategy!;
  const issue=visualReviewReport().criticalIssues[0];
  report.criticalIssues=[{...issue,priority:'high',evidenceStatus:'review'},{...issue,priority:'medium',evidenceStatus:undefined}];
  p.segments.forEach(s=>{s.keywords=['같은 검색어','다른 검색어'];s.landingUrl='https://example.com/a';});
  const counts=reportReadingFacts(report,buildReportInsights(report));
  assert.deepEqual(counts['search-intents'].map(c=>c.count),[2,1]);
  assert.deepEqual(counts['actions-issues'].map(c=>[c.label,c.count]),[['중요',1],['근거 재확인',1]]);
  const legacy=visualReviewReport();
  assert.equal(reportReadingFacts(legacy,buildReportInsights(legacy))['search-intents'],undefined);
});

test('engine matrix keeps shared checks once in the total and zero cells have no false results link',()=>{
  const base:OfficialSeoCheck={id:'entry',title:'점검',topic:'기본',engines:['google','naver'],status:'action',evidence:'원문',interpretation:'범위',steps:[],completion:'검수'};
  const checks=[base,{...base,id:'second',engines:['google'] as const,status:'manual' as const} as OfficialSeoCheck];
  const render=(data:OfficialSeoCheck[])=>load(renderToStaticMarkup(React.createElement(SeoCheckMatrix,{checks:data,engine:'google',status:'action',onSelect:()=>{}})));
  const $=render(checks),rows=$('tbody tr');
  assert.deepEqual(rows.toArray().map(tr=>$(tr).find('td').toArray().map(td=>$(td).text())),[['1개','0','1개','0'],['1개','0','0','0'],['1개','0','1개','0']]);
  assert.equal($('button[aria-pressed=true]').attr('aria-label'),'1개 · Google 보완 필요 항목 보기');
  assert.equal($('td').filter((_,td)=>$(td).text()==='0').find('button').length,0);
  assert.equal(render([])('table').length,0);
});

test('bullet comparisons use the shared 0–100 axis and keep out-of-range legacy numbers in text',()=>{
  const base:IndustryBenchmark={methodVersion:2,category:'etc',categoryLabel:'예시',sampleSize:22,hasSufficientSample:true,summary:'표본 계산',metrics:[{key:'cta',label:'행동 버튼',ours:100,average:0,topTen:82.5,gapVsAverage:100,gapVsTopTen:17.5,status:'above_top'}]};
  const render=()=>load(renderToStaticMarkup(React.createElement(IndustryBenchmarkCard,{benchmark:base})));
  const $=render();assert.match($('.benchmark-own-bar').attr('style')||'',/100%/);
  assert.match($('.benchmark-track [data-marker=p90]').attr('style')||'',/82.5%/);
  base.metrics![0].ours=101;const invalid=render();
  assert.equal(invalid('.benchmark-track').length,0);assert.ok(invalid('.benchmark-comparison dd').text().includes('101'));
});

test('repeated report illustrations share local geometry and each reference resolves inside its own report',async()=>{
  const {ReportPageModels,default:PageModelGraphic}=await import('../components/report/PageModelGraphic');
  const group=()=>React.createElement(ReportPageModels,{children:React.createElement(React.Fragment,null,
    ...['hero','hero','search'].map((type,i)=>React.createElement(PageModelGraphic,{type:type as 'hero'|'search',key:i})))});
  const html=renderToStaticMarkup(React.createElement(React.Fragment,null,group(),group())),$=load(html);
  assert.equal($('symbol').length,18);assert.equal($('use').length,6);
  const refs=$('use').toArray().map(node=>$(node).attr('href')!);
  assert.equal(refs[0],refs[1]);assert.notEqual(refs[0],refs[3]);
  for(const ref of refs)assert.equal($('symbol').filter((_,s)=>$(s).attr('id')===ref.slice(1)).length,1);
});
