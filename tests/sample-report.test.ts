import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {scannerSamples,sampleBriefs} from '../lib/scannerSamples';
import {sampleHash,parseSampleHash,sampleState,axisFor} from '../lib/sampleLocation';
import {inspectSample,publicSampleReports} from '../lib/sampleReport';
import {briefAIInstruction,briefRoles,reportBriefs,shareText,type BriefRole} from '../lib/scannerBrief';
import {buildExecutionPlan,buildPageEdits} from '../lib/reportExecution';
import {serviceReviewReport} from './fixtures/service-review-report';
import {compareSnapshot,previousSnapshot} from '../lib/reportChanges';
import {launchReview} from '../lib/launchReview';
import {interfaceActions} from '../lib/interfaceActions';
import {clickCatalog} from '../lib/sampleClickStats';
import {sampleClickCode} from '../lib/sampleCheckPreview';
import CheckPreview from '../app/sample/CheckPreview';
import SampleJourney from '../app/sample/SampleJourney';

test('six sample reports use 40 real checks and only project 12 details in each of the eight combinations',()=>{
  const reports=publicSampleReports();
  assert.equal(Object.keys(reports).length,6);
  const sectors={food:'ecommerce',beauty:'ecommerce',clinic:'medical',property:'realestate',education:'education',b2b:'manufacturing'};
  for (const sample of scannerSamples) {
    const report=reports[sample.id];
    assert.equal(report.versions.length,8);
    assert.equal(report.steps.length,3);
    const headings=report.versions[0].visible.map(i=>report.observations[i].id);
    assert.equal(new Set(headings).size,12);
    assert.deepEqual(Object.keys(report).sort(),['observations','sector','steps','versions']);
    report.versions.forEach((v,mask)=>{
      const {results,industryDecision:d,pageEvidence:p}=inspectSample(sample,mask);
      assert.equal(d.status,'matched');
      assert.equal(report.sector,d.label);
      assert.equal(d.category,sectors[sample.id]);
      assert.ok(new URL(p.finalUrl).hostname.endsWith('.example'));
      assert.equal(p.h1[0],sample.edits[0][mask&1?2:1]);
      assert.ok(p.bodyText.includes(sample.edits[1][mask&2?2:1]));
      assert.ok(p.ctaButtons.includes(sample.edits[2][mask&4?2:1]));
      assert.equal(v.title,p.title);
      assert.equal(v.description,p.description);
      assert.equal(results.length,40);
      assert.equal(v.stages.length,3);
      assert.deepEqual(v.stages,launchReview(results).map(({title,total,count,manual})=>({title,total,count,manual})));
      assert.equal(v.stages.reduce((n,s)=>n+s.total,0),30);
      for(const state of ['seen','check','manual'] as const)
        assert.equal(results.filter(x=>x.state===state).length,v.totals[state]);
      for (const [j,index] of v.visible.entries()){
        const row=report.observations[index];
        const {id,group,title,fact,state,action}=results.find(item=>item.id===headings[j])!;
        assert.deepEqual(row,{id,group,title,fact,state});
        assert.ok(action.length>0);
        assert.ok(!JSON.stringify(report).includes(action),'No paid guidance in the public report payload');
      }
      assert.ok(v.totals.manual>0);
      for(const bit of [1,2,4]){
        if(mask&bit) continue;
        const after=report.versions[mask|bit];
        assert.ok(after.totals.check<v.totals.check,sample.id+' '+mask+'+'+bit);
        assert.ok(after.visible.some((i,j)=>report.observations[i].state!==report.observations[v.visible[j]].state));
      }
    });
  }
});

test('each sample check pairs evidence with a role and a locked, text-free action preview',()=>{
  const reports=publicSampleReports();
  const validCodes=new Set(scannerSamples.flatMap(({id})=>reports[id].observations.map(row=>sampleClickCode(id,row))));
  assert.deepEqual(new Set(clickCatalog.map(action=>action.code)),validCodes);
  for(const sample of scannerSamples){
    const {observations,versions}=reports[sample.id];
    const baseline=versions[0].visible.map(i=>observations[i]);
    for(const row of observations){
      const prior=baseline.find(b=>b.id===row.id)!;
      const action=clickCatalog.find(a=>a.code===sampleClickCode(sample.id,row));
      assert.equal(action?.title,row.title,sampleClickCode(sample.id,row));
      const changed=prior.state!==row.state;
      const html=renderToStaticMarkup(React.createElement(CheckPreview,{
        site:sample.id,initiallyOpen:true,
        row:{...row,changed,before:prior.state,priorFact:prior.fact}
      }));
      const $=load(html);
      assert.equal($('details[open] summary .mss-fact').text(),row.fact);
      assert.equal($('.mss-current b').text(),'AS-IS');
      assert.ok($('.mss-current p').text().length>10);
      assert.equal($('.mss-action b').text(),'TO-BE');
      assert.ok($('.mss-action small').text().length>0);
      assert.equal($('.mss-action>strong').text(),action?.topic);
      assert.equal($('.mss-action').attr('data-action-code'),sampleClickCode(sample.id,row));
      assert.equal($('.mss-fog[aria-hidden=true]').length,1);
      assert.equal($('.mss-fog').text(),'');
      assert.equal($('.mss-redacted a[href="/pricing#pricing-plans"]').text(),'유료 플랜에서 확인 가능');
      assert.equal($('.mss-delta dd').length,changed?2:0);
      if(changed)assert.deepEqual($('.mss-delta dd').map((_,el)=>$(el).text()).get(),[prior.fact,row.fact]);
    }
  }
});

