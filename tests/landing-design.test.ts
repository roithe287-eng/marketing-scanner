import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import LandingHero from '../components/LandingHero';
import LabLinks from '../components/LabLinks';
import {labIds, tools} from '../lib/lab';
import {formatWon, scannerPlans} from '../lib/pricing';

Object.assign(globalThis,{React});
const render = (props:Partial<React.ComponentProps<typeof LandingHero>>={}) =>
  load(renderToStaticMarkup(React.createElement(LandingHero, {loading:false, onSubmit:()=>assert.fail('unexpected scan'), ...props})));

test('home aligns all entry paths with the same report, tools, ledger and pricing sections',()=>{
  for (const props of [{}, {checking:true}, {allowed:true}, {allowed:true,singleUse:true}]) {
    const $=render(props);
    const rail=$('.scanner-landing--gate > .jm-container');
    assert.equal(rail.length,1);
    for (const selector of ['.scanner-gate-hero','.home-tools','.scanner-live-grid','.scanner-gate-details'])
      assert.equal(rail.children(selector).length,1,selector);
    assert.equal($('.scanner-gate-entry + .scan-notice').length,1);
    assert.equal($('.scanner-gate-copy > h1 + .scanner-gate-capabilities>li>a').length,3);
    assert.equal($('.scanner-gate-hero > .scanner-gate-capabilities, .scanner-capability-question').length,0);
    assert.equal($('.scanner-gate-copy + .scanner-gate-stage #scanner-start').length,1);
    assert.equal($('.scanner-gate-details > .scanner-report-features + .scanner-pricing-summary').length,1);
    assert.deepEqual($('.home-rates strong').toArray().map(el=>$(el).text()), [scannerPlans[0], scannerPlans[2]].map(plan=>formatWon(plan.price)+'원'));
    assert.deepEqual($('.home-rates dd small').toArray().map(el=>$(el).text()),['PDF 미포함','PDF 포함']);
    assert.equal($('.home-rates dt').last().text(),`월 ${scannerPlans[2].count}회`);
    assert.equal($('#scanner-start a[href="/sample"]').length,props.allowed||props.checking?0:1);
  }
});

test('home tools always open matched demos, while non-home run links keep their destination',()=>{
  for (const props of [{}, {allowed:true,singleUse:true}, {allowed:true}]) {
    const $=render(props);
    assert.equal($('.home-tools h2').text().trim(),'진단 맛보기');
    assert.equal($('.home-tools h2 a').attr('href'),'/sample#case-food/report');
    assert.equal($('.home-tools [href^="/lab#"]').length,0);
    assert.equal($('.scanner-gate-stage[data-directory] .local-directory>summary').length,props.allowed?1:0);
    assert.equal($('.scanner-gate-stage .scan-notice details>summary').length,1);
    const items=$('.home-tools>div>a');
    assert.equal(items.length,labIds.length);
    labIds.forEach((id,i)=>{
      const item=items.eq(i);
      assert.equal(item.find('b').text(),tools[id].name);
      assert.equal(item.attr('href'),'/sample#case-'+(id==='compare'?'clinic':'beauty')+'/'+id);
      assert.equal(item.find('svg[aria-hidden=true]').length,1);
      assert.ok(item.find('span').text());
    });
    assert.equal($('.home-tools a[href="/sample#tool-recall/run"]').length,1);
    assert.equal($('.home-tools a[href="/lab/industry"]').length,1);
  }
  const live=load(renderToStaticMarkup(React.createElement(LabLinks,{run:true})));
  labIds.forEach((id,i)=>assert.equal(live('.ml-links>div>a').eq(i).attr('href'),'/lab#'+id+'/run'));
  const legacy=load(renderToStaticMarkup(React.createElement(LabLinks,{})));
  assert.equal(legacy('.ml-links>div>a').length,5);
  assert.equal(legacy('.home-tools').length,0);
});

test('every jump points to a named expandable illustration, with all six descriptions available',()=>{
  const $=render({allowed:true});
  const cards=$('.scanner-feature-grid article');
  assert.equal(cards.length,6);
  cards.each((_,el)=>{
    const card=$(el);
    assert.equal(card.attr('tabindex'),'-1');
    assert.equal(card.find('.scanner-common-graphic[aria-hidden=true] svg').length,1);
    assert.equal(card.find('details[open] > summary h3 .reading-toggle[aria-hidden=true]').length,1);
    assert.ok(card.find('summary h3').clone().children().remove().end().text().trim());
    assert.ok(card.find('.scanner-feature-description').text().trim());
  });
  $('.scanner-capability-link').each((_,el)=>{
    const heading=$($(el).attr('href')!).find('summary h3');
    assert.equal(heading.length,1);
    assert.equal(heading.clone().children().remove().end().text().trim(), $(el).text().trim());
  });
});

test('store limits, loading and retry keep their own controls',()=>{
  const submittedUrl='https://smartstore.naver.com/example';
  for (const singleUse of [false,true]) {
    const $=render({allowed:true,singleUse,submittedUrl});
    assert.equal($('#scanner-url').val(),submittedUrl);
    assert.equal($('#smartstore-url-notice[role=status]').length,1);
    assert.equal($('.scanner-submit:disabled').length,singleUse?1:0);
  }
  const loading=render({allowed:true,loading:true});
  assert.equal(loading('.home-tools,.local-directory').length,0);
  const retry=render({allowed:true,compact:true});
  assert.equal(retry('.home-tools,.scanner-url-row>.ms-icon,.scanner-gate-details').length,0);
  assert.equal(retry('#geo-questions').length,1);
});
