import test from 'node:test';
import assert from 'node:assert/strict';
import {captureTarget,permittedMedia,sameCaptureSite} from '../lib/capturePolicy';
import {reportResult} from '../lib/scanVerification';
import {domesticBusiness} from '../lib/domesticBusiness';

const target='https://www.hyundai-wia.com/';
test('capture drops tracking data and refuses private or unrelated destinations',()=>{
  assert.equal(captureTarget(target+'business/autopart.asp?utm_source=qa#faq').href,target+'business/autopart.asp');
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
