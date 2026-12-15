import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import SamplePage from '../app/sample/page';
import LandingHero from '../components/LandingHero';
import ReportLayout from '../components/report/ReportLayout';
import {scannerSamples,sampleBriefs} from '../lib/scannerSamples';
import {briefMessage,briefRoles,reportBriefs,shareText} from '../lib/scannerBrief';
import {fitCardText} from '../lib/scannerCard';
import {buildExecutionPlan,buildPageEdits} from '../lib/reportExecution';
import {previousSnapshot,compareSnapshot,pageIdentity,isEarlierPage} from '../lib/reportChanges';
import {serviceReviewReport} from './fixtures/service-review-report';

const example=serviceReviewReport();
const base={...example,diagnosisMethod:'method',pageEvidence:{...example.pageEvidence!,title:'이전 검색 제목',description:'',capturedAt:'2026-10-04T12:00:00.000Z'},
  sharedRetention:{reportId:'oldA123',createdAt:9000,expiresAt:15000}};
const current={...base,pageEvidence:{...base.pageEvidence,capturedAt:'2026-10-06T12:00:00.000Z',title:'지금 제목',description:'보이는 설명'},sharedRetention:undefined};
const snapshot=previousSnapshot(base);

test('guest walkthrough renders content before hydration and opens no diagnosis form', t=>{
  const prev=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:prev}));
  const html=load(renderToStaticMarkup(React.createElement(SamplePage)));
  assert.equal(html('.mss-options button').length,6);
  assert.equal(html('.mss-pair strong').length,2);
  assert.ok(html('.mss-reasons dd').text().trim());
  assert.equal(html('form').length,0);
  assert.equal(html('a[href="/inquiry"]').length,1);
  assert.ok(html.text().includes('가상 사례'));
  const enter=(allowed:boolean)=>load(renderToStaticMarkup(React.createElement(LandingHero,{allowed,onSubmit:()=>{},loading:false})));
  assert.equal(enter(false)('a[href="/sample"]').length,1);
  assert.equal(enter(true)('a[href="/sample"]').length,0);
});
test('18 fictional edits have distinct share keys, a real completion check, and no report links',()=>{
  const rows=scannerSamples.flatMap(s=>sampleBriefs(s));
  assert.equal(new Set(rows.map(row=>row.id)).size,18);
  for(const row of rows){
    const text=briefMessage(row);
    assert.ok(row.evidence!==row.action && row.completion.length>8);
    assert.ok(text.includes('가상 예시') && text.includes(briefRoles[row.role]));
    assert.ok(text.includes(row.location) && text.includes(row.completion));
    assert.doesNotMatch(text,/https?:|\/r\//);
  }
});
test('only the chosen task is shared and review states stay tentative',()=>{
  const plan=buildExecutionPlan(example), edits=buildPageEdits(example);
  const rows=reportBriefs(plan,edits,[
    {id:'index',title:'색인',state:'manual',fact:'확인 필요',group:'검색 결과',action:'직접 확인하세요.'},
    {id:'heading',title:'대표 문장',state:'seen',fact:'본문',group:'첫 화면과 문구',action:'확인하세요.'},
  ]);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.ok(plan.first.every(t=>rows.find(i=>i.id===t.anchor)));
  const manual=rows.find(t=>t.id==='page-index')!;
  assert.match(briefMessage(manual),/확인 요청/);
  assert.ok(!rows.some(t=>t.id==='page-heading'));
  assert.doesNotMatch(briefMessage(manual),/대표 문장|education\.example|oldA123/);
  const blocked=shareText('https://shop.test/r/q1?key=X 010-1234-5678 abc@site.co.kr www.site.co.kr/info 051-123-4567 shop.example.org/u?a=b');
  assert.doesNotMatch(blocked, /shop|\.kr|010|051|key=|@|5678|4567/);
});
test('long and multilingual sharing strings stay within each line cap',()=>{
  const width=(t:string)=>Array.from(t).length;
  const short='마케팅스캐너 진단 결과 확인';
  const fit=fitCardText(short,12,3,width);
  assert.equal(fit.lines.join(' '),short);
  assert.ok(!fit.clipped);
  for(const sample of ['다'.repeat(5000),'🧑‍💻'.repeat(400),('XYZ! 한글 메타 '.repeat(600))]){
    const result=fitCardText(sample,22,3,width);
    assert.ok(result.clipped && result.lines.length<=3);
    assert.ok(result.lines.every(line=>width(line)<=22));
    assert.ok(result.lines.at(-1)?.endsWith('…'));
  }
});
test('no private toolbar or request buttons in public and restricted report rendering', t=>{
  const prev=(globalThis as typeof globalThis&{React?:typeof React}).React;
  Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:prev}));
  const view=(access?:'internal'|'account')=>load(renderToStaticMarkup(React.createElement(ReportLayout,{report:example,followUpAccess:access})));
  assert.equal(view()('.msb-tools,.msb-task').length,0);
  for(const role of ['internal','account'] as const){
    const owner=view(role);
    assert.equal(owner('.msb-tools[data-hide-on-export]').length,1);
    assert.equal(owner('.msb-tools button[aria-expanded=false]').length,2);
    assert.equal(owner('.msc-diff,.msb-editor').length,0);
    assert.equal(owner('.msb-task').length,buildExecutionPlan(example).first.length);
  }
});
test('comparison is transient and checks strict time, expiry, query and redirect identity',()=>{
  const stored=JSON.stringify(current);
  assert.ok(isEarlierPage(base,pageIdentity(current)!,10000));
  assert.ok(!isEarlierPage(base,pageIdentity(base)!,10000));
  const diff=compareSnapshot(current,snapshot,10000);
  assert.equal(diff?.fields.find(f=>f.label==='검색 제목')?.state,'문구 변경');
  assert.equal(diff?.fields.find(f=>f.label==='검색 설명')?.state,'확인 필요');
  assert.equal(JSON.stringify(current),stored);
  assert.equal(compareSnapshot(current,snapshot,15000),null);
  assert.equal(compareSnapshot(current,{...snapshot,expiresAt:20000},12000),null);
  assert.equal(compareSnapshot(current,{...snapshot,baseline:{...snapshot.baseline,finalUrl:current.url+'other'}},10000),null);
  assert.equal(compareSnapshot(current,{...snapshot,baseline:{...snapshot.baseline,url:current.url+'?product=1'}},10000),null);
  assert.equal(compareSnapshot(current,{...snapshot,baseline:{...snapshot.baseline,capturedAt:current.pageEvidence.capturedAt}},10000),null);
  assert.equal(compareSnapshot({...current,pageEvidence:undefined},snapshot,10000),null);
  assert.equal(compareSnapshot({...current,pageEvidence:{...current.pageEvidence,metadataTruncated:{title:true,description:false}}},snapshot,10000)?.fields[1].state,'확인 필요');
  assert.ok(!JSON.stringify(snapshot).includes('bodyText'));
});

