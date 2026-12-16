import test from 'node:test';
import assert from 'node:assert/strict';
import {industrialProducts} from '../lib/industrialProducts';
import {organizationEvidence} from '../lib/organizationEvidence';
import {reviewIndustry} from '../lib/industryClassifier';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {IndustryDecisionSchema} from '../lib/industryDecisionSchema';
import {companyFor} from '../lib/companyFields';
import type {BusinessDocument} from '../lib/businessContext';

const page=(title:string,lines:string,description='')=>{
  const url='https://example.co.kr/';
  return {url,finalUrl:url,title,bodyText:lines,description,h1:[],h2:[],ctaButtons:[] as string[]};
};
const fixtures=[
 ['chipgear','반도체·디스플레이 장비 제조기업','웨이퍼 검사 장비'],
 ['chipTest','반도체 후공정 전문기업','반도체 테스트 서비스'],
 ['chipPart','반도체 공정용 부품 제조','정밀 세정 및 코팅'],
 ['batteryGear','이차전지 생산 장비 전문기업','전극 믹서와 슬러리 공정'],
 ['batteryMat','양극활물질 제조기업','전지 소재 연구개발'],
 ['valve','반도체용 밸브 제조사','고순도 배관 부품'],
 ['medAI','의료 AI 소프트웨어 개발 전문기업','CT 기반 영상 분석'],
 ['healthIT','병원 정보시스템 개발 기업','전자의무기록 연동'],
 ['homeTech','스마트홈 기기 제조사','세대용 비디오폰과 공동현관 기기'],
 ['contractCare','화장품 ODM 전문기업','제형 연구와 위탁 생산'],
 ['fire','소방 기기 제조사','화재 감지기와 경보 설비'],
 ['traffic','철도 신호 제어 시스템 개발 전문기업','열차 관제'],
 ['dentalGear','치과용 임플란트 제조기업','구강 스캐너와 의료기기'],
] as const;

for(const [key,description,offering] of fixtures)test('제품·공정 근거와 업종 안내 · '+key,()=>{
  const data=page('테스트산업','회사소개\n제품정보\n'+offering,description);
  const result=reviewIndustry(data);
  assert.equal(companyFor(result)?.key,key);
  assert.ok(IndustryDecisionSchema.safeParse(result).success);
  assert.ok(result.evidence.length>=2);
  for(const item of result.evidence){
    assert.equal(item.url,data.url);
    assert.ok([data.title,data.description,...data.bodyText.split('\n')].includes(item.text));
  }
  const purpose=analyzeWebsitePurpose({...data,industryDecision:result});
  assert.equal(purpose.kind,'organization');
  assert.equal(purpose.goal.observed,false);
  assert.ok(purpose.checks.every(x=>x.guide.length>15));
});

test('납품처, 조회 페이지, 기사, 구매 화면과 수집 제한은 기업의 생산 제품을 입증하지 않는다',()=>{
  const base=page('산업정보','회사소개\n제품소개\n이차전지 믹싱 장비\n전극 제조 설비');
  for(const d of [
    {...base,collectionNotice:'수집 제한'},
    {...base,finalUrl:'https://other.co.kr/'},
    {...base,finalUrl:base.url+'news/main'},
    {...base,finalUrl:base.url+'?articleNo=3'},
    {...base,bodyText:'회사소개\n제품소개\n고객사\n반도체 패키징\n웨이퍼 테스트'},
    {...base,bodyText:'약관\n서비스 이용\n주주총회'},
    {...base,bodyText:base.bodyText+'\n장바구니'},
    {...base,bodyText:'회사소개\n제품소개\n반도체\n배터리\n자동차\n기업공시'},
    {...base,description:'이차전지 생산 장비를 제조하지 않습니다.',bodyText:'회사소개\n제품소개'},
    {...base,schemaTypes:['Article']},
  ])assert.equal(industrialProducts(d),undefined);
});
test('공식 소개 자료만 지주회사 근거로 사용하고 원문 주소를 보존한다',()=>{
  const data=page('새봄홀딩스','지속적으로 새로운 산업을 발굴하고 미래 사업을 육성하는 기업입니다.\n더 알아보기');
  const doc:BusinessDocument={source:'merchant_html',url:data.url+'about/overview',title:'회사 개요',
    capturedAt:'2026-12-16T04:00:00.000Z',sections:[{heading:'개요',text:'당사는 그룹의 지주회사로서 계열사 투자 전략과 경영을 총괄합니다.'}]};
  const decision=organizationEvidence({...data,businessDocuments:[doc]});
  assert.equal(companyFor(decision)?.key,'group');
  assert.ok(decision?.evidence.some(x=>x.field==='document'&&x.url===doc.url));
  for(const item of [{...doc,url:'https://other.co.kr/about'},{...doc,url:data.url+'news/about'},{...doc,source:'search_excerpt' as const}]){
    assert.equal(organizationEvidence({...data,businessDocuments:[item]}),undefined);
  }
});
test('그룹 명시와 사업 설명이 있어도 중복 브랜드 주소나 외부 링크를 계열사로 세지 않는다',()=>{
  const data={...page('새봄','지속가능경영\n생활에 필요한 솔루션을 제공합니다.','새봄그룹 공식 사이트입니다.')};
  assert.equal(organizationEvidence({...data,links:['/brands/a','/brands/a?ref=x','https://other.co.kr/brands/b']}),undefined);
  assert.equal(companyFor(organizationEvidence({...data,links:['/brands/a','/brands/b','/brands/c']}))?.key,'group');
});

test('재료 사업을 여러 산업에 공급하는 기업과 지주회사를 구분한다',()=>{
  const d=page('한빛소재','기업소개\n계열회사\n사업영역\n반도체 재료사업\n디스플레이 재료사업\n전자 재료사업\n공시정보\n계열사 및 관계사');
  assert.equal(companyFor(reviewIndustry(d))?.key,'materials');
});
test('전문 배관 제품의 직접 생산 근거가 있으면 반도체 납품처를 우선하지 않는다',()=>{
  const d=page('반도체 부품산업의 역사','사업분야\n제품소개\nDiaphragm Valve\nMetal Seal Fitting\nWeld Fitting\nTube & Pipe Fitting\n고객사\n반도체 패키징');
  assert.equal(companyFor(reviewIndustry(d))?.key,'valve');
});
