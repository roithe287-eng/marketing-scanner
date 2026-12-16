import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clickCatalog,clickSummary,type ClickSnapshot,type ClickCounts} from '../lib/sampleClickStats';

const code='clinic:description:check',other='food:description:check',seen='clinic:description:seen',source='clinic:source:check';
const data:ClickSnapshot={
  updatedAt:0,firstDay:'2026-10-01',totals:{[code]:9,[other]:3,[seen]:3,[source]:5},
  days:Array.from({length:30},(_,i)=>{
    const counts:ClickCounts={};
    if(i===0)counts[code]=4;
    if(i===23)counts[other]=3;
    if(i===29){counts[code]=2;counts[seen]=3;counts[source]=5;}
    return {day:'2026-11-'+String(i+1).padStart(2,'0'),counts};
  }),
};

test('totals, ties, sector and period use the same scope, with a separate rolling chart',()=>{
  assert.equal(new Set(clickCatalog.map(e=>e.code)).size,clickCatalog.length);
  const week=clickSummary(data,'7','all','topic');
  assert.equal(week.total,13);
  assert.deepEqual(week.days.map(d=>d.value),[3,0,0,0,0,0,10]);
  assert.deepEqual(week.ranked.map(r=>r.rank),[1,1,3]);
  assert.deepEqual(week.ranked.find(r=>r.id==='description:check')?.parts.map(p=>p.count),[3,2]);
  assert.equal(clickSummary(data,'1','all','topic').total,10);
  assert.equal(clickSummary(data,'30','all','topic').total,17);
  assert.equal(clickSummary(data,'7','clinic','topic').total,10);
  assert.deepEqual(clickSummary(data,'all','beauty','item').ranked,[]);
  const all=clickSummary(data,'all','all','item');
  assert.equal(all.total,20);
  assert.equal(all.days.reduce((sum,d)=>sum+d.value,0),17);
  assert.equal(all.ranked[0].title,'소개 문구');
  assert.deepEqual(all.ranked[0].parts.map(p=>p.count),[12,3]);
});
