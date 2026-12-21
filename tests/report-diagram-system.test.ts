import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import ReportLayout from '../components/report/ReportLayout';
import ReportSectionDiagram from '../components/report/ReportSectionDiagram';
import PageModelGraphic from '../components/report/PageModelGraphic';
import {buildReportDiagrams} from '../lib/reportDiagrams';
import {buildReportInsights} from '../lib/reportInsights';
import {buildExecutionPlan,workOwners} from '../lib/reportExecution';
import {buildContentFacets,buildSourceLibrary} from '../lib/reportContent';
import {readingFocus} from '../lib/reportReadingFocus';
import {reportForPresentation} from '../lib/reportPresentation';
import {calculateSimpleGoal} from '../lib/growthKpi';
import GrowthKpiPanel from '../components/report/GrowthKpiPanel';
import {analyzeNaverOptimization} from '../lib/analyzeNaverOptimization';
import {serviceReviewReport} from './fixtures/service-review-report';
import {visualReviewReport} from './fixtures/visual-review-report';
import {fixture} from './fixtures/report';
import {radarReviewReport} from './fixtures/radar-review-report';
import type {MarketingReport} from '../lib/reportSchema';
import type {PageSketchKind} from '../lib/reportPlainLanguage';

test('every result section has a diagram or an integrated page model without changing saved evidence',t=>{
 const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
 Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
 for(const report of [fixture,serviceReviewReport(),visualReviewReport()]){
  const before=JSON.stringify(report),$=load(renderToStaticMarkup(React.createElement(ReportLayout,{report})));
  for(const section of $('[data-report-panel]').toArray()){
   const el=$(section),id=el.attr('data-report-panel');
   if(id==='overview-main'){
    const view=reportForPresentation(report),sources=buildSourceLibrary(view);
    const facets=buildContentFacets(sources,readingFocus(view,sources));
    const scale=Math.max(1,...facets.map(f=>f.count));
    assert.equal(el.find('.content-facet-tabs button').length,6);
    for(const facet of facets){
     const button=el.find('#report-facet-'+facet.id);
     assert.equal(button.find('small').text(),facet.count?facet.count+'개':'미확인');
     assert.equal(button.find('.source-bar>i').attr('style'),'width:'+(100*facet.count/scale)+'%');
     assert.equal(el.find('.source-selection').attr('id'),button.attr('aria-controls'));
    }
   }else assert.ok(el.find('[data-report-diagram], [data-page-model]').length>0,`missing section diagram: ${id}`);
   assert.equal(el.children('.report-section-divider,.section-reading').length,1);
   const fold=el.children('.section-reading');
   if(fold.length){
    if(el.attr('data-visual-treatment')==='inline')assert.match(fold.children('summary').text(),/상세 보기/);
    else assert.ok(fold.find('>summary .reading-preview').text().trim());
    assert.equal(fold.attr('open'),id==='overview-questions'?'open':undefined);
   }
  }
  for(const el of $('.report-section-diagram').toArray()){
   const figure=$(el);
   for(const attr of ['aria-labelledby','aria-describedby'])assert.ok($(`[id="${figure.attr(attr)}"]`).length);
   for(const a of figure.find('a[href^="#"]').toArray())assert.equal($(`[id="${$(a).attr('href')!.slice(1)}"]`).length,1);
   const entry=figure.parent();
   if(figure.attr('data-diagram-inline')){
    assert.equal(entry.attr('data-visual-treatment'),'inline');
    assert.ok(figure.next().hasClass('section-reading'),'the measured diagram stays visible while details are closed');
   }else{
    assert.equal(entry.children('summary').attr('aria-controls'),figure.attr('id'));
    assert.equal(entry.next().hasClass('report-stack'),true,'the optional diagram control precedes the detailed body');
   }
  }
  assert.equal($('.report-reading-key [data-reading-role]').length,5);
  assert.deepEqual($('.report-nav a[data-chapter-link]').toArray().map(el=>$(el).attr('data-chapter-link')),['overview','geo','search','competition','actions']);
  assert.equal($('#report-view-overview-main [data-report-diagram],#report-view-overview-main .page-pattern-grid').length,0,'the overview uses the measured source bars');
  assert.equal($('#report-view-overview-questions [data-report-diagram]').length,0);
  assert.equal(JSON.stringify(report),before);
 }
});

