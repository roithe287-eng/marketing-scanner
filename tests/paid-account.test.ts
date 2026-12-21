import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {AccountContent} from '../components/access/AccountView';
import {readAccess, watchAccountReturn, type AccessState} from '../components/access/useAccess';

Object.assign(globalThis,{React});
const account: NonNullable<AccessState['account']> = {
  id:'customer', email:'customer@example.test', name:'테스트 고객', company:'',
  status:'approved', role:'customer', plan:'monthly', paid:true, monthlyLimit:15,
  features:{reports:true, competitor:true, deepdive:true},
  createdAt:Date.now(), expiresAt:Date.now()+86400000, version:1,
};
const render = (data:AccessState) => load(renderToStaticMarkup(React.createElement(AccountContent,{access:data})));

test('account parsing retains the server payment flag and shows monthly balances by action', async t=>{
  const payload={kind:'account',account,usage:{analyze:6,competitor:2,deepdive:3},reports:[]};
  t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    assert.equal(url,'/api/access?reports=1');
    assert.equal(init.cache,'no-store');
    return Response.json(payload);
  });
  const data=await readAccess(true,new AbortController().signal);
  assert.equal(data.account?.paid,true);
  const $=render(data);
  assert.match($('.access-monthly-status').text(),/월 이용권유료 결제 확인보관·공유 가능/);
  assert.deepEqual($('.access-remaining').toArray().map(e=>$(e).text()),['남은 횟수 9회','남은 횟수 13회','남은 횟수 72회']);
  assert.equal($('.access-usage article').first().find('p').text(),'6 / 15회');
  assert.equal($('[href="/manage"]').length,0);
});

test('approval alone is not payment and unavailable actions have no remaining quota',()=>{
  for(const paid of [false,undefined]) {
    const $=render({kind:'account',account:{...account,paid,features:{reports:false,competitor:false,deepdive:false}},usage:{analyze:18}});
    assert.match($('.access-monthly-status').text(),/결제 확인 정보 없음보관·공유 미승인/);
    assert.equal($('.access-remaining').text(),'남은 횟수 0회');
    assert.doesNotMatch($('.access-reports').text(),/결과 화면에서 보고서를 보관하세요/);
  }
  assert.match(render({kind:'account',account})('.access-remaining').first().text(),/사용량 확인 필요/);
  assert.equal(render({kind:'account',account,usage:{}})('.access-remaining').first().text(),'남은 횟수 15회');
});

test('administrators, internal networks and one-time plans retain their own usage wording',()=>{
  const admin=render({kind:'account',admin:true,account:{...account,role:'admin'}});
  assert.equal(admin('.access-remaining,.access-monthly-status').length,0);
  assert.match(admin('.access-usage').text(),/제한 없음/);
  for(const plan of ['single','single-pdf'] as const) {
    const $=render({kind:'account',account:{...account,plan},usage:{analyze:1}});
    assert.equal($('.access-remaining,.access-monthly-status').length,0);
    assert.match($('.access-usage').text(),/사용 완료/);
  }
  assert.equal(render({kind:'internal'})('.access-monthly-status,.access-remaining').length,0);
});

test('account refresh on mobile return and back navigation runs once per frame and stops on unmount',t=>{
  const frames=new Map<number,FrameRequestCallback>();
  const screen=Object.assign(new EventTarget(), {
    requestAnimationFrame(cb:FrameRequestCallback){frames.set(1,cb);return 1;},
    cancelAnimationFrame(frame:number){frames.delete(frame);},
  });
  const page=Object.assign(new EventTarget(),{visibilityState:'hidden'});
  Object.assign(globalThis,{window:screen,document:page});
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'document');});
  let reads=0;
  const unmount=watchAccountReturn(()=>{reads++;});
  const paint=()=>{const cb=frames.get(1);frames.clear();cb?.(1);};
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size,0);
  page.visibilityState='visible';
  screen.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:false}));
  assert.equal(frames.size,0);
  page.dispatchEvent(new Event('visibilitychange'));
  screen.dispatchEvent(new Event('focus'));
  paint();
  assert.equal(reads,1);
  screen.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
  paint();
  assert.equal(reads,2);
  screen.dispatchEvent(new Event('focus'));
  unmount();
  page.dispatchEvent(new Event('visibilitychange'));
  screen.dispatchEvent(new Event('focus'));
  paint();
  assert.equal(reads,2);
});

test('a metered internal review seat is explicitly separate from paid revenue',()=>{
  const $=render({kind:'account',account:{...account,internalReview:true,paid:false,monthlyLimit:6},usage:{analyze:1}});
  assert.match($('.access-monthly-status').text(),/본사 검증용 · 실결제 없음/);
  assert.doesNotMatch($('.access-monthly-status').text(),/유료 결제 확인/);
  assert.equal($('.access-remaining').first().text(),'남은 횟수 5회');
});