test('column path alone is insufficient and a mixed purpose requires distinct first-party actions',async t=>{
  const {isEditorialPage}=await import('../lib/pageRole');
  const {extractWebsite}=await import('../lib/extractWebsite');
  const {websiteHttp}=await import('../lib/security/safeFetch');
  const {noncommerceCases,noncommerceResponse}=await import('./fixtures/noncommerce');
  const {analyzeWebsitePurpose}=await import('../lib/websitePurpose');
  const column={url:'https://journal.example.org/column',title:'서비스 문의',h1:['서비스 소개']};
  assert.equal(isEditorialPage(column),false);
  assert.equal(isEditorialPage({...column,h1:['광고 운영 칼럼']}),true);
  t.mock.method(websiteHttp,'fetch',async (url:string|URL)=>noncommerceResponse(url));
  const input=await extractWebsite(noncommerceCases.find(row=>row.id==='mixed')!.url);
  const held={...input,industryDecision:{status:'review' as const,reason:'insufficient' as const,sourceUrl:input.url,evidence:[]}};
  assert.equal(analyzeWebsitePurpose(held).kind,'mixed');
  const editing=input.siteEditing!;
  const controls=editing.elements.filter(row=>row.kind==='cta');
  const buy=controls.find(c=>c.text.includes('구매하기'))!,contact=controls.find(c=>c.text.includes('상담 문의'))!;
  assert.ok(buy && contact);
  // Both the article and the shared footer contain a contact action.
  const isContact=(row:typeof controls[number])=>row.kind==='cta' && row.text.includes('상담 문의');
  assert.ok(controls.filter(isContact).length>1);
  const remaining={...editing,elements:editing.elements.filter(row=>row!==contact)};
  assert.equal(analyzeWebsitePurpose({...held,siteEditing:remaining}).kind,'mixed');
  for(const href of [undefined,'#',buy.href,'https://other.example.org/contact']){
    const siteEditing={...editing,elements:editing.elements.map(row=>isContact(row)?{...row,href}:row)};
    assert.equal(analyzeWebsitePurpose({...held,siteEditing}).kind,'unknown');
  }
  for(const reason of ['restricted','redirected','conflicting','multiple_offers'] as const){
    assert.equal(analyzeWebsitePurpose({...held,industryDecision:{...held.industryDecision,reason}}).kind,'unknown');
  }
});
