import test from 'node:test';
import assert from 'node:assert/strict';
import {captureTarget,permittedMedia,sameCaptureSite} from '../lib/capturePolicy';
import {interpretSources} from '../lib/naverObservation';
import {reportResult} from '../lib/scanVerification';
import {domesticBusiness} from '../lib/domesticBusiness';

const target='https://www.hyundai-wia.com/';
const answer='현대위아는 등속조인트, 엔진, 사륜구동 시스템과 함께 샤시·액슬·타이어 모듈을 생산합니다.';
const urls=['autopart','auto_cvj_01','auto_engine_04'].map(path=>target+'business/'+path+'.asp');
const selection={answer,urls,opened:true,ready:true,expected:3};
const inspect=(change:Partial<typeof selection>)=>interpretSources({...selection,...change},target,'현대위아');
test('source attestation never treats two initially visible cards as a complete list',()=>{
  assert.equal(inspect({expected:5,urls:urls.slice(0,2)}).state,'incomplete');
  assert.equal(inspect({opened:false}).state,'incomplete');
  assert.equal(inspect({ready:false}).state,'incomplete');
  assert.equal(inspect({answer:'맞춤 정보 확인 중...'}).state,'incomplete');
  assert.equal(inspect({urls:[]}).state,'incomplete');
  assert.equal(inspect({expected:5}).state,'incomplete');
});
test('one attribution per link, no redirect guesses, no sibling seller attribution',()=>{
  const r=inspect({urls:[...urls,urls[0]+'#details',urls[0]+'?utm_source=test']});
  assert.equal(r.state,'cited');assert.equal(r.links.length,3);
  assert.equal(inspect({urls:['https://search.naver.com/link?url='+target],expected:1}).state,'incomplete');
  assert.equal(inspect({urls:['https://external.example/'],expected:1}).state,'mentioned');
  assert.equal(interpretSources({...selection,urls:['https://smartstore.naver.com/sellerB'],expected:1},'https://smartstore.naver.com/sellerA','테스트').state,'absent');
});
test('capture drops tracking data and refuses private or unrelated destinations',()=>{
  assert.equal(captureTarget(target+'business/autopart.asp?utm_source=qa#faq').href,urls[0]);
  for(const path of ['login','account','pay/order','admin','invoice','?token=1','?email=test','%61dmin'])assert.throws(()=>captureTarget(target+path));
  for(const value of ['https://search.naver.com/','http://127.0.0.1/','https://user:pass@a.com','file:///private','https://mktscanner.com/'])assert.throws(()=>captureTarget(value));
  assert.equal(sameCaptureSite(new URL(target),new URL('https://other.example/')),false);
  assert.equal(permittedMedia(new URL('https://notrelated.example/image'),new URL(target)),false);
});
test('admin verification separates explicit restricted responses from unknown and successful responses',()=>{
  const data={kind:'restricted_website',version:1,url:target,reason:'forbidden'};
  assert.equal(reportResult(data,target).status,'limited');
  assert.throws(()=>reportResult(data,'https://other.example/'));
});
test('PCB assembly requires direct production evidence and a corporate anchor',()=>{
  const source={url:'https://example.com/',title:'주신전자',h1:[],description:'개발 설계 및 양산까지 자체 공정을 갖춘 회사SMT  PCB Assy ONE-STOP',bodyText:'회사소개\n사업소개\n제품소개\n고객센터'};
  assert.equal(domesticBusiness(source)?.label,'전자회로·기판 조립');
  for(const description of ['PCB 부품 판매','PCB Assy 생산설비 공급','고객사 자체 생산 SMT PCB Assy','PCB Assy 자체 공정 장비 판매'])assert.notEqual(domesticBusiness({...source,description})?.label,'전자회로·기판 조립');
});
