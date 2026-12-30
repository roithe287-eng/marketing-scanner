import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shopFamily} from '../lib/retailFocus';
import {reviewedEdits,editorSources} from '../lib/answerEditor';
import {keywordReview,organicObservation,pageKeywords} from '../lib/queryReview';
const domain='example.co.kr',root='https://'+domain+'/';
const sources=editorSources([{kind:'heading',text:'단풍 원두 블렌드',location:'공식 페이지',id:'p1'}]);
const plan:any={source:'own-page',version:1,mode:'basic',targetUrl:root,observedAt:new Date().toISOString(),scope:'submitted-page',coverage:'partial',observation:'not-measured',notice:'',primaryKeyword:null,questions:[],secondaryKeywords:[],topicScope:'unknown'};
const q=(subject:string,question:string)=>({subject,question,placement:'상품 옵션',action:'산미와 로스팅 정보를 표로 정리하세요.',intent:'choice'});
const value={first:q('원두','원두의 산미는 어떤가요?'),second:q('원두','원두는 어떻게 보관하나요?'),third:q('블렌드','블렌드 구성은 어떻게 되나요?')};
test('서로 다른 AI 문항과 실제 원문에 있는 주제만 채택',()=>{
 const out=reviewedEdits(plan,sources,value,'테스트')!;
 assert.equal(out.mode,'ai-assisted');assert.equal(out.questions.length,3);assert.equal(out.primaryKeyword?.term,'원두');
 assert(out.questions.every(x=>!x.draft&&!x.evidence.length&&x.status==='review'));
 for(const first of [value.second,q('라테','라테는 얼마인가요?'),q('원두','원두 https://test.kr'),q('원두','관련 상품은 어떤가요?')])assert.equal(reviewedEdits(plan,sources,{...value,first},'실패'),null);
});
test('쇼핑몰 제목이 모호해도 유형별 추가 판매 근거가 있어야 함',()=>{
 const prior={sourceUrl:root,status:'review' as const,reason:'insufficient' as const,evidence:[]};
 for(const [bodyText,name] of [['Shop ring\nnecklace\nbracelet\nCart','주얼리'],['인덕션 IH 쿡웨어\n판매가 42,900원','주방·조리도구'],['유기농 아토크림 100ml\n보습\n판매가 59,500원','화장품·보습 관리']]){
  const x=shopFamily({title:'브랜드',bodyText,h1:[]},prior);assert(x.status==='matched'&&x.label===name+' 판매');
  assert.equal(shopFamily({title:'블로그',bodyText,h1:[]},prior),prior);
 }
 assert.equal(shopFamily({title:'불명',bodyText:'피부 보습\n장바구니',h1:[]},prior),prior);
});
test('원문 키워드 분석은 외부 순위로 처리하지 않으며 권한 없이는 외부 요청 차단',async()=>{
 const a=reviewedEdits(plan,sources,value,'검증')!;
 const keys=pageKeywords({title:'원두 상세',description:'원두',h1:[],bodyText:'블렌드'},{answerContentPlan:a});
 assert.deepEqual(keys[0].labels,['제목','설명']);let n=0;
 const record:any={url:root,stages:[null,null,{state:'보류'}]};
 await keywordReview(record,keys,async()=>{n++;throw Error()},{} as NodeJS.ProcessEnv);
 assert.equal(n,0);assert.equal(record.stages[2].state,'보류');assert(record.stages[2].detail.includes('순위'));
});
test('기존 허가된 Naver 자연 결과만 판독하고 광고·도메인 혼동과 만료를 제외',async()=>{
 const id='01234567-0123-0123-0123-0123456789ab',p={se_domain:'naver.com',keyword:'원두',datetime:new Date().toISOString(),items:[{type:'paid',url:root,rank_group:1},{type:'organic',url:'https://notexample.co.kr/',rank_group:1},{type:'organic',url:'https://www.example.co.kr/item',rank_group:2}]};
 const res={status_code:20000,tasks:[{id,status_code:20000,data:{se:'naver',se_type:'organic',device:'desktop'},result:[p]}]};
 assert.equal(organicObservation(res,id,domain,'원두')?.rank,2);
 assert.equal(organicObservation(res,id,domain,'커피'),null);
 const env:any={NAVER_ORGANIC_REPORT_RIGHTS_UNTIL:new Date(Date.now()+90000).toISOString().split('.')[0]+'Z',NAVER_ORGANIC_COMMERCIAL_STORAGE:'approved',NAVER_ORGANIC_SOURCE_RIGHTS:'approved',DATAFORSEO_LOGIN:'dummy',DATAFORSEO_PASSWORD:'dummy',DATAFORSEO_NAVER_TASKS:JSON.stringify({[domain]:{'원두':id}})};
 const record:any={url:root,stages:[null,null,{state:'보류'}]};
 await keywordReview(record,[{term:'원두',labels:['제목']}],async(url,opt)=>{assert.equal(opt?.method,'GET');assert.equal(url,'https://api.dataforseo.com/v3/serp/naver/organic/task_get/regular/'+id);return Response.json(res)},env);
 assert.equal(record.stages[2].state,'성공');assert(record.stages[2].result.includes('2위'));
 p.datetime='2020-01-01T00:00:00Z';assert.equal(organicObservation(res,id,domain,'원두'),null);
});
import {fillSubjectSlots,groundedFormat,retryTerms} from '../lib/answerEditor';
test('재요청도 검증된 원문 어휘 안에서 AI 질문만 채택',()=>{
 const choices=retryTerms(sources);
 const valid={...value,first:q('원두','주제어는 산미가 강한가요?')};
 assert(choices.includes('원두')&&groundedFormat(choices).safeParse(valid).success);
 const x=fillSubjectSlots(valid,choices);
 assert.equal(reviewedEdits(plan,sources,x,'검증')?.questions[0].question,'원두는 산미가 강한가요?');
 assert.equal(fillSubjectSlots({...value,first:q('수입라테','주제어는 얼마인가요?')},choices),null);
 assert.equal(fillSubjectSlots({...value,first:q('원두','주제어 주제어 가격은?')},choices),null);
 assert.equal(reviewedEdits(plan,sources,fillSubjectSlots({...value,second:valid.first,first:valid.first},choices),'검증'),null);
 for(const [text,term] of [['음원 마스터링 스튜디오','마스터링'],['ASMR 오디오툰','오디오툰'],['고체 실내 탈취제','탈취제'],['스마트 모자관리기','모자관리기']]){
   assert(retryTerms([{...sources[0],text}]).includes(term));
 }
});
