import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import postcss from 'postcss';
import ReviewReport from '../app/review/report/page';

test('report tools fill their parent even on a wide archived report',()=>{
  const css=postcss.parse(readFileSync('components/report/live-report.css','utf8'));
  const sizes=new Map<string,string>();
  css.walkRules('.report-v2 .ms-report-tools',r=>{
    r.walkDecls(d=>{sizes.set(d.prop,d.value)});
  });
  assert.equal(sizes.get('width'),'100%');
  assert.equal(sizes.get('max-width'),'100%');
  for (const path of ['app/page.tsx','components/SharedReportView.tsx']){
    assert.match(readFileSync(path,'utf8'),/className="jm-container report-page-content"/,path);
  }
});

test('preview-only geometry mode renders the real tool stack without enabling submissions',async t=>{
  const env=process.env.VERCEL_ENV;
  const prev=(globalThis as typeof globalThis & {React?:typeof React}).React;
  Object.assign(globalThis,{React});
  t.after(()=>{
    Object.assign(globalThis,{React:prev});
    if(env===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=env;
  });
  const render=async(sample:string,shared='0')=>load(renderToStaticMarkup(await ReviewReport({
    searchParams:Promise.resolve({frame:'1',layout:'1',sample,shared}),
  })));
  process.env.VERCEL_ENV='production';
  await assert.rejects(render('service'),/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  process.env.VERCEL_ENV='preview';
  for(const sample of ['visual','service','hospital-place']){
    const $=await render(sample);
    const frame=$('.jm-container.report-page-content[inert] #report-area');
    assert.equal(frame.length,1);
    assert.equal(frame.children('#report-header + #report-tools + .msb-tools + #report-toc').length,1);
    assert.equal(frame.find('.report-toolbar .report-pdf-scope button').length,2);
    assert.equal(frame.find('.report-toolbar .report-share-button').length,1);
    assert.equal(frame.find('#report-tools .ms-hubnav button').length,6);
    assert.equal(frame.find('.studio-steps button').length,5);
    assert.equal(frame.children('[data-chapter]').length,5);
  }
  const shared=await render('visual','1');
  assert.equal(shared('#report-tools,.msb-tools,.report-share-button').length,0);
});

test('turning off report motion reaches the opening radar and chapter graphics outside the tool tabs',()=>{
  const css=postcss.parse(readFileSync('components/report/live-report.css','utf8'));
  const rules: string[]=[];
  css.walkRules(rule=>{
    if(!rule.selector.includes("#report-area:has(> #report-tools[data-motion='off'])"))return;
    const props=new Map<string,string>();
    rule.walkDecls(d=>{if(d.important)props.set(d.prop,d.value);});
    assert.equal(props.get('animation'),'none');
    assert.equal(props.get('transition'),'none');
    assert.equal(props.get('scroll-behavior'),'auto');
    assert.match(rule.selector,/\.report-opening-radar/);
    assert.match(rule.selector,/\[data-chapter\]/);
    assert.match(rule.selector,/::before/);
    assert.match(rule.selector,/::after/);
    assert.equal(props.has('transform'),false);
    rules.push(rule.selector);
  });
  assert.equal(rules.length,1);
});