test('every axis, step and edit state can be reopened with no draft or customer details in the link',()=>{
  const hashes=new Set<string>();
  for (const sample of scannerSamples) {
    for(let step=0;step<3;step++){
      const state=parseSampleHash('#'+sample.id+'-'+step);
      assert.equal(state.sample.id,sample.id);
      assert.equal(state.step,step);
      assert.equal(state.axis,axisFor(sample,step));
    }
    for(let i=0;i<8;i++)for(let mask=0;mask<8;mask++){
      const state=sampleState(sample,i,mask);
      const link=sampleHash(Object.assign({},state,{draft:'비공개 010-0000-1234'}));
      assert.doesNotMatch(link,/비공개|1234|%/);
      assert.deepEqual(parseSampleHash(link),state);
      hashes.add(link);
    }
  }
  assert.equal(hashes.size,384);
  for(const hash of ['#bad?applied=4','#clinic-2?axis=-1&applied=8','#b2b?applied=04','#bad-99?axis=0','#food-4?applied=7']){
    assert.equal(parseSampleHash(hash).mask,0);
  }
});

test('six simulated customer journeys do not submit, collect contact details or navigate',()=>{
  for(const sample of scannerSamples){
    const html=load(renderToStaticMarkup(React.createElement(SampleJourney,{site:sample.id})));
    assert.equal(html('li').length,3);
    assert.equal(html('li[aria-current=step]').length,1);
    assert.equal(html('input,textarea,a,form,iframe').length,0);
    assert.equal(html('button:not([type=button])').length,0);
    assert.ok(html.text().includes('가상'));
  }
});

test('the copied AI brief only contains the selected redacted task and role-specific guidance',()=>{
  const raw='이메일 a@test.example /r/PrivateXYZ https://abc.example.com/post?id=test 010-1234-9999 확인';
  assert.doesNotMatch(shareText(raw),/test|PrivateXYZ|9999|https:/);
  const row=sampleBriefs(scannerSamples[0])[0];
  const prompts=new Set<string>();
  for(const role of Object.keys(briefRoles) as BriefRole[]){
    const prompt=briefAIInstruction({...row,role,action:raw,location:raw,title:raw,evidence:raw,completion:raw,verify:true});
    assert.doesNotMatch(prompt,/test|PrivateXYZ|9999|https:|food-0|대표님/);
    assert.ok(prompt.includes(role));
    assert.match(prompt,/확인 방법을 먼저/);
    assert.match(prompt,/가상 사례/);
    prompts.add(prompt);
  }
  assert.equal(prompts.size,5);
});

test('interface handoff excludes passed rows, remains tentative and does not duplicate tasks',()=>{
  const report=serviceReviewReport();
  const sample=inspectSample(scannerSamples[0],0);
  const screens=interfaceActions({url:sample.pageEvidence.finalUrl,industryDecision:sample.industryDecision,pageEvidence:sample.pageEvidence});
  assert.equal(screens.length,20);
  const tasks=reportBriefs(buildExecutionPlan(report),buildPageEdits(report),screens);
  assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
  for(const row of screens){
    const match=tasks.find(t=>t.id==='page-'+row.id);
    if(row.state==='seen')assert.equal(match,undefined);
    else {
      assert.equal(match?.verify,row.state==='manual');
      assert.ok(match?.group==='화면·기능 점검'&&match.completion&&match.evidence&&match.action);
    }
  }
});

test('radar comparison requires matching method and positive HTML assessment at both times',()=>{
  const example=serviceReviewReport();
  const review={version:1 as const,sourceUrl:example.url,capturedAt:'2026-10-01T00:00:00Z',score:60,passed:3,assessed:5,unknown:1,note:'private',criteria:[],axes:[]};
  const old={...example,evidenceReview:review,diagnosisMethod:'same',pageEvidence:{...example.pageEvidence!,capturedAt:'2026-10-01T00:00:00Z'},
    sharedRetention:{reportId:'abc1357',createdAt:1,expiresAt:20000}};
  const current={...old,sharedRetention:undefined,diagnosis:{...old.diagnosis,firstView:68},
    pageEvidence:{...old.pageEvidence,capturedAt:'2026-10-05T00:00:00Z'}};
  const snap=previousSnapshot(old);
  const diff=compareSnapshot(current,snap,10000);
  assert.equal(diff?.axes.length,8);
  assert.equal(diff?.axes[0].delta,68-old.diagnosis.firstView);
  assert.ok(!('evidenceReview' in snap));
  assert.equal(compareSnapshot({...current,diagnosisMethod:'new'},snap,10000)?.axes.length,0);
  assert.equal(compareSnapshot({...current,evidenceReview:undefined},snap,10000)?.axes.length,0);
  assert.equal(compareSnapshot(current,previousSnapshot({...old,evidenceReview:{...review,assessed:0}}),10000)?.axes.length,0);
  assert.equal(compareSnapshot(current,snap,20000),null);
});
