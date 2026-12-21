'use client';
import {useEffect} from 'react';
import {companyTerms} from '@/lib/reportReadingMap';

// PDF progress can change once per page. Toolbar and navigation text aren't report content.
const excluded='svg,option,textarea,script,style,pre,code,.reader-dock,.report-toolbar,[aria-hidden=true],.report-domain';
function ignored(node:Node){
  const element=node.nodeType===1?node as Element:node.parentElement;
  return !!element?.closest(excluded);
}
export function reportTextChanged(changes:readonly Pick<MutationRecord,'target'>[]){
  return changes.some(({target})=>!ignored(target));
}

function visitText(node:Node,visit:(text:Node)=>void){
  if(node.nodeType===3)return visit(node);
  if(node.nodeType!==1)return;
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
  for(let text=walker.nextNode();text;text=walker.nextNode())visit(text);
}

/** Track text identities so opening a guide never rebuilds unrelated highlights. */
export function watchCompanyNames(root:HTMLElement,terms:string[]){
  const pattern=new RegExp(terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
  const highlight=new Highlight();
  const ranges=new WeakMap<Node,AbstractRange[]>();
  const pending=new Set<Node>();
  let frame:number|undefined;
  const forget=(text:Node)=>{
    const previous=ranges.get(text);
    if(!previous)return;
    for(const range of previous)highlight.delete(range);
    ranges.delete(text);
  };
  const refresh=(text:Node)=>{
    forget(text);
    const value=text.nodeValue;
    if(!value||!terms.some(term=>value.includes(term))||!root.contains(text)||ignored(text))return;
    const matches:AbstractRange[]=[];
    for(const match of value.matchAll(pattern)){
      const start=match.index,end=start+match[0].length;
      const range=new StaticRange({startContainer:text,startOffset:start,endContainer:text,endOffset:end});
      highlight.add(range);
      matches.push(range);
    }
    ranges.set(text,matches);
  };
  const flush=()=>{
    frame=undefined;
    pending.forEach(refresh);
    pending.clear();
  };
  visitText(root,refresh);
  CSS.highlights.set('report-company',highlight);
  const enqueue=(text:Node)=>pending.add(text);
  const observer=new MutationObserver(changes=>{
    for(const change of changes){
      // A removed subtree can be moved into an excluded control or dismantled before the next frame.
      change.removedNodes.forEach(node=>visitText(node,forget));
      if(!reportTextChanged([change]))continue;
      if(change.type==='characterData')enqueue(change.target);
      else change.addedNodes.forEach(node=>visitText(node,enqueue));
    }
    if(pending.size)frame??=requestAnimationFrame(flush);
  });
  observer.observe(root,{subtree:true,childList:true,characterData:true});
  return ()=>{
    observer.disconnect();
    if(frame!==undefined)cancelAnimationFrame(frame);
    pending.clear();
    highlight.clear();
    if(CSS.highlights.get('report-company')===highlight)CSS.highlights.delete('report-company');
  };
}

/** Ranges leave React's text nodes, clipboard content and verbatim quotations intact. */
export default function ReportNameAccent({site,brand,local}:{site?:string;brand?:string;local?:string}) {
  useEffect(()=>{
    const root=document.getElementById('report-area');
    const terms=companyTerms([site,brand,local]);
    if(!root||!terms.length||typeof Highlight==='undefined'||typeof StaticRange==='undefined'||!CSS.highlights)return;
    return watchCompanyNames(root,terms);
  },[site,brand,local]);
  return null;
}
