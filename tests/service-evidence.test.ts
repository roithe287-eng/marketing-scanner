import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {serviceDecision} from '../lib/serviceEvidence';
import {reviewIndustry} from '../lib/industryClassifier';
import {captureBusinessLinks} from '../lib/businessResearch';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {MarketingReportSchema} from '../lib/reportSchema';
import ReportIndustryEvidence from '../components/report/ReportIndustryEvidence';
import {fixture} from './fixtures/report';

const url='https://service.example/';
const input={url,finalUrl:url,h1:[],h2:[],description:'',bodyText:'',title:'봄날'};
const capturedAt='2026-12-15T00:00:00Z';
const examples=[
  ['샘 건축연구소','','작업\n#건축사사무소샘건축연구소 #주택설계','건축설계·건축사사무소'],
  ['다정 심리상담센터','심리검사와 아동상담을 제공합니다.','','심리상담 서비스'],
  ['마당','','토탈 케어 서비스\n강아지 호텔\n애견미용\n데이케어','반려견 돌봄·위탁 서비스'],
  ['새길 기업 통역·번역','국제회의 현장 통역과 동시통역을 맡습니다.','','통역·번역 서비스'],
  ['냉동창고 시공','현장 실측 후 냉동기를 설치합니다.','','냉동·저온저장 설비 시공'],
  ['영상 제작 전문 스튜디오','드론 촬영부터 모션그래픽까지 담당합니다.','','영상 제작'],
  ['공유오피스','독립실과 회의실을 둘러보세요.','','공유오피스·사무실 임대'],
  ['사진·영상 스튜디오','프로필 촬영과 보정 컷을 선택하세요.','','사진·영상 촬영 스튜디오'],
];
for(const [title,description,bodyText,label] of examples)test('independent source evidence and saved report · '+label,()=>{
  const data={...input,title,description,bodyText,ctaButtons:['문의하기']};
  const industryDecision=reviewIndustry(data);
  assert.equal(industryDecision.status,'matched');
  assert.equal(industryDecision.label,label);
  assert.ok(industryDecision.evidence.length>=2);
  assert.ok(industryDecision.evidence.every(e=>e.url===url&&[title,description,bodyText].some(t=>t.includes(e.text))));
  const purpose=analyzeWebsitePurpose({...data,industryDecision});
  assert.equal(purpose.kind,'service');assert.equal(purpose.goal.key,'contact');
  assert.equal(purpose.checks.length,5);
  const saved=MarketingReportSchema.parse({...fixture,url,sitePurpose:undefined,siteDiagnostics:undefined,industryDecision:{status:'review',reason:'insufficient',sourceUrl:url,evidence:[]},
    pageEvidence:{...data,version:1,requestedUrl:url,capturedAt,bodyTruncated:false}});
  const view=reconcileStoredIndustry(saved);
  assert.deepEqual(view.industryDecision,industryDecision);
  assert.equal(view.sitePurpose?.label,label);
  assert.equal(view.overallScore,saved.overallScore);
  assert.equal(view.pageEvidence,saved.pageEvidence);
  assert.equal(view.sitePurpose?.capturedAt,capturedAt);
  assert.equal(view,reconcileStoredIndustry(view));
  MarketingReportSchema.parse(view);
  const rendered=renderToStaticMarkup(createElement(ReportIndustryEvidence,{report:view}));
  assert.ok(rendered.includes(label));assert.doesNotMatch(rendered,/업종 확인 필요|업종 직접 선택/);
});

test('navigation links are eligible for collection but are not a provider claim',()=>{
  const links=captureBusinessLinks('<a href="/intro">소개</a><a href="/work">사업영역</a><a href="/login">회사 소개</a><a href="https://other.example/page">센터 안내</a>',url);
  assert.deepEqual(links,[url+'intro',url+'work']);
  const page={...input,title:'한글 번역회사'};
  const doc={url:url+'work',title:'서비스 상세',source:'merchant_html' as const,capturedAt,sections:[{heading:'통역 지원',text:'동시통역과 문서 번역을 제공합니다.'}]};
  assert.equal(serviceDecision(page),undefined);
  assert.equal(serviceDecision({...page,businessDocuments:[doc]})?.status,'matched');
  for(const other of [{...doc,source:'search_excerpt' as const},{...doc,url:'https://example.net/intro'},{...doc,url:url+'portfolio'},{...doc,sections:[{heading:'고객사 사례',text:doc.sections[0].text}]}]){
    assert.equal(serviceDecision({...page,businessDocuments:[other]}),undefined);
  }
  assert.equal(serviceDecision({...page,url:url+'a',finalUrl:url+'a',businessDocuments:[doc]}),undefined);
});
test('no guessing from a domain, search tags, redirects, editorials, repetition, negative claims or client work',()=>{
  const title='건축설계 전문 회사';
  for(const sample of [
    {...input,title,description:title},{...input,title,bodyText:'주택 설계를 제공하지 않습니다.'},
    {...input,title,bodyText:'고객사\n주택 설계 전문 업체입니다.'},
    {...input,title,bodyText:'위치 안내\n포트폴리오\n건축 설계 사례입니다.'},
    {...input,title,bodyText:'주택 설계',collectionNotice:'수집 제한'},
    {...input,title,bodyText:'주택 설계',finalUrl:'https://other.example/'},
    {...input,title,bodyText:'주택 설계',url:url+'blog/guide',finalUrl:url+'blog/guide'},
    {...input,title:'건축연구소',bodyText:'#다른건축사사무소 #건축설계'},
    {...input,title:'영상제작 학원',description:'촬영과 편집, 모션그래픽'},
    {...input,description:'강아지 호텔, 반려견 미용, 유치원'},
    {...input,title:'통번역 회사를 위한 광고 대행',description:'국제회의, 순차통역'},
  ])assert.equal(serviceDecision(sample),undefined);
});
test('thin pages allow an explicit checklist selection without a fabricated match',()=>{
  const industryDecision=reviewIndustry(input);
  assert.equal(industryDecision.status,'review');
  const html=renderToStaticMarkup(createElement(ReportIndustryEvidence,{report:{...fixture,url,industryDecision}}));
  assert.match(html,/업종별 점검 기준 선택/);assert.match(html,/심리상담 서비스/);
  assert.doesNotMatch(html,/업종 판단 근거 보기/);
});