test('owner board links directly to the first actual task and leaves empty owners inactive',()=>{
 const report=serviceReviewReport(),data=buildReportInsights(report),plan=buildExecutionPlan(report,data);
 const task=plan.tasks[0];
 assert.ok(task);
 const diagram=buildReportDiagrams(report,data,buildSourceLibrary(report),{...plan,tasks:[task]})['actions-board'];
 const $=load(renderToStaticMarkup(React.createElement(ReportSectionDiagram,{id:'actions-board',diagram})));
 assert.equal($('.workload-total strong').text(),'1개');
 assert.equal($('.workload-total .readout-composition>i').length,1);
 assert.equal($('.workload-groups>li').length,workOwners.length);
 assert.equal($('.workload-item[href]').length,1);
 assert.equal($('.workload-item[href]').attr('href'),'#'+task.anchor);
 assert.equal($('.workload-item[href] .workload-task>span').text(),task.title);
 assert.equal($('.workload-item:not([href]) .workload-count').text(),'0개0개');
});

test('diagram counts match stored groups, URLs, tasks, issues and actual roadmap periods',()=>{
 const report=serviceReviewReport(),data=buildReportInsights(report),sources=buildSourceLibrary(report),before=JSON.stringify(report),diagrams=buildReportDiagrams(report,data);
 assert.equal(diagrams['search-sources'].nodes[0].value,`${sources.groups.length}개`);
 assert.equal(diagrams['search-sources'].nodes[2].value,`${sources.links.length}개`);
 const execution=buildExecutionPlan(report,data);
 assert.equal(diagrams['actions-board'].kind,'branch');
 for(const [i,owner] of workOwners.entries()){
  const tasks=execution.tasks.filter(task=>task.owner===owner.id);
  assert.equal(diagrams['actions-board'].nodes[i].value,`${tasks.length}개 항목`);
  assert.equal(diagrams['actions-board'].nodes[i].target?.id,tasks[0]?.anchor);
  assert.equal(diagrams['actions-board'].nodes[i].target?.label,tasks[0]?.title);
 }
 assert.equal(diagrams['actions-issues'].nodes[0].value,`${report.criticalIssues.length}개 이슈`);
 for(const [i,key] of (['immediately','thisWeek','thisMonth'] as const).entries())assert.equal(diagrams['actions-schedule'].nodes[i].value,`${report.priorityRoadmap[key].length}개 항목`);
 assert.equal(JSON.stringify(report),before);
 const second=buildReportDiagrams(report,data);diagrams['actions-board'].nodes[0].title='changed locally';assert.notEqual(second['actions-board'].nodes[0].title,'changed locally','diagram instances do not share mutable node state');
});

