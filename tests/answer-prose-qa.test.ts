import test from 'node:test';
import assert from 'node:assert/strict';
import {answerMentionsBrand,brandMentioned,aggregateCitation} from '../lib/citationMeasurement';
import {retailItems} from '../lib/retailOffer';
import {competitionMismatch,type CompetitionScope} from '../lib/competitionScope';
import {measurementBrand} from '../lib/reviewDefaults';
import {briefCounts,type BriefingTrial} from '../lib/naverBriefingReview';
import {unrelatedPageReason} from '../lib/competitorRoles';
import {citationFallbackQuestions} from '../lib/analyzeCitation';
import type {ExtractedWebsiteData} from '../lib/extractWebsite';
import {reviewIndustry} from '../lib/industryClassifier';
import {serviceReviewReport} from './fixtures/service-review-report';
import {applyActionableGuides,actionableGuide} from '../lib/actionableGuides';

test('a named answer and a domain-targeted question are different observations',()=>{
  const url='https://www.ybmedu.com/',label='YBM어학원 토익 실제문제로 수업중';
  assert.equal(measurementBrand(url,label,'',''),'YBM어학원');
  assert.equal(brandMentioned('www.ybmedu.com에서 문의하려면?',label,url),true);
  assert.equal(answerMentionsBrand('YBM 어학원에서는 반을 선택할 수 있습니다.',label,url),true);
  assert.equal(answerMentionsBrand('다른YBM어학원 홈페이지',label,url),false);
  assert.equal(answerMentionsBrand('참고 [www.ybmedu.com](https://www.ybmedu.com/YBM어학원)',label,url),false);
  assert.equal(answerMentionsBrand('[YBM어학원](https://www.ybmedu.com/)',label,url),true);
  assert.equal(answerMentionsBrand('공식 페이지 (maxpeed.co.kr).','맥스피드','https://maxpeed.co.kr/'),false);
  assert.equal(answerMentionsBrand('이메일 info@maxpeed.co.kr','maxpeed','https://maxpeed.co.kr/'),false);
});
test('operator translations are scoped to the official host, not to product titles or references',()=>{
  const url='https://leeungnomuseum.or.kr/';
  assert.equal(answerMentionsBrand('이응노미술관에서','LEEUNGNO MUSEUM',url),true);
  assert.equal(answerMentionsBrand('이응노미술관에서','LEEUNGNO MUSEUM','https://example.org/'),false);
  assert.equal(answerMentionsBrand('재단에 문의 (leeungnomuseum.or.kr)','LEEUNGNO MUSEUM',url),false);
  assert.equal(answerMentionsBrand('달력스티커 세트','달력스티커 세트','https://www.10x10.co.kr/'),false);
  assert.equal(answerMentionsBrand('텐바이텐에서','달력스티커 세트','https://www.10x10.co.kr/'),true);
});
test('failed, missing, duplicate, unconfirmed and zero denominators stay separate',()=>{
  const base={engine:'chatgpt',question:'가격 조건',questionType:'service',status:'ok',cited:false,brandMentioned:true} as const;
  const failed={...base,question:'실패',status:'timeout'} as const;
  assert.equal(aggregateCitation([failed]).mentionRate,null);
  assert.equal(aggregateCitation([base,base]).mentionRate,null);
  assert.equal(aggregateCitation([base,failed,{...base,question:'배송',brandMentioned:false}]).mentionRate,50);
  const shown:BriefingTrial={display:'shown',brand:'yes',source:'no',at:''};
  assert.deepEqual(briefCounts([shown,{...shown,display:'failed'},{...shown,display:'absent'}]),
    {shown:1,brand:'1 / 1회',source:'0 / 1회',failed:1,absent:1});
  assert.equal(briefCounts([{...shown,brand:'unknown'}]).brand,'미확인');
});
test('press coverage and award profiles are not comparable first-party offers',()=>{
  const news={domain:'example.org',link:'https://example.org/magazine_culture/769',title:'미술관, 신기술 도입 > 문화일반 - 문화예술신문'};
  const award={domain:'example.com',link:'https://example.com/products/114/details?tab=awards',title:'세럼 수상내역 | 화장품 앱'};
  assert.match(unrelatedPageReason(news,'미술관')||'',/언론 기사/);
  assert.equal(unrelatedPageReason(news,'미술관',true),undefined);
  assert.match(unrelatedPageReason(award,'세럼')||'',/수상 이력/);
  assert.equal(unrelatedPageReason({...award,link:'https://example.com/products/114',title:'수상 세럼 30ml 공식몰'},'세럼'),undefined);
});
test('action guide uses observed subject without changing saved page headings',()=>{
  const page={h1:['{#item}','쇼핑 카테고리','카테고리'],title:'원목 쟁반',description:'',ctaButtons:[]};
  const item={id:'title',status:'warning'} as const;
  assert.match(actionableGuide(item,page)||'',/「원목 쟁반」/);
  assert.match(actionableGuide(item,page,undefined,'원목 트레이')||'',/「원목 트레이」/);
  assert.equal(page.h1[0],'{#item}');
});

