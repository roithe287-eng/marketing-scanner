import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {scannerSamples} from '../lib/scannerSamples';
import {sampleSource} from '../lib/sampleReport';
import {sampleMarkup} from '../lib/sampleMarkup';
import {buildDelivery,deliveryLink,moments,recipients,parseDelivery,type Moment,type Recipient} from '../lib/sampleDelivery';
import {axisFor,parseSampleHash,sampleHash,sampleState} from '../lib/sampleLocation';
import {playbook} from '../lib/samplePlaybook';

const roles=Object.keys(recipients) as Recipient[],modes=Object.keys(moments) as Moment[];
test('18 side-by-side examples show the actual change from each inspected sample',()=>{
  const ids=new Set<string>();
  for(const s of scannerSamples)for(const [i,edit] of s.edits.entries()){
    const diff=sampleMarkup(s,i),plan=playbook[s.id][i];
    const original=load(sampleSource(s,0).src);
    const updated=load(sampleSource(s,1<<i).src);
    const first=diff.target.split(' · ')[0];
    assert.equal(original(first).text(),edit[1]);
    assert.equal(updated(first).text(),edit[2]);
    assert.ok(diff.before.includes(edit[1])&&diff.after.includes(edit[2]));
    assert.notEqual(diff.before,diff.after);
    for(const sel of diff.target.split(' · ')){
      assert.equal(updated(sel).length,1);
      if(sel==='section#choose')continue;
      assert.ok(diff.after.includes(updated.html(updated(sel))));
      if(original(sel).length)assert.ok(diff.before.includes(original.html(original(sel))));
    }
    assert.notDeepEqual(plan.normal,plan.edge);
    assert.ok(plan.before!==plan.after&&plan.situation&&plan.copy&&plan.layout&&plan.data);
    assert.match(plan.event,/^[a-z][a-z_]+$/);
    ids.add(plan.event);
  }
  assert.equal(ids.size,18);
});

test('432 handoffs have distinct recipients, tasks, context, QA checks, prompts and reopenable public links',()=>{
  const links=new Set<string>(),tickets=new Set<string>(),texts=new Set<string>(),prompts=new Set<string>();
  for(const s of scannerSamples)for(let i=0;i<3;i++){
    const diff=sampleMarkup(s,i),plan=playbook[s.id][i];
    const state=sampleState(s,axisFor(s,i),7);
    for(const role of roles)for(const mode of modes){
      const d=buildDelivery(s,i,diff,{role,mode});
      const link=deliveryLink(sampleHash(state),{role,mode});
      assert.deepEqual(parseSampleHash(link),state);
      assert.deepEqual(parseDelivery(link),{role,mode});
      links.add(link);tickets.add(d.full);texts.add(d.short);prompts.add(d.prompt);
      for(const str of [plan.situation,...plan.normal,...plan.edge,'AS-IS','TO-BE',s.edits[i][1],s.edits[i][2],d.ask,d.result])
        assert.ok(d.full.includes(str),[link,str].join(' '));
      for(const msg of [d.full,d.short,d.prompt]){
        assert.match(msg,/가상/);
        assert.ok(msg.includes(recipients[role][0])&&msg.includes(moments[mode]));
        assert.doesNotMatch(msg,/https?:|\/r\//);
      }
      assert.ok(d.short.includes(mode==='issue'?plan.edge[0]:plan.normal[0]));
      assert.ok(d.item.completion.includes(mode==='issue'?plan.edge[0]:plan.normal[0]));
      if(role==='front'||role==='vendor')assert.ok(d.full.includes(diff.before)&&d.full.includes(diff.after));
      if(role==='back')assert.ok(d.full.includes(JSON.stringify(d.contract.alternative)));
      if(role==='tracking')assert.ok(d.full.includes(plan.event)&&d.full.includes(plan.signal));
      if(mode==='issue')assert.match(d.full,/가정한 상황/);
      if(mode==='verify')assert.match(d.full,/정상 미확인 \/ 예외 미확인/);
    }
  }
  for(const set of [links,tickets,texts,prompts])assert.equal(set.size,432);
});

test('free text never enters links, untrusted choices are rejected, and manual checks are explicit',()=>{
  const s=scannerSamples[2],code=sampleMarkup(s,2);
  assert.match(code.before,/<button>일정 확인/);assert.match(code.after,/type="button"/);
  const choice={role:'front',mode:'verify'} as const;
  const privateText='요청 a@example.com 010-1234-9999 /r/secretAbc https://private.invalid/';
  const out=buildDelivery(s,2,code,choice,'<확인> & 일정 '+privateText,privateText,{normal:'통과',edge:'재검토'});
  for(const v of [out.full,out.short,out.prompt]){
    assert.doesNotMatch(v,/9999|example\.com|secretAbc|private\.invalid/);
    assert.match(v,/정상 통과 \/ 예외 재검토/);
  }
  assert.ok(out.markup.includes('&lt;확인&gt; &amp; 일정'));
  assert.doesNotMatch(out.markup,/예약 가능한 날짜 보기/);
  const hash=deliveryLink('#clinic-2?axis=1&applied=4&draft=hidden&role=__proto__',choice);
  assert.equal(hash,'#clinic-2?axis=1&applied=4&role=front&mode=verify');
  for(const bad of ['#clinic-2?role=__proto__','#clinic-2?role=constructor','#clinic-2?role=back&mode=unknown','#clinic-2?role=toString'])
    assert.equal(parseDelivery(bad),null);
  assert.throws(()=>deliveryLink('#private_id',choice));
  const d=buildDelivery(s,2,code,{...choice,mode:'request'},undefined,'',{normal:'통과'});
  assert.doesNotMatch(d.full,/직접 표시한 검수/);
});

test('food subtotal, clinic availability, and drawing size rules agree with the proposals',()=>{
  const requests=scannerSamples.map(s=>buildDelivery(s,2,sampleMarkup(s,2),{role:'back',mode:'issue'}));
  assert.equal(requests[0].contract.accepted.total,18900*2+3000);
  assert.equal(requests[0].contract.alternative.canOrder,false);
  assert.equal(requests[2].contract.accepted.confirmed,false);
  assert.equal(requests[2].contract.alternative.available,false);
  assert.equal(requests[5].contract.alternative.mb,21);
  assert.equal(requests[5].contract.alternative.submitted,false);
});

test('role responsibilities change by phase and vendor QA only asks for deployment evidence',()=>{
  for(const s of scannerSamples)for(let step=0;step<3;step++){
    const code=sampleMarkup(s,step);
    for(const role of roles){
      const outputs=modes.map(mode=>buildDelivery(s,step,code,{role,mode}));
      assert.equal(new Set(outputs.map(d=>d.ask)).size,3);
      assert.ok(outputs.every(d=>d.short.length<d.full.length));
      if(role==='vendor'){
        assert.match(outputs[0].full,/견적에 넣어/);
        assert.doesNotMatch(outputs[2].full,/견적에 넣어|예상 일정/);
        assert.match(outputs[2].full,/원복 절차/);
      }
      if(role==='tracking'){
        for(const d of outputs)assert.ok(d.short.includes(playbook[s.id][step].event));
      }
    }
  }
});
