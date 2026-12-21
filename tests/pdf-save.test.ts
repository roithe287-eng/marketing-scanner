import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestPdfActivity, savePdfFile, type SavePicker } from '../lib/savePdfFile';
const blob=new Blob(['test pdf'],{type:'application/pdf'});
test('save completion is recorded only after the stream is closed, with picker opened before network await',async()=>{
  const calls:string[]=[];
  const picker:SavePicker=async()=>{calls.push('picker');return {createWritable:async()=>({write:async()=>{calls.push('write');},close:async()=>{calls.push('close');},abort:async()=>{calls.push('abort');}})};};
  const result=await savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>assert.fail('no fallback'),record:async phase=>{calls.push(phase);}});
  assert.equal(result,'saved');assert.deepEqual(calls,['picker','save_started','write','close','saved']);
});
test('picker cancellation and file-write errors never report a successful save',async()=>{
  for(const mode of ['cancel','write','close']){
    const phases:string[]=[];let aborted=false;
    const picker:SavePicker=async()=>{
      if(mode==='cancel')throw new DOMException('cancel','AbortError');
      return {createWritable:async()=>({write:async()=>{if(mode==='write')throw Error('disk');},close:async()=>{throw Error('close failed');},abort:async()=>{aborted=true;}})};
    };
    const run=savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>{},record:async phase=>{phases.push(phase);}});
    if(mode==='cancel')assert.equal(await run,'cancelled');else{await assert.rejects(run);assert.equal(aborted,true);}
    assert.deepEqual(phases,['save_started',mode==='cancel'?'save_cancelled':'save_failed']);
  }
});
test('unsupported browsers report download handoff without claiming a completed save',async()=>{
  const calls:string[]=[];
  assert.equal(await savePdfFile({blob,filename:'report.pdf',handoff:()=>{calls.push('handoff');},record:async phase=>{calls.push(phase);}}),'requested');
  assert.deepEqual(calls,['handoff','save']);
});
test('a telemetry failure after writing does not mislabel the successful file as failed',async()=>{
  const phases:string[]=[];
  const picker:SavePicker=async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{},abort:async()=>assert.fail('already saved')})});
  await assert.rejects(()=>savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>{},record:async phase=>{phases.push(phase);if(phase==='saved')throw Error('network');}}),/파일은 저장됐지만/);
  assert.deepEqual(phases,['save_started','saved']);
});

test('a stalled activity request cannot prevent the user-selected file from being written', async () => {
  const calls:string[]=[];
  const start=Promise.withResolvers<void>();
  const closed=Promise.withResolvers<void>();
  const picker:SavePicker=async()=>({createWritable:async()=>({
    write:async data=>{assert.equal(data,blob);calls.push('write');},
    close:async()=>{calls.push('close');closed.resolve();},
    abort:async()=>assert.fail('already saved'),
  })});
  const save=savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>assert.fail('duplicate handoff'),
    record:async phase=>{calls.push(phase);if(phase==='save_started')await start.promise;}});
  await closed.promise;
  assert.deepEqual(calls,['save_started','write','close']);
  start.resolve();
  assert.equal(await save,'saved');
  assert.deepEqual(calls,['save_started','write','close','saved']);
});

test('failed start receipt does not discard an authorized PDF or send a successful receipt out of order',async()=>{
  const calls:string[]=[];
  const picker:SavePicker=async()=>({createWritable:async()=>({
    write:async()=>{calls.push('write');},close:async()=>{calls.push('close');},abort:async()=>assert.fail('already saved'),
  })});
  await assert.rejects(savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>assert.fail('duplicate handoff'),
    record:async phase=>{calls.push(phase);throw Error('ticket expired');}}),/파일은 저장됐지만/);
  assert.deepEqual(calls,['save_started','write','close']);
});

test('an aborted write is a failed save, not a picker cancellation, even when final telemetry fails',async()=>{
  const calls:string[]=[];
  const picker:SavePicker=async()=>({createWritable:async()=>({
    write:async()=>{throw new DOMException('write interrupted','AbortError');},
    close:async()=>assert.fail('cannot close'),abort:async()=>{calls.push('abort');},
  })});
  await assert.rejects(savePdfFile({blob,filename:'report.pdf',picker,handoff:()=>assert.fail('duplicate handoff'),
    record:async phase=>{calls.push(phase);if(phase==='save_failed')throw Error('network');}}),/저장하지 못했습니다/);
  assert.deepEqual(calls,['save_started','abort','save_failed']);
});

test('a browser picker policy failure offers the explicit browser alternative without a duplicate download',async()=>{
  const calls:string[]=[];
  await assert.rejects(savePdfFile({blob,filename:'report.pdf',picker:()=>{throw new DOMException('blocked','SecurityError');},
    handoff:()=>assert.fail('requires a separate click'),record:async phase=>{calls.push(phase);}}),/브라우저로 다운로드/);
  assert.deepEqual(calls,['save_started','save_failed']);
});

test('a transient network error retries the exact PDF event once and never retries permission denial',async t=>{
  const body={action:'pdf_event',eventId:'receipt',phase:'save'};
  const attempts:string[]=[];
  const fetchMock=t.mock.method(globalThis,'fetch',async (_input:unknown, init?:RequestInit)=>{
    attempts.push(String(init?.body));
    if(attempts.length===1)throw new TypeError('connection lost');
    return Response.json({ok:true});
  });
  await requestPdfActivity(body);
  assert.deepEqual(attempts,[JSON.stringify(body),JSON.stringify(body)]);
  fetchMock.mock.mockImplementation(async()=>Response.json({message:'이용 권한 없음'},{status:403}));
  await assert.rejects(requestPdfActivity(body),/이용 권한 없음/);
  assert.equal(fetchMock.mock.callCount(),3);
});
