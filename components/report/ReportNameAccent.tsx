'use client';
import {useEffect} from 'react';
import {companyTerms} from '@/lib/reportReadingMap';

/** Ranges leave React's text nodes, clipboard content and verbatim quotations intact. */
export default function ReportNameAccent({site,brand,local}:{site?:string;brand?:string;local?:string}) {
  useEffect(()=>{
    const root=document.getElementById('report-area');
    const terms=companyTerms([site,brand,local]);
    if(!root||!terms.length||typeof Highlight==='undefined'||!CSS.highlights)return;
    const pattern=new RegExp(terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
    const highlight=new Highlight();
    const refresh=()=>{
      frame=0;
      highlight.clear();
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        const value=node.nodeValue;
        if(!value||!terms.some(t=>value.includes(t))||node.parentElement?.closest('svg,option,textarea,script,style,pre,code,.reader-dock,[aria-hidden=true],.report-domain'))continue;
        for(const match of value.matchAll(pattern)){
          const range=new Range();
          range.setStart(node,match.index);
          range.setEnd(node,match.index+match[0].length);
          highlight.add(range);
        }
      }
    };
    let frame=0;
    refresh();
    CSS.highlights.set('report-company',highlight);
    const observer=new MutationObserver(changes=>{
      if(!frame&&changes.some(c=>!(c.target instanceof Element?c.target:c.target.parentElement)?.closest('.reader-dock')))frame=requestAnimationFrame(refresh);
    });
    observer.observe(root,{subtree:true,childList:true,characterData:true});
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);CSS.highlights.delete('report-company');};
  },[site,brand,local]);
  return null;
}
