import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pageSignal,signalDecision} from '../lib/pageSignals';

const input={url:'https://example.re.kr/web/user/main.do',title:'메인 | 한국문화정책연구원',
  description:'',h1:['한국문화정책연구원 로고'],bodyText:'관광 연구보고서 · 정보공개'};
const catalog={...input,url:'https://example.com/',title:'문구점',h1:[],
  bodyText:'상품명 : 어른학습지 소비자가 : 9,800원 판매가 : 9,800원 상품명 : 필사노트 판매가 : 7,200원'};

test('a research topic is distinct from a tour operator',()=>{
  const match=pageSignal(input);
  assert.ok(match);
  const decision=signalDecision(match);
  assert.equal(decision.status,'page_type');
  assert.equal(decision.evidence[0].text,input.title);
  assert.equal(pageSignal({...input,url:'https://example.go.kr/',title:'메인 - 국립자연박물관',h1:[],bodyText:''})?.kind,'public_service');
  assert.equal(pageSignal({...input,url:'https://example.or.kr/',title:'한국문화교육진흥원',bodyText:'민간 공모 결과 안내',h1:[]})?.kind,'public_service');
});
test('do not promote a domain, unrelated body mention, store, redirect or subpage to an institution',()=>{
  for(const variation of [{title:'여행사',h1:[]},{url:'https://example.com/'},{bodyText:'여행 안내',h1:[]},
    {productContext:{commerce:true}},{ctaButtons:['구매하기']},{url:'https://example.re.kr/course/123'},
    {url:'https://example.re.kr/?product=17'},{finalUrl:'https://other.re.kr/'},{url:'bad'}]){
    assert.equal(pageSignal({...input,...variation}),undefined);
  }
});
test('catalog rows with independent prices beat incidental education keywords',()=>{
  assert.equal(pageSignal(catalog)?.kind,'commerce');
  for(const bodyText of ['학습지 판매가 : 9,800원','상품명 : 필사노트 소비자가 : 9,800원 판매가 : 9,800원',
    '상품명 : 필사노트 판매가 : 3,000원 상품명 : 필사노트 판매가 : 3,000원 장바구니']){
    assert.equal(pageSignal({...catalog,bodyText}),undefined);
  }
});
test('a coding school must offer instruction to students, not just mention programming',()=>{
  const course={...input,url:'https://example.com/academy',title:'부산코딩스쿨',h1:[],
    description:'진학 준비 학부모 신청 안내 · 교습소',bodyText:'학생 대상 수업'};
  assert.equal(pageSignal(course)?.kind,'education');
  assert.equal(pageSignal({...course,description:'학부모용 프로그램 개발'})?.kind,undefined);
  assert.equal(pageSignal({...course,bodyText:'앱 개발'})?.kind,undefined);
});