test('archived SEO summary, title and H1 guides share the target subject without changing evidence',()=>{
  const fixture=serviceReviewReport();
  const subject='기업구조변경 · 경영권 분쟁';
  const page={...fixture.pageEvidence!,finalUrl:fixture.url,h1:['다른 사건의 승소 사례'],title:'업무 분야',description:'',ctaButtons:[]};
  const items=['title','h1'].map(id=>({id,status:'warning' as const}));
  const checklist=items.map(item=>({category:'seo' as const,label:item.id,currentValue:'',diagnosis:'',...item,guide:actionableGuide(item,page)!}));
  const report={...fixture,pageEvidence:page,sitePurpose:fixture.sitePurpose,
    answerContentPlan:{...fixture.answerContentPlan!,primaryKeyword:{...fixture.answerContentPlan?.primaryKeyword!,term:subject}},
    checklist,evidenceReview:{...fixture.evidenceReview!,axes:[{key:'seo',label:'SEO',status:'review' as const,
      evidence:page.h1[0],nextStep:checklist.map(item=>item.guide).join(' ')}]}};
  const revised=applyActionableGuides(report);
  assert.equal(revised.evidenceReview!.axes[0].nextStep,revised.checklist!.map(item=>item.guide).join(' '));
  assert.ok(revised.evidenceReview!.axes[0].nextStep.includes(subject));
  assert.equal(revised.evidenceReview!.axes[0].evidence,page.h1[0]);
  assert.ok(report.evidenceReview.axes[0].nextStep.includes(page.h1[0]));
});

test('exhibition questions distinguish listening to a tour from applying for a job',()=>{
  const url='https://art.example.org/';
  const site={url,finalUrl:url,title:'Museum of Natural History',bodyText:'Special Exhibition\nAdmission Fees',description:'',h1:[],h2:[],ctaButtons:[]};
  const industryDecision=reviewIndustry(site);
  const input:Partial<ExtractedWebsiteData>={...site,industryDecision};
  const rows=citationFallbackQuestions(input as ExtractedWebsiteData,'가상미술관');
  assert.equal(rows.length,5);
  assert.match(rows[2].question,/관람객.*작품 해설을 들으려면/);
  for(const row of rows.slice(1))assert.doesNotMatch(row.question,/가상미술관|모집|채용|재단|art\.example/);
});

test('calendar stickers do not match diaries or desk calendars just because both are stationery',()=>{
  const url='https://example.org/p';
  const stationery=(title:string):CompetitionScope=>({version:1,sourceUrl:url,profile:'commerce',kind:'commerce',label:'상품 판매',
    area:'',destinations:[],nationwide:false,specialties:['도서·문구'],retailItems:retailItems(title,[],url)});
  const target=stationery('[날짜형] 2027 달력스티커 세트');
  assert.deepEqual(target.retailItems,['달력스티커']);
  assert.ok(competitionMismatch(target,stationery('2027년도 다이어리 2면 1주')));
  assert.ok(competitionMismatch(target,stationery('2027 탁상 달력')));
  assert.equal(competitionMismatch(target,stationery('다이어리용 캘린더 스티커')),undefined);
  assert.equal(competitionMismatch(target,stationery('달력 스티커 세트')),undefined);
});
