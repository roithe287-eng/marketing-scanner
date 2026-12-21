import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {REPORT_CHAPTERS,ReportChapter,setGroupedOpen,watchDisclosures} from '../components/report/ReportChapter';

test('each chapter announces its own expansion state and the corresponding reading area',()=>{
  for(const [id,title] of REPORT_CHAPTERS){
    const $=load(renderToStaticMarkup(createElement(ReportChapter,{id,title,number:'01',note:'',children:title})));
    const toggle=$('.chapter-expand');
    assert.equal(toggle.attr('aria-expanded'),'false');
    assert.equal(toggle.attr('aria-controls'),'chapter-content-'+id);
    assert.equal($('#'+toggle.attr('aria-controls')).text(),title);
  }
});

test('grouped expansion and restoration skip visit tracking without swallowing the next manual opening',t=>{
  class Fold {open=false;}
  const frames=new Map<number,FrameRequestCallback>();
  let next=0;
  const clock={
    HTMLDetailsElement:Fold,
    requestAnimationFrame:(fn:FrameRequestCallback)=>{frames.set(next,fn);return next++;},
    cancelAnimationFrame:(id:number)=>{frames.delete(id);},
  };
  for(const [name,value] of Object.entries(clock)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else Reflect.deleteProperty(globalThis,name);});
  }
  const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn(0);}};
  const listeners=new Set<EventListener>();
  const scope={
    addEventListener:(_:string,fn:EventListener)=>listeners.add(fn),
    removeEventListener:(_:string,fn:EventListener)=>listeners.delete(fn),
  } as unknown as HTMLElement;
  const emit=(target:HTMLDetailsElement)=>listeners.forEach(fn=>fn({target} as unknown as Event));
  const visits:HTMLDetailsElement[]=[],batches:number[]=[];
  const stopMap=watchDisclosures(scope,'reader-open',changes=>visits.push(...changes));
  const stopTools=watchDisclosures(scope,'all',changes=>batches.push(changes.size));
  const folds=Array.from({length:150},()=>new Fold() as HTMLDetailsElement);
  for(const fold of folds){setGroupedOpen(fold,true);emit(fold);}
  assert.equal(frames.size,1);
  flush();
  assert.deepEqual(batches,[150]);
  assert.equal(visits.length,0);
  const [first,second]=folds;
  first.open=false;emit(first);
  first.open=true;emit(first);
  second.open=false;emit(second);
  setGroupedOpen(second,true);emit(second);
  flush();
  assert.deepEqual(visits,[first]);
  assert.deepEqual(batches,[150,2]);
  first.open=false;emit(first);
  first.open=true;emit(first);
  first.open=false;emit(first);
  flush();
  assert.equal(visits.length,1);
  first.open=true;emit(first);
  assert.equal(frames.size,2);
  stopMap();stopTools();
  assert.equal(listeners.size,0);
  assert.equal(frames.size,0);
});
