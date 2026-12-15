import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {reviewIndustry} from '../lib/industryClassifier';
import {visitorDecision} from '../lib/visitorEvidence';
import {catalogIdentity} from '../lib/catalogIdentity';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {analyzeNonCommerceSector} from '../lib/nonCommerceSectors';
import {interfaceActions,factsToActions} from '../lib/interfaceActions';
import {captureInterfaceFacts} from '../lib/interfaceFacts';
import {captureSiteEditing} from '../lib/captureSiteEditing';
import {SiteEditingSchema} from '../lib/siteEditingSchema';
import {retailFamilies} from '../lib/retailOffer';
import {buildCompetitionScope} from '../lib/competitionScope';

const url='https://example.com/';
const university={url,finalUrl:url,title:'한빛대학교',description:'교육과정',h1:[],h2:[],bodyText:'입학처\n대학원\n학사안내\n학생처',ctaButtons:['입학처','교직원 채용 신청','자료실']};
test('academic operations distinguish a university from a hospital and do not imply an open application',()=>{
 const industryDecision=reviewIndustry(university);
 assert.equal(industryDecision.status,'matched');
 if(industryDecision.status!=='matched')throw Error();
 assert.equal(industryDecision.label,'대학·고등교육');
 const page={...university,industryDecision};
 const purpose=analyzeWebsitePurpose(page);
 assert.equal(purpose.kind,'education');
 assert.equal(purpose.goal.key,'read');
 assert.equal(analyzeWebsitePurpose({...page,ctaButtons:['입학 원서 접수']}).goal.key,'application');
 assert.equal(buildCompetitionScope(page).profile,'visit_university');
 for(const title of ['한빛대학교병원','한빛대학교 입시학원','한빛대학교 합격 후기','대학교 홈페이지 제작사례','대학교병원 진료 안내']){
   assert.equal(visitorDecision({...university,title}),undefined);
 }
 assert.equal(visitorDecision({...university,bodyText:'입학처\n입학처\n입학처'}),undefined);
 assert.equal(visitorDecision({...university,finalUrl:'https://example.net/'}),undefined);
 assert.equal(visitorDecision({...university,url:url+'blog/read',finalUrl:url+'blog/read'}),undefined);
});
test('only the responsible institution can supply the visitor route',()=>{
 const museum={...university,title:'우리박물관',description:'지역 박물관',bodyText:'기획전\n관람시간\n전시해설'};
 const d=visitorDecision(museum);
 assert.equal(d?.status,'matched');
 assert.equal(visitorDecision({...museum,title:'우리박물관 시공사례'}),undefined);
 const travel={...university,title:'여행상품으로 떠나는 여행',description:'여행사',bodyText:'테마파크\n입장권\n운영시간\n어트랙션'};
 assert.equal(visitorDecision(travel),undefined);
 const office=visitorDecision({...university,url:'https://example.go.kr/',finalUrl:'https://example.go.kr/',title:'한빛시청',bodyText:'정보공개\n민원접수'});
 assert.equal(office?.status,'page_type');
});
test('medical equipment catalogues and animal supplies stay out of incompatible recommendations',()=>{
 const vendor={...university,title:'의료기기 제조사',description:'병원용 의료기기',bodyText:'제품소개\n회사소개\n의료장비'};
 const result=catalogIdentity(vendor);assert.equal(result?.status,'matched');
 if(result?.status==='matched')assert.equal(result.label,'의료기기·진단 장비');
 assert.equal(catalogIdentity({...vendor,bodyText:vendor.bodyText+'\n진료예약'}),undefined);
 assert.equal(catalogIdentity({...vendor,title:'당사 고객사 목록'}),undefined);
 assert.equal(catalogIdentity({...vendor,bodyText:'Home\n제품소개'}),undefined);
 assert.deepEqual(retailFamilies('강아지용품 전문몰',[],url),['반려동물 용품']);
});
test('restored sector evidence fits the evidence schema even when the excerpt expands',()=>{
 const sector=analyzeNonCommerceSector([{text:'한빛병원 진료 안내',locator:'head > title'},{text:'설명 '.repeat(290)+'진료 예약',locator:'body'}],[]);
 assert.equal(sector?.id,'medical');
 assert.ok(sector.evidence.every(e=>e.text.length<=600));
});
test('interface observations are aggregate, skip private controls, and expose 20 distinct actionable checks',()=>{
 const $=load('<html lang="ko"><head><meta name="viewport" content="width=device-width, user-scalable=no"><meta property="og:title" content="제품"></head><body><main><h1>문의</h1><h3></h3><div id="같은"></div><div id="같은"></div><a href="#%EA%B0%99%EC%9D%80">첫 화면</a><a href="#absent">상세</a><a href="#"></a><form><input placeholder="이메일" value="PRIVATE"><button></button><label for="addr">주소</label><input id="addr" placeholder="집"></form><div hidden><button></button></div><div class="form_privacy"><a href="#"></a></div><img alt="x.png" src="x.png"></main></body></html>');
 const facts=captureInterfaceFacts($,url);
 assert.equal(facts.duplicateIds,1);assert.equal(facts.brokenFragments,1);assert.equal(facts.fragments,2);
 assert.equal(facts.zoomLocked,true);assert.equal(facts.implicit,1);assert.equal(facts.noTarget,1);
 assert.equal(facts.placeholderOnly,1);assert.equal(facts.noButtonName,1);assert.equal(facts.jumps,1);
 assert.equal(facts.filenameAlt,1);
 assert.ok(!JSON.stringify(facts).includes('PRIVATE'));
 const captured=SiteEditingSchema.parse(captureSiteEditing($,url,new Headers()));
 assert.deepEqual(captured.interfaceFacts,facts);
 const rows=factsToActions(facts);
 assert.equal(new Set(rows.map(r=>r.id)).size,20);
 assert.ok(rows.every(r=>r.fact&&r.action));
 assert.equal(rows.filter(r=>r.state==='check').length>5,true);
 assert.deepEqual(interfaceActions({url,industryDecision:undefined,pageEvidence:undefined}),[]);
});
test('absent form samples do not create missing-label errors',()=>{
 const action=factsToActions(captureInterfaceFacts(load('<body><p>안내</p></body>'),url));
 assert.equal(action.find(row=>row.id==='placeholder')?.state,'manual');
});
