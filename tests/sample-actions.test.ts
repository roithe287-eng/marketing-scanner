import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actionSummary,type ActionCounts,type ActionSnapshot} from '../lib/sampleActions';

const a='all:description:check',b='all:source:check',c='all:description:seen';
function data(totals:ActionCounts):ActionSnapshot{
  return {totals,updatedAt:1,firstDay:'2026-12-01',days:Array.from({length:10},(_,i):ActionSnapshot['days'][number]=>({
    day:'2026-12-'+String(i+1).padStart(2,'0'),counts:i===9?{[a]:[20,5,4,2],'clinic:description:check':[15,4,3,1]}:
      i===3?{[a]:[10,2,1,1],[b]:[100,40,30,8]}:{[c]:[1,0,0,0]},
  }))};
}
test('action breakdown separates visits that viewed vs clicked, and keeps periods and sectors independent',()=>{
  const d=data({[a]:[300,90,55,27]});
  const today=actionSummary(d,'1','all','leads');
  assert.equal(today.totalLeads,2);
  assert.equal(today.rows[0].viewRate,0.1);
  assert.equal(today.rows[0].clickRate,0.4);
  assert.equal(actionSummary(d,'7','all','leads').totalLeads,11);
  assert.equal(actionSummary(d,'1','clinic','views').totalLeads,1);
  assert.equal(actionSummary(d,'30','beauty','leads').rows.length,0);
  assert.equal(actionSummary(d,'all','all','leads').totalLeads,27);
  const week=actionSummary(d,'7','all','clickRate').rows;
  assert.deepEqual(week.map(r=>r.id),['description:check','source:check','description:seen']);
  assert.equal(week[2].clickRate,null);
  assert.notEqual(week[0].title,week[2].title);
});
test('recommendations need a comparison, suppress tiny samples, and keep ties independent of display sort',()=>{
  const select=(values:ActionCounts)=>actionSummary(data(values),'all','all','viewRate').priority.map(r=>r.id);
  assert.deepEqual(select({[a]:[40,15,8,4]}),[]);
  assert.deepEqual(select({[a]:[40,15,8,2],[b]:[62,10,4,1]}),[]);
  const counts:ActionCounts={[a]:[30,10,7,3],[b]:[300,80,58,24],[c]:[1,1,1,1]};
  assert.deepEqual(select(counts),['source:check']);
  assert.equal(actionSummary(data(counts),'all','all','viewRate').rows[0].id,'description:seen');
  assert.equal(actionSummary(data(counts),'all','all','leads').rows[0].id,'source:check');
  assert.deepEqual(select({[a]:[30,7,5,3],[b]:[30,8,7,3]}).sort(),['description:check','source:check']);
});
