import assert from 'node:assert/strict';
import {test,type TestContext} from 'node:test';
import {watchCompanyNames} from '../components/report/ReportNameAccent';

class Part {
  children=new Set<Part>();
  parentElement?:Part;
  reads=0;
  constructor(public value:string,parent?:Part,readonly nodeType=3){this.move(parent);}
  get nodeValue(){this.reads++;return this.value;}
  move(parent?:Part){
    this.parentElement?.children.delete(this);
    this.parentElement=parent;
    parent?.children.add(this);
  }
  closest(selector:string):Part|undefined{
    return selector.split(',').includes(this.value)?this:this.parentElement?.closest(selector);
  }
  contains(node?:Part):boolean{return !!node&&(node===this||this.contains(node.parentElement));}
  *texts():Generator<Part>{
    if(this.nodeType===3)yield this;
    else for(const child of this.children)yield* child.texts();
  }
}

function report(t:TestContext){
  const root=new Part('article',undefined,1);
  const highlights=new Map<string,Set<StaticRangeInit>>();
  const frames=new Map<number,FrameRequestCallback>();
  let next=0,notify:((records:unknown[])=>void)|undefined;
  const mocks={
    NodeFilter:{SHOW_TEXT:4},
    document:{createTreeWalker(node:Part){
      const texts=node.texts();
      return {nextNode:()=>texts.next().value};
    }},
    CSS:{highlights},Highlight:Set,
    StaticRange:class {constructor(init:StaticRangeInit){Object.assign(this,init);}},
    MutationObserver:class {
      constructor(callback:typeof notify){notify=callback;}
      observe(){}
      disconnect(){notify=undefined;}
    },
    requestAnimationFrame:(fn:FrameRequestCallback)=>{frames.set(next,fn);return next++;},
    cancelAnimationFrame:(id:number)=>frames.delete(id),
  };
  for(const [name,value] of Object.entries(mocks)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else Reflect.deleteProperty(globalThis,name);});
  }
  const start=()=>watchCompanyNames(root as unknown as HTMLElement,['서울 예시병원','예시병원','A+B']);
  const changed=(target:Part,addedNodes:Part[]=[],removedNodes:Part[]=[])=>{
    notify?.([{type:target.nodeType===3?'characterData':'childList',target,addedNodes,removedNodes}]);
  };
  const flush=()=>{for(const [id,fn] of [...frames]){frames.delete(id);fn(0);}};
  return {root,highlights,start,changed,flush,frames};
}

test('edits refresh only the changed report text once per frame, skipping controls and code',t=>{
  const {root,highlights,start,changed,flush,frames}=report(t);
  const stable=Array.from({length:1000},()=>new Part('예시병원',root));
  const ignored=['.report-toolbar','.reader-dock','.report-domain','code','pre','svg','[aria-hidden=true]']
    .map(selector=>new Part('예시병원',new Part(selector,root,1)));
  const text=new Part('수정 전',root);
  const stop=start();
  const marks=highlights.get('report-company')!;
  assert.equal(marks.size,stable.length);
  const first=[...marks][0];
  ignored.forEach(node=>changed(node));
  assert.equal(frames.size,0);
  text.value='서울 예시병원 A+B';
  for(let i=0;i<100;i++)changed(text);
  assert.equal(frames.size,1);
  flush();
  assert.equal(text.reads,2);
  assert.ok(stable.every(node=>node.reads===1));
  assert.equal([...marks][0],first);
  assert.deepEqual([...marks].slice(stable.length).map(r=>[r.startOffset,r.endOffset]),[[0,7],[8,11]]);
  text.value='이름 없음';changed(text);flush();
  assert.equal(marks.size,stable.length);
  stop();
});

test('moving, replacing and removing nodes leaves no stale ranges or queued updates after teardown',t=>{
  const {root,highlights,start,changed,flush,frames}=report(t);
  const controls=new Part('.reader-dock',root,1);
  const stop=start();
  const marks=highlights.get('report-company')!;
  const group=new Part('section',root,1);
  const text=new Part('예시병원 예시병원',group);
  changed(root,[group]);changed(text);flush();
  assert.equal(marks.size,2);
  group.move(controls);changed(root,[],[group]);changed(controls,[group]);flush();
  assert.equal(marks.size,0);
  group.move(root);changed(controls,[],[group]);changed(root,[group]);flush();
  assert.equal(marks.size,2);
  const replacement=new Part('A+B',group);
  text.move();changed(group,[replacement],[text]);flush();
  assert.equal(marks.size,1);
  assert.equal([...marks][0].startContainer as unknown,replacement);
  changed(replacement);group.move();changed(root,[],[group]);flush();
  assert.equal(marks.size,0);
  group.move(root);changed(root,[group]);flush();
  assert.equal(marks.size,1);
  changed(replacement);stop();changed(replacement);
  assert.equal(frames.size,0);
  assert.equal(marks.size,0);
  assert.equal(highlights.has('report-company'),false);
});
