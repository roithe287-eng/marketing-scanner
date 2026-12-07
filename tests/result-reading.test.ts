import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {buildSourceLibrary,resolveEvidence} from '../lib/reportContent';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {publicBusinessSections} from '../lib/publicBusinessSections';
import {draftEmphasis} from '../lib/reportEmphasis';
import {groupIssues} from '../lib/issueReading';
import {fixture} from './fixtures/report';
import DiagnosisCard from '../components/DiagnosisCard';

const page='https://example.com/services?region=incheon';
const first='누수탐지 비용은 현장 조건에 따라 달라집니다.';
const second='추가 비용과 출장 가능 지역을 확인하세요.';
const capture=captureSiteEditing(load('<head><title>누수탐지 비용 안내</title></head><body><main><p id="estimate">'+first+'</p><p>'+second+' <a href="/book">상담 신청</a></p></main></body>'),page,new Headers());
const report={...fixture,url:page,pageEvidence:{version:1 as const,requestedUrl:page,finalUrl:page,capturedAt:'2026-12-07T00:00:00.000Z',title:'누수탐지 비용 안내',description:'',h1:[],h2:[],bodyText:'',bodyTruncated:false,ctaButtons:[],siteEditing:capture}};
const library=buildSourceLibrary(report);
test('resolve the actual captured paragraph, retaining the document query and distinguishing linked actions',()=>{
 assert.equal(resolveEvidence(library,{url:page,text:first}).href,page+'#estimate');
 const match=resolveEvidence(library,{url:page,text:second});
 assert.equal(new URL(match.href!).pathname,'/services');
 assert.ok(match.href?.includes(':~:text='));
 assert.ok(library.links.some(l=>l.url==='https://example.com/book'));
 const meta=resolveEvidence(library,{url:page,text:report.pageEvidence.title,metadata:true});
 assert.equal(meta.href,null);assert.ok(meta.group?.id);
 assert.equal(resolveEvidence(library,{url:'https://other.example/',text:first}).group,undefined);
 assert.equal(resolveEvidence(null,{url:'https://example.com/#/reports/1',text:first,visible:true}).href,null);
 assert.equal(resolveEvidence(library,{url:'javascript:alert(1)',text:first,visible:true}).href,null);
});
test('repeated issues retain link aliases, unique conditions and a single before/after/effect sequence',()=>{
 const issue={priority:'low' as const,title:'가격 안내',problem:'가격 조건 확인 필요',reason:'추가 비용을 확인하세요.',recommendation:'[산정 기준]을 안내하세요.',badExample:'가격 조건 확인 필요',goodExample:'[산정 기준]을 안내하세요.'};
 assert.deepEqual(groupIssues([issue,{...issue},{...issue,reason:'방문 비용도 확인하세요.'}]).map(g=>[g.index,g.aliases]),[[0,[1]],[2,[]]]);
 const $=load(renderToStaticMarkup(React.createElement(DiagnosisCard,{issue,index:0,taskAnchor:'task',aliases:[1]})));
 assert.deepEqual($('.issue-story dt strong').map((_,el)=>$(el).text()).get(),['변경 전','변경 후','기대효과']);
 assert.equal($('.issue-story .report-input-needed').text(),'[산정 기준]');
 assert.equal($('.issue-story details').length,0);assert.equal($('#report-issue-1').length,1);
 assert.equal($.text().split(issue.problem).length,2);
 assert.deepEqual(draftEmphasis('meta[name="description"] [0] [서비스 이름]과 [포함 범위]'),['[서비스 이름]','[포함 범위]']);
});

test('responsive duplicate pricing copy resolves to the matching widget, and a legacy quote retains its original words',()=>{
 const text='미해결시 0원 · 못찾아도 0원';
 const html='<section class="mobile_hide"><div id="price-desktop"><p>미해결시 0원<br>못찾아도 0원</p></div></section><section class="mobile_section"><div id="price-mobile"><h6>미해결시 0원<br>못찾아도 0원</h6></div></section>';
 const section=publicBusinessSections(html,true).find(s=>s.text===text);
 assert.equal(section?.anchor,'price-desktop');assert.equal(section?.mobileAnchor,'price-mobile');
 assert.equal(resolveEvidence(null,{text,url:page,anchor:section.anchor}).href,page+'#price-desktop');
 assert.equal(resolveEvidence(null,{text,url:page,anchor:section.mobileAnchor}).href,page+'#price-mobile');
 assert.equal(decodeURIComponent(resolveEvidence(null,{text,url:page,visible:true,partial:true}).href!.split(':~:text=')[1]),'미해결시 0원');
 const duplicates=publicBusinessSections('<div id="dup"><p>첫 번째 비용입니다.</p></div><div id="dup"><p>두 번째 비용입니다.</p></div>',true);
 assert.ok(duplicates.every(d=>!d.anchor));
});

test('old reports recover a quoted paragraph from its stored link association',()=>{
 const book='https://example.com/book';
 const saved={...report,pageEvidence:{...report.pageEvidence,siteEditing:{...capture,contentSections:[{id:'sec',heading:'누수탐지 비용',text:first,url:book,truncated:false}]}}};
 const sources=buildSourceLibrary(saved);
 const resolved=resolveEvidence(sources,{url:book,text:first,legacyBody:true});
 assert.equal(resolved.page,page);assert.equal(resolved.href,page+'#estimate');
 assert.equal(resolveEvidence(sources,{url:book,text:first}).group,undefined);
 assert.equal(resolveEvidence(sources,{url:'https://example.com/unrelated',text:first,legacyBody:true}).group,undefined);
});

test('responsive original links are independent of source order and keep single-device copy scoped',()=>{
 const html='<section class="mobile_section"><div id="m"><p>24시간 빠른 문의</p></div><div id="only"><p>모바일 전용 문의</p></div></section><section class="mobile_hide"><div id="d"><h5>24시간 빠른 문의</h5></div></section>';
 const parts=publicBusinessSections(html,true);
 const shared=parts.find(s=>s.text==='24시간 빠른 문의');
 assert.equal(shared?.anchor,'d');assert.equal(shared?.mobileAnchor,'m');
 assert.equal(parts.find(s=>s.text==='모바일 전용 문의')?.anchorScope,'mobile');
});