test('branch, comparison and calculation relationships stay explicit and escaped',()=>{
 const report=serviceReviewReport(),diagrams=buildReportDiagrams(report,buildReportInsights(report));
 assert.equal(diagrams['geo-observations'].kind,'branch');assert.equal(diagrams['competition-messages'].kind,'compare');
 const kpi=diagrams['actions-kpi'];assert.equal(kpi.kind,'equation');assert.match(kpi.nodes[1].detail,/현재 완료 ÷ 현재 유입/);assert.match(kpi.nodes[2].detail,/목표 완료 ÷ 현재 비율/);
 const input={...kpi,title:'<script>제목</script>',nodes:kpi.nodes.map(n=>({...n,detail:'<img src=x> 내용'}))};
 const $=load(renderToStaticMarkup(React.createElement(ReportSectionDiagram,{diagram:input,id:'test'})));
 assert.equal($('script,img').length,0);assert.ok($.text().includes(input.title));
 assert.equal($('ol>li').length,3);assert.equal($('svg.report-diagram-connector[aria-hidden=true]').length,2);
 assert.match($('.report-diagram-formula').text(),/필요한 유입 수 = 목표 완료 수 ÷ 현재 완료율/);
 assert.doesNotMatch($.text(),/1,500\.2|1,501회/);
 assert.match($('.report-diagram-note').text(),/현재 비율이 유지된다는 가정/);
 const calculator=load(renderToStaticMarkup(React.createElement(GrowthKpiPanel,{targetUrl:report.url})));
 assert.match(calculator('.report-note').text(),/올림/);
 assert.equal(calculateSimpleGoal({opportunities:'7501',completed:'5',targetCompleted:'1'}).required,1501);
 const branches=load(renderToStaticMarkup(React.createElement(ReportSectionDiagram,{diagram:diagrams['geo-observations'],id:'branch-test'})));
 assert.equal(branches('ul>li').length,3);
 assert.equal(branches('.report-diagram-connector').length,0);
});

test('all nine page models use independent scalable vector geometry and no external images',()=>{
 const types:PageSketchKind[]=['hero','search','cost','faq','proof','action','image','settings','flow'];
 const scenes=new Set<string>();
 for(const type of types){
  const html=renderToStaticMarkup(React.createElement(PageModelGraphic,{type})),$=load(html);
  assert.equal($('svg[data-page-model]').attr('viewBox'),'0 0 260 156');
  assert.equal($('svg').attr('aria-hidden'),'true');
  assert.equal($('image,img,foreignObject,script,[id]').length,0,'no raster assets, embedded HTML or duplicate SVG IDs');
  assert.ok($('path,rect,circle').length>0,type);scenes.add(html);
 }
 assert.equal(scenes.size,types.length);
});


test('data-driven diagrams keep different eligible denominators and identify unavailable observations',()=>{
 const row=fixture.llmCitationTest!.results[0];
 const report={...fixture,llmCitationTest:{...fixture.llmCitationTest!,results:[row,{...row,question:'다른 질문의 답변',brandMentioned:true,cited:false,status:'unverified' as const,searchUsed:false,citationVerified:false,sources:[]}]}};
 const data=buildReportInsights(report),diagrams=buildReportDiagrams(report,data);
 assert.deepEqual(diagrams['geo-observations'].nodes.map(node=>node.value),['2건','2건 중 1건','1건 중 0건']);
 assert.equal(diagrams['geo-observations'].inline,true);
 assert.deepEqual(diagrams['geo-observations'].nodes.map(node=>node.measure),[undefined,{count:1,total:2},{count:0,total:1}]);
 assert.deepEqual(diagrams['geo-questions'].nodes.map(node=>node.value),['1개','0개','1개']);
 const missing:MarketingReport={...fixture,llmCitationTest:null};
 const guide=buildReportDiagrams(missing,buildReportInsights(missing));
 assert.equal(guide['geo-observations'].scope,'결과 읽는 법');
 assert.equal(guide['geo-observations'].inline,undefined);
 assert.ok(guide['geo-observations'].nodes.every(node=>node.value===undefined));
});

