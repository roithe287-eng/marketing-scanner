import test from 'node:test';
import assert from 'node:assert/strict';
import {planReply, suggestedPlan, unitCost} from '../lib/planGuide';
import {customerStatus, inStatus, overviewData, visibleInquiries} from '../lib/adminCharts';
import type {ActivitySeries, AdminCustomerActivity, AdminOverview} from '../lib/saas/activityTypes';
import type {Inquiry} from '../lib/saas/types';

test('pricing suggests one published plan covering all requested diagnoses',()=>{
  assert.equal(suggestedPlan(1,false).id,'single');
  assert.equal(suggestedPlan(1,true).id,'single-pdf');
  for(const [count,id] of [[2,'monthly-15'],[15,'monthly-15'],[16,'monthly-30'],
    [30,'monthly-30'],[31,'monthly-100'],[100,'monthly-100'],[101,'volume'],[999999,'volume']] as const){
    for(const pdf of [true,false])assert.equal(suggestedPlan(count,pdf).id,id);
  }
  for(const count of [NaN,Infinity,0,1.5,-1])assert.throws(()=>suggestedPlan(count,false),RangeError);
  assert.equal(unitCost(49000,12),'약 4,083원');
  assert.equal(unitCost(199000,100),'1,990원');
});

test('reply drafts distinguish PDF access and avoid inventing prices for custom plans',()=>{
  assert.match(planReply('single'),/PDF 미포함.*4,900원/);
  assert.match(planReply('single-pdf'),/PDF 포함.*9,900원/);
  assert.match(planReply('monthly-30'),/79,000원.*매월 30회/);
  assert.match(planReply('agency'),/광고 대행/);
  for(const id of ['volume','unknown@example.com',undefined])
    assert.doesNotMatch(planReply(id),/\d+원|unknown|activate|https?:/);
});

function series(n:number):ActivitySeries {
  return {totals:{analyze_success:100*n},daily:Array.from({length:30},(_,i)=>({
    day:'2026-11-'+String(i+1).padStart(2,'0'),counts:{analyze_success:n,pdf_ready:i*n}
  }))};
}
const data:AdminOverview={groups:{owner:series(1),customers:series(3),network:series(2)},
  customers:[],updatedAt:0,accounts:{approved:0,inactive:0,total:0,unactivated:0}};

test('KST series, actor filters and cumulative counters maintain independent scales',()=>{
  const original=JSON.stringify(data);
  const today=overviewData(data,'1','owner','pdf_ready');
  assert.deepEqual(today.days,[{day:'2026-11-30',value:29}]);
  const week=overviewData(data,'7','customers','analyze_success');
  assert.equal(week.stats.analyze_success,21);
  assert.equal(week.days[0].day,'2026-11-24');
  assert.equal(overviewData(data,'30','network','pdf_ready').stats.pdf_ready,870);
  const all=overviewData(data,'all','all','analyze_success');
  assert.equal(all.stats.analyze_success,600);
  assert.equal(all.days.length,30);
  assert.equal(all.days.reduce((sum,d)=>sum+d.value,0),180);
  assert.equal(overviewData(data,'30','all','analyze_failed').days[0].value,0);
  assert.equal(JSON.stringify(data),original);
});

test('expired and suspended accounts never appear in activation queue',()=>{
  const c:AdminCustomerActivity={id:'i',name:'n',email:'e',company:'c',status:'approved',
    activated:false,expiresAt:2000,periods:{1:{},7:{},30:{},all:{}}};
  assert.ok(inStatus(c,'waiting',1000));
  assert.ok(inStatus(c,'approved',1000));
  assert.equal(customerStatus(c,2000),'inactive');
  assert.equal(customerStatus({...c,status:'suspended'},1000),'inactive');
  assert.equal(customerStatus({...c,activated:true},1000),'ready');
});

test('inquiry filtering combines service plan, status and contact search',()=>{
  const item:Inquiry={id:'a',planId:'monthly-30',company:'예시',contact:'123',name:'홍길동',email:'TEST@example.com',
    url:'',message:'',status:'pending',consent:true,createdAt:0,notification:{status:'failed',attempts:1,updatedAt:0}};
  const rows=[item,{...item,id:'b',status:'closed' as const,notification:undefined}];
  assert.deepEqual(visibleInquiries(rows,'pending',' 30회 '),[item]);
  assert.deepEqual(visibleInquiries(rows,'failed','test@'),[item]);
  assert.equal(visibleInquiries(rows,'approved','홍').length,0);
  assert.equal(visibleInquiries(rows,'all','123').length,2);
});
