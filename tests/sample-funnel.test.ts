import assert from 'node:assert/strict';
import {test} from 'node:test';
import {funnelSummary,type FunnelSnapshot} from '../lib/sampleFunnel';

const stats:FunnelSnapshot={
  firstDay:'2026-11-01',totals:{all:[100,63,30,20,4]},
  days:Array.from({length:30},(_,i)=>({
    day:'2026-11-'+String(i+1).padStart(2,'0'),
    counts:i===29?{all:[10,7,4,4,2],clinic:[3,2,1,0,0]}:i===23?{all:[12,8,3,2,1]}:{},
  })),
};

test('the funnel uses the preceding stage for step rates and visits for overall conversion',()=>{
  const view=funnelSummary(stats,'1','all');
  assert.equal(view.conversion,0.2);
  assert.deepEqual(view.rows.map(r=>r.rate),[null,0.7,4/7,1,0.5]);
  assert.deepEqual(view.rows.map(r=>r.lossRate),[null,0.3,3/7,0,0.5]);
  assert.deepEqual(view.drops.map(r=>r.name),['실행안 열람','유료 플랜 클릭']);
  assert.equal(funnelSummary(stats,'7','all').conversion,3/22);
  assert.equal(funnelSummary(stats,'all','all').conversion,0.04);
  assert.equal(funnelSummary(stats,'1','clinic').rows[4].rate,null);
  assert.equal(funnelSummary(stats,'30','beauty').conversion,null);
  assert.equal(funnelSummary(stats,'1','clinic').conversion,0);
});