test('result infographics use visible counts, meaningful scales, and working detail targets',t=>{
 const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
 Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
 const row=fixture.llmCitationTest!.results[0];
 const report:MarketingReport={...fixture,llmCitationTest:{...fixture.llmCitationTest!,results:[row,{
   ...row,question:'출처를 판정할 수 없었던 질문',brandMentioned:true,cited:false,status:'unverified',searchUsed:false,citationVerified:false,sources:[],
 }]}};
 const $=load(renderToStaticMarkup(React.createElement(ReportLayout,{report})));
 const cards=$('.report-outcome-visuals>a');
 assert.equal(cards.length,4);
 for(const card of cards.toArray())assert.equal($($(card).attr('href')!).length,1);
 const ai=cards.filter('[data-outcome=geo]');
 assert.match(ai.text(),/브랜드 언급2건 중 1건/);
 assert.match(ai.text(),/자사 인용1건 중 0건/);
 assert.deepEqual(ai.find('.report-measure-track>i').map((_,el)=>$(el).attr('style')).get(),['width:50%','width:0%']);
 assert.equal($('[data-report-panel=geo-observations]>[data-diagram-inline=true] .report-measure-track').length,2);
 const missing=load(renderToStaticMarkup(React.createElement(ReportLayout,{report:{...report,llmCitationTest:null,siteDiagnostics:undefined}})));
 assert.match(missing('.report-outcome-visuals [data-outcome=geo]').text(),/관측 자료 없음/);
 assert.equal(missing('.report-outcome-visuals .report-measure-track').length,0);
 assert.match(missing('.report-outcome-visuals [data-outcome=search]').text(),/수집한 페이지 자료 없음/);
});

test('reports with no assessable HTML show a hold in the header and reading guide',t=>{
 const previous=(globalThis as typeof globalThis&{React?:typeof React}).React;
 Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:previous}));
 const source=radarReviewReport();
 const report={...source,sitePurpose:undefined,evidenceReview:{...source.evidenceReview!,assessed:0,passed:0,score:null,unknown:6}};
 const $=load(renderToStaticMarkup(React.createElement(ReportLayout,{report})));
 assert.match($('.report-hero-score').text(),/판정 보류/);
 assert.equal($('.report-score-dial').length,0);
 assert.match($('[data-report-diagram="overview-observations"]').text(),/판정 가능한 HTML 항목 없음/);
 assert.doesNotMatch($('#report-view-overview-observations').text(),/0개 중 0개/);
});


test('Naver distribution counts every checked status once, including checks outside the site scope',()=>{
 const guide=analyzeNaverOptimization(null,fixture.url);
 const sample=guide.checks[0];
 const checks=(['observed','manual','action','not_applicable','manual'] as const).map((status,i)=>({...sample,id:String(i),status}));
 const report={...fixture,naverOptimization:{...guide,mode:'diagnosis' as const,checks}};
 const diagram=buildReportDiagrams(report,buildReportInsights(report))['search-naver'];
 assert.deepEqual(diagram.chart,{kind:'distribution',totalLabel:'네이버 점검',unit:'개',counts:[1,2,1,1]});
 const $=load(renderToStaticMarkup(React.createElement(ReportSectionDiagram,{id:'test',diagram})));
 assert.equal($('.readout-summary strong').text(),'5개');
 assert.match($('.readout-rows>li').last().text(),/적용 대상 아님1개 제외/);
 assert.equal($('.readout-composition>i').length,4);
 const older={...report,naverOptimization:guide};
 assert.equal(buildReportDiagrams(older,buildReportInsights(older))['search-naver'].chart,undefined);
});

test('candidate screening shows a single pool and a mutually exclusive split',()=>{
 const report=visualReviewReport(),data=buildReportInsights(report);
 const diagram=buildReportDiagrams(report,data)['competition-map'];
 const eligible=data.messageRows.filter(row=>!row.isOwn&&row.canPosition).length;
 assert.ok(data.competitorCount>0);
 assert.deepEqual(diagram.chart,{kind:'qualification',comparable:eligible,held:data.competitorCount-eligible});
 assert.equal(diagram.nodes[0].value,data.competitorCount+'개 후보');
 const $=load(renderToStaticMarkup(React.createElement(ReportSectionDiagram,{id:'test',diagram})));
 assert.equal($('.readout-rows>li').length,3);
 assert.equal($('.readout-composition').length,1);
 const empty={...report,competitorAnalysis:{...report.competitorAnalysis!,competitors:[]}};
 assert.equal(buildReportDiagrams(empty,buildReportInsights(empty))['competition-map'].chart,undefined);
});
