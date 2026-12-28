import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AcademyGuest,academyHome,academyOrigin,publicAcademyPage} from '../lib/security/academyGuest';
import {websiteHttp} from '../lib/security/safeFetch';
import {readPublicAcademyPage,publicAcademyHome} from '../lib/publicAcademyPage';
import {multiCampusAcademy} from '../lib/languageAcademy';
import {reviewIndustry} from '../lib/industryClassifier';
import {buildCompetitionScope} from '../lib/competitionScope';
import {analyzeCompetitors} from '../lib/competitorAnalysis';
import {extractWebsite} from '../lib/extractWebsite';
import {buildCompetitorHints} from '../lib/competitorRequest';
const root=academyOrigin+'/';
const rules='User-agent: *\nAllow: /\nDisallow: /pagoda21/mypage/\n';
const policy={status:'ok' as const,httpStatus:200,url:root+'robots.txt',text:rules,observedAt:new Date().toISOString()};
const relay='https://sso.pagoda21.com/svc/tk/Auth.do?RelayState=abc%2Fxyz&id=example';
const back=academyOrigin+'/sso/sso_identify.do?status=guest&failureCause=none&RelayState=abc%2Fxyz';
const redirect=(location:string)=>new Response(null,{status:302,headers:{location,'set-cookie':'guest=example; Path=/; Secure'}});
const text=(body:string,status=200)=>new Response(body,{status,headers:{'content-type':'text/plain'}});
const page=(html:string)=>new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}});
const shell='<html><head><link rel="canonical" href="'+academyHome+'"></head><body><script>/* public landing */</script></body></html>';
const school=(title:string,description:string)=>'<title>'+title+'</title><meta name="description" content="'+description+'"><main><h2>토익 수업</h2><a href="/apply">수강신청</a><p>강사 소개</p><p>토익 입문반 수강료와 정규반 강의 시간표를 확인하세요.</p><p>토익 수업 개강일과 수강신청 안내를 확인하세요.</p></main>';
const pg=school('파고다어학원','어학 과정과 강의 시간표 안내')+'<select><option>강남</option><option>종로</option><option>부산대</option></select><footer>서울특별시 서초구 강남대로 419</footer>';
const ybm=school('YBM어학원 토익 실제문제로 수업중','종로,강남,신촌,건대,인천,대구,부산 지역 토익 전문학원')+'<footer>서울특별시 종로구 종로 104</footer>';
const hackers=school('해커스어학원 :: 강남역,종로,대구 캠퍼스','어학원 토익 토플 오픽 강의');

