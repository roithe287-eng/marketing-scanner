import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load} from 'cheerio';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {analyzeCompetitors,captureCompetitorPage} from '../lib/competitorAnalysis';
import {academyId,academyLabel,academySubjects} from '../lib/languageAcademy';
import {buildCompetitionScope,competitionMismatch} from '../lib/competitionScope';
import {fixture} from './fixtures/report';
import {MarketingReportSchema} from '../lib/reportSchema';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {visitorDecision} from '../lib/visitorEvidence';
import {marketKeywordCandidates,usableMarketKeyword} from '../lib/competitorResearch';
import {buildCompetitorHints,CompetitorRequestSchema} from '../lib/competitorRequest';
import {extractWebsite} from '../lib/extractWebsite';
import {websiteHttp} from '../lib/security/safeFetch';
import {buildAnswerContentPlan} from '../lib/answerContent';
import {citationFallbackQuestions} from '../lib/analyzeCitation';
import {reportForPresentation} from '../lib/reportPresentation';
import {buildCompetitorDocument} from '../lib/competitorDocument';
import {finalizeReportEvidence} from '../lib/evidenceReview';

const url='https://www.hackers.ac/';
const page={url,finalUrl:url,title:'해커스어학원 :: 해커스어학원 :: 강남역,종로,대구 캠퍼스',
  description:'외국어학원 해커스 토익, 토스, 오픽, 토플, GRE, IELTS, SAT, 중국어, 일본어, 기초영어',
  h1:['해커스어학원'],h2:['토익 입문 수업','해커스 스타강사 라인업','해커스어학원 학사일정'],
  bodyText:'장바구니\n해커스인강\n공무원\n부동산\n유학\n토익 수업\n강사 소개\n수강신청',ctaButtons:['장바구니','수강신청'],ogTitle:'',keywords:'교재,직무교육,해커스어학원'};
const industryDecision=reviewIndustry(page);
const scope=buildCompetitionScope({...page,industryDecision});
const sample=(name:string,course:string,detail='수강신청')=>
  `<title>${name}</title><main><h1>${name}</h1><h2>${course}</h2><p>${course} 수업 입문반</p><a href="/class">${detail}</a></main>`;

test('course identity survives a long family menu, cart and multi-campus title, through the report and comparison request',async t=>{
 const nav='<a href="/other">상담 문의</a>'.repeat(100);
 const html=`<title>${page.title}</title><meta name="description" content="${page.description}"><header><h1>해커스어학원</h1><a>장바구니</a><a>인강</a></header>
 <nav>${nav}<a href="/lecture?loc=1">수강신청</a></nav><main>${page.h2.map(text=>'<h2>'+text+'</h2>').join('')}<p>토익 입문 수업 시간표와 개강일을 확인하세요.</p>${nav}</main>`;
 t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>new Response(String(input).endsWith('/robots.txt')?'User-agent: *\nAllow: /':html,{headers:{'content-type':'text/html;charset=utf-8'}}));
 const data=await extractWebsite(url);
 data.industryDecision=reviewIndustry(data);
 assert.equal(data.industryDecision.status,'matched');
 const purpose=analyzeWebsitePurpose(data);
 assert.equal(purpose.label,academyLabel);
 assert.equal(purpose.kind,'education');
 assert.equal(purpose.goal.key,'application');
 assert.equal(purpose.goal.evidence[0].text,'수강신청');
 assert.equal(data.ctaButtons[0],'수강신청');
 const plan=buildAnswerContentPlan(data);
 assert.equal(plan.primaryKeyword?.term,'토익');
 assert.match(plan.questions.map(q=>q.question).join(' '),/캠퍼스.*교재비.*수강 신청/);
 assert.ok(citationFallbackQuestions(data,'해커스어학원').every(q=>q.question.includes('토익')));
 const report=MarketingReportSchema.parse(finalizeReportEvidence({...fixture,url},data));
 assert.equal(report.sitePurpose?.goal.label,'수강 신청');
 const actual=buildCompetitionScope(data);
 const hints=CompetitorRequestSchema.parse({url,hints:buildCompetitorHints(url,data,actual)}).hints;
 assert.equal(actual.area,'');
 assert.equal(hints.scope?.profile,academyId);
 assert.equal(marketKeywordCandidates(hints)[0].keyword,'토익 학원');
 assert.ok(!usableMarketKeyword('해커스어학원',hints));
 assert.ok(!usableMarketKeyword('직무교육',hints));
});

