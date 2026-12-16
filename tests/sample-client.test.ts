import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';

// Check runtime imports before bundling. Removing unused functions is not
// sufficient when public and report pages share a production JS chunk.
test('the sample editor can load without client-side diagnosis instructions',()=>{
  const load=createRequire(import.meta.url);
  const entry=load.resolve('../app/sample/SampleExperience.tsx');
  load(entry);
  const modules=new Set<string>();
  function visit(mod:NodeModule){
    if(modules.has(mod.filename))return;
    modules.add(mod.filename);
    mod.children.forEach(visit);
  }
  visit(load.cache[entry]!);
  assert.ok(modules.has(load.resolve('../lib/briefText.ts')));
  for(const key of ['sampleReport','pageActions','interfaceActions','scannerBrief']){
    assert.ok(!modules.has(load.resolve('../lib/'+key+'.ts')),key+' must stay out of the sample client');
  }
});