test('a campus network is distinct from a specific branch and a footer address',()=>{
 assert.ok(multiCampusAcademy('YBM어학원 토익 실제문제로 수업중','종로,강남,신촌,건대,인천,대구,부산 지역 토익,스피킹,회화','https://www.ybmedu.com/'));
 assert.ok(multiCampusAcademy('해커스어학원 :: 강남역,종로,대구 캠퍼스','','https://www.hackers.ac/'));
 assert.ok(multiCampusAcademy('파고다어학원','',academyHome,true));
 assert.ok(!multiCampusAcademy('한빛어학원 강남센터','종로,강남,부산',academyHome,true));
 assert.ok(!multiCampusAcademy('토익 | 파고다어학원','',academyHome+'?brancode=04',true));
 assert.ok(!multiCampusAcademy('서울 종로구 영어학원','서울 종로구, 토익 수업',academyHome));
});
test('anonymous state is short-lived, host and path restricted and never shared with another visit',()=>{
 const jar=new AcademyGuest(),home=new URL(academyHome);
 const headers=new Headers();
 for(const v of ['guest=test; Path=/; Secure','branch=temp; Path=/pagoda21','private=no; Path=/mypage','foreign=no; Domain=other.example','expired=no; Max-Age=0','junk=no; Domain=pagoda21.com.evil.example'])headers.append('set-cookie',v);
 jar.remember(home,headers);
 assert.equal(jar.forPage(home),'branch=temp; guest=test');
 assert.equal(jar.forPage(new URL(back)),'guest=test');
 assert.equal(jar.forPage(new URL(relay)),'');
 assert.equal(jar.forPage(new URL(root+'pagoda21/mypage/')),'');
 assert.equal(new AcademyGuest().forPage(home),'');
 jar.remember(home,new Headers({'set-cookie':'guest=; Path=/; Max-Age=0'}));
 assert.equal(jar.forPage(new URL(back)),'');
});
test('public guest reader stops at disallowed rules, protected content, unexpected hosts or a redirect loop',async t=>{
 assert.equal(publicAcademyHome(shell,root),academyHome);
 for(const html of [shell.replace('</body>','<form></form></body>'),shell.replace(academyHome,'https://unrelated.example/'),shell.replace('</body>','공개 본문</body>')])assert.equal(publicAcademyHome(html,root),undefined);
 assert.equal(publicAcademyHome(shell,'https://other.example/'),undefined);
 for(const link of [root+'pagoda21/mypage/',academyHome+'?id=private',root+'pagoda21/register/class/Step1Page.do?brancode=unknown'])assert.ok(!publicAcademyPage(new URL(link)));
 const called:string[]=[];let steps:Response[]=[];
 t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>{called.push(String(input));return steps.shift()!;});
 await assert.rejects(readPublicAcademyPage(academyHome,{...policy,text:'User-agent: *\nDisallow: /'},'test'));
 assert.equal(called.length,0);
 for(const responses of [[redirect('https://unrelated.example/')],[redirect(relay),text('',403)],[redirect(relay),text('User-agent: *\nDisallow: /svc')],[redirect(relay),text('',404),page('login')],[redirect(relay),text('',404),redirect(back),redirect(root+'pagoda21/mypage/')],[redirect(relay),text('',404),redirect(back),redirect(academyHome),redirect(relay)]]){
   called.length=0; steps=[...responses];
   await assert.rejects(readPublicAcademyPage(academyHome,policy,'test'));
   assert.equal(called.length,responses.length);
   assert.ok(called.every(s=>!s.includes('unrelated')&&!s.includes('mypage')));
 }
});
test('all three homepages cross-match by live subject, avoiding self, unrelated sites and duplicate class pages',async t=>{
 const old=process.env.OPENAI_API_KEY,naver=process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
 process.env.OPENAI_API_KEY='test';delete process.env.NAVER_REPORT_SEARCH_AUTHORIZED;
 t.after(()=>{if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old;if(naver!==undefined)process.env.NAVER_REPORT_SEARCH_AUTHORIZED=naver;});
 t.mock.method(globalThis,'fetch',async()=>{
   const annotations=Array.from({length:12},(_,i)=>({type:'url_citation',url:'https://www.hackers.ac/lecture/'+i,title:'토익 학원 강의'}));
   annotations.push({type:'url_citation',url:'https://www.daangn.com/kr/local-profile/academy/',title:'이지어학원 | 당근 동네 업체'});
   return Response.json({status:'completed',output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',annotations}]}]});
 });
 let roundtrip=false;
 t.mock.method(websiteHttp,'fetch',async(input:string|URL,init:RequestInit)=>{
   const u=new URL(input);
   if(u.pathname==='/robots.txt')return u.hostname.startsWith('sso.')?text('',404):text(rules);
   if(u.href===root)return page(shell);
   if(u.href===academyHome){if(roundtrip){roundtrip=false;return page(pg);}return redirect(relay);}
   if(u.href===relay){assert.ok(!new Headers(init.headers).has('cookie'));return redirect(back);}
   if(u.href===back){roundtrip=true;return redirect(academyHome);}
   if(u.hostname==='www.ez2toeic.co.kr')return page(school('이지투어학원 토익 학원','대구 토익 전문 수업'));
   if(u.hostname==='www.ybmedu.com')return page(ybm);
   if(u.href==='https://www.hackers.ac/')return page(hackers);
   return page('<title>안내 페이지</title>');
 });
 const domains=['pagoda21.com','ybmedu.com','hackers.ac'];
 for(const domain of domains){
   const url='https://www.'+domain+'/';
   const data=await extractWebsite(url);
   if(domain==='pagoda21.com'){
     assert.equal(data.finalUrl,academyHome);
     assert.deepEqual(data.redirectChain,[academyHome]);
     assert.doesNotMatch(JSON.stringify(data),/RelayState|sso_identify|guest=example/);
     assert.equal(data.diagnosticSeed?.page.localPlaceEvidence?.campusMenu,true);
   }
   data.industryDecision=reviewIndustry(data);
   const scope=buildCompetitionScope(data);
   assert.equal(scope.area,'',domain);
   assert.ok(scope.multiCampus,domain);
   const hints=buildCompetitorHints(url,data,scope)!;
   const result=await analyzeCompetitors({...data,...hints,url,scope});
   assert.equal(result?.searchKeyword,'토익 학원');
   assert.deepEqual(result?.competitors.slice(0,2).map(c=>c.domain).sort(),domains.filter(d=>d!==domain).sort(),domain+JSON.stringify(result?.filtering));
   assert.equal(result?.competitors[2].domain,'ez2toeic.co.kr');
   assert.equal(result?.competitors.length,3);
   assert.ok(result?.filtering?.excluded.some(row=>row.domain==='daangn.com'&&row.reason.includes('당근')));
   assert.ok(result?.competitors.every(c=>c.matchedOffer?.includes('토익')));
 }
});

test('course routing accepts only the server-selected campus without changing the original subject',async t=>{
 const course=academyOrigin+'/pagoda21/register/class/Step1Page.do?lsubjcode=01&subjcode=260';
 const branch=course.replace('?','?brancode=04&');
 const steps=[redirect(relay),text('',404),redirect(back),redirect(course),redirect(branch),
    redirect(relay),text('',404),redirect(back),redirect(branch),page('공개 토익 강좌')];
 const visits:string[]=[];
 t.mock.method(websiteHttp,'fetch',async(input:string|URL)=>{visits.push(String(input));return steps.shift()!;});
 const res=await readPublicAcademyPage(course,policy,'test');
 assert.equal(await res.text(),'공개 토익 강좌');
 assert.deepEqual(visits.filter(url=>url.includes('Step1Page.do')),[course,course,branch,branch]);
 steps.push(redirect(relay),text('',404),redirect(back),redirect(course),redirect(branch.replace('260','999')));
 await assert.rejects(readPublicAcademyPage(course,policy,'test'));
 assert.ok(!visits.some(url=>url.includes('999')));
});
