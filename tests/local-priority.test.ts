import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {buildLocalPriority,LOCAL_PRIORITY_TITLE} from '../lib/localPriority';
import {collectSiteDiagnostics} from '../lib/collectSiteDiagnostics';
import {websiteHttp} from '../lib/security/safeFetch';
import {buildAnswerContentDocument} from '../lib/answerContentDocument';
import {captureSiteDiagnosticSeed} from '../lib/siteDiagnostics';
import {hospitalPlaceReport} from './fixtures/hospital-place-report';
import {fixture} from './fixtures/report';
import ReportLayout from '../components/report/ReportLayout';

const url='https://repairs.example.com/';
const page=(html:string,u=url)=>captureSiteDiagnosticSeed(html,u).page;
const root=page('<title>가람누수탐지</title><meta name="description" content="누수 상담"><h1>가람누수탐지</h1><p>출장 가능 지역: 인천, 부천시</p><p>미해결시 0원</p><address>경기도 부천시 원미구 수도로 18</address>');
const baseline=hospitalPlaceReport().siteDiagnostics!;
const diag={...baseline,targetUrl:url,medicalAudit:undefined,pages:[root],sitemap:{...baseline.sitemap,url:url+'sitemap.xml',status:'observed' as const,listedPages:[url+'service',url+'service2']}};
const report={...fixture,url,siteDiagnostics:diag};
test('local preflight separates sitemap evidence from business claims and uses documented service areas',()=>{
 const b=buildLocalPriority(report)!;
 assert.ok(b.findings.some(f=>f.observed.includes('/service2')));
 assert.ok(!b.findings.some(f=>f.observed.includes('세탁')||f.observed.includes('광고')));
 assert.ok(b.plans.some(p=>p.query.includes('인천')));assert.ok(b.plans.some(p=>p.query.includes('부천')));
 assert.ok(b.plans.every(p=>p.title&&p.content));
 const old={...diag,sitemap:baseline.sitemap,pages:[{...root,localPlaceEvidence:{...root.localPlaceEvidence!,repair:{services:['누수탐지'],areas:[{area:'경기 부천',source:'사업장 주소' as const}]}}}]};
 const saved=buildLocalPriority({...report,siteDiagnostics:old})!;
 assert.ok(saved.plans.some(p=>p.basis==='사업장 소재지'));assert.ok(saved.plans.some(p=>p.basis.includes('실적 확인')));
 assert.ok(!saved.plans.some(p=>p.query.includes('인천')));assert.ok(!saved.findings.some(f=>f.observed.includes('/service2')));
});
test('broken inquiry takes precedence and other sectors are flagged for owner review',()=>{
 const other=page('<title>푸른세탁소</title><h1>푸른세탁소</h1><p>세탁 이용 요금 안내</p>',url+'service2');
 const b=buildLocalPriority({...report,siteDiagnostics:{...diag,pages:[root,other],internalLinks:{checked:1,rows:[{source:url,target:url+'book',final:url+'book',anchor:'예약 문의',status:'broken',http:404,redirects:[]}]}}})!;
 assert.match(b.findings[0].observed,/404/);assert.ok(b.findings.some(f=>f.title.includes('다른 업체')&&f.level==='우선 확인'));
});
test('priority view is expanded before Place and precedes Place in exported reports, including older clinics',t=>{
 const prior=(globalThis as typeof globalThis & {React?:typeof React}).React;Object.assign(globalThis,{React});t.after(()=>Object.assign(globalThis,{React:prior}));
 const clinic=hospitalPlaceReport();
 const before=buildLocalPriority(clinic)!;assert.ok(before.plans.length);
 const blocks=buildAnswerContentDocument(clinic);
 assert.ok(blocks.findIndex(b=>b.text===LOCAL_PRIORITY_TITLE)<blocks.findIndex(b=>b.text.includes('네이버 플레이스')));
 const $=load(renderToStaticMarkup(React.createElement(ReportLayout,{report:clinic})));
 const panel=$('#report-local-priorities');assert.equal(panel.length,1);assert.equal(panel.parents('details').length,0);
 assert.equal(panel.closest('[data-report-panel]').attr('data-report-panel'),'overview-questions');
 assert.ok($.html().indexOf('id="report-local-priorities"')<$.html().indexOf('class="local-place"'));
 const old={...clinic,siteDiagnostics:{...clinic.siteDiagnostics!,pages:clinic.siteDiagnostics!.pages.map(p=>({...p,localPlaceEvidence:undefined}))}};
 assert.ok(buildLocalPriority(old));assert.equal(buildLocalPriority(fixture),undefined);
});
test('limited diagnoses and online-only storefronts do not acquire invented local issues',()=>{
 const clinic=hospitalPlaceReport();
 const limited=buildLocalPriority({...clinic,siteDiagnostics:{...clinic.siteDiagnostics!,limited:true}})!;
 assert.equal(limited.plans.length,0);assert.equal(limited.findings.length,1);
 const online={...root,title:'온라인 전용 쇼핑몰',localPlaceEvidence:{...root.localPlaceEvidence!,sector:'retail',repair:undefined,links:[],signals:[]}};
 assert.equal(buildLocalPriority({...report,siteDiagnostics:{...diag,pages:[online]}}),undefined);
});

test('local sitemap-only pages enter the existing HTML budget alongside menu-linked pages',async t=>{
 const seed=captureSiteDiagnosticSeed('<title>가람누수탐지</title><h1>가람누수탐지</h1><a href="/service">서비스</a>',url);
 const locations=[url+'service',url+'service2',url+'login','https://other.example/store'];
 t.mock.method(websiteHttp,'fetch',async(input:string)=>{
   if(String(input).endsWith('sitemap.xml'))return new Response('<urlset>'+locations.map(x=>'<url><loc>'+x+'</loc></url>').join('')+'</urlset>',{headers:{'content-type':'application/xml'}});
   return new Response('<title>공개 안내</title><p>이용 정보입니다.</p>',{headers:{'content-type':'text/html'}});
 });
 const result=await collectSiteDiagnostics(url,{seed,robots:{status:'missing',observedAt:baseline.observedAt,url:url+'robots.txt'}});
 assert.deepEqual(result.sitemap.listedPages,[url+'service',url+'service2']);assert.ok(result.pages.some(p=>p.url===url+'service2'));assert.ok(result.pages.length<=8);
});