test('a course name or marketing copy cannot stand in for a school with independent operating evidence',()=>{
 for(const title of ['어학원 관리 솔루션','어학원 홈페이지 제작','어학원 교재 쇼핑몰','어학원 비교 추천','어학원 후기','영어학원 강사 채용','대학원','한빛대학교 입시학원']){
   assert.equal(visitorDecision({...page,title,h1:[]}),undefined,title);
 }
 assert.equal(visitorDecision({...page,bodyText:'',h2:[],ctaButtons:[]}),undefined);
 assert.equal(visitorDecision({...page,collectionNotice:'제한'}),undefined);
 assert.equal(visitorDecision({...page,finalUrl:'https://other.example/'}),undefined);
 assert.equal(visitorDecision({...page,url:url+'blog/post',finalUrl:url+'blog/post'}),undefined);
 assert.equal(visitorDecision({...page,description:'토익 수업을 제공하지 않습니다.',h2:[],bodyText:'강사 소개'}),undefined);
});

test('active enrollment controls are distinct from application instructions, external topics and closed courses',()=>{
 const html='<title>새봄어학원</title><a href="/apply" style="display:none">수강 신청</a><a href="/info">수강 신청 안내</a><button>수강 신청 마감</button>';
 const purpose=analyzeWebsitePurpose({...page,industryDecision,siteEditing:captureSiteEditing(load(html),url,new Headers())});
 assert.equal(purpose.goal.observed,false);
 assert.deepEqual(academySubjects({...page,title:'토익스피킹 | 새봄어학원'}),['토익스피킹']);
 const pageScope=(title:string,topic:string)=>captureCompetitorPage(sample(title,topic),'https://peer.example/').scope!;
 const peer=pageScope('토익 | 새봄어학원','토익');
 assert.equal(peer.profile,academyId);
 assert.equal(competitionMismatch(scope,peer),undefined);
 assert.ok(competitionMismatch(peer,pageScope('일본어 | 다른어학원','일본어')));
 assert.ok(competitionMismatch(peer,pageScope('서울 코딩학원','코딩')));
});

test('official URLs and public search both require live verification, ignore self and duplicate campuses, retain URL evidence',async t=>{
 const prior=process.env.OPENAI_API_KEY,naver=process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
 process.env.OPENAI_API_KEY='test';delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
 t.after(()=>{if(prior===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=prior;if(naver!==undefined)process.env.NAVER_REPORT_SEARCH_AUTHORIZED=naver;});
 let offline=false;
 t.mock.method(globalThis,'fetch',async (_input:string|URL,opts:RequestInit)=>{
   if(offline)throw Error('search unavailable');
   const query=JSON.parse(JSON.parse(String(opts.body)).input);
   assert.equal(query.searchTerms[0],'토익 학원');
   const annotations=['another','alias','self','unrelated'].map(name=>({type:'url_citation',url:'https://'+name+'.example/',title:'토익 학원'}));
   return Response.json({status:'completed',output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',annotations}]}]});
 });
 const visited:string[]=[];
 t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>{
   const u=new URL(input);
   if(u.pathname==='/robots.txt')return new Response('User-agent: *\n'+(u.hostname.includes('pagoda21')?'Disallow':'Allow')+': /',{headers:{'content-type':'text/plain'}});
   visited.push(u.host);
   const html=u.host.includes('ybmedu')?sample('YBM어학원','토익'):
    u.host.includes('ez2toeic')?'<title>점검 중</title>':u.host==='alias.example'?sample('YBM어학원 강남센터','토익'):
    u.host==='another.example'?sample('새봄어학원','토플'):u.host==='self.example'?sample('해커스어학원','토익'):sample('코딩학원','파이썬');
   return new Response(html,{headers:{'content-type':'text/html'}});
 });
 const result=await analyzeCompetitors({...page,scope});
 assert.ok(result);
 assert.equal(result.searchKeyword,'토익 학원');
 assert.equal(result.research.selectionStatus,'matched');
 assert.equal(result.research.returnedCount,4);
 assert.equal(result.research.officialSources?.length,3);
 assert.ok(!visited.includes('www.hackers.ac')&&!visited.includes('www.pagoda21.com'));
 assert.deepEqual(result.competitors.map(c=>c.domain).sort(),['another.example','ybmedu.com'],JSON.stringify(result.filtering));
 const report=reportForPresentation(MarketingReportSchema.parse({...fixture,url,industryDecision,competitorAnalysis:result,sitePurpose:analyzeWebsitePurpose({...page,industryDecision})}));
 assert.equal(report.competitorAnalysis?.competitors.length,2);
 assert.match(JSON.stringify(buildCompetitorDocument(report)),/ybmedu.com/);
 offline=true;
 const fallback=await analyzeCompetitors({...page,scope});
 assert.deepEqual(fallback?.competitors.map(c=>c.domain),['ybmedu.com']);
 assert.equal(fallback?.research.webLookupFailed,true);
});
