import {load} from 'cheerio';
import {sampleSource} from './sampleReport';
import {scannerSamples,type Sample} from './scannerSamples';
import {profiles} from './sampleProfiles';

export type MarkupChange={target:string; before:string; after:string};
export type MarkupExamples=Record<Sample['id'],MarkupChange[]>;

// Select only the affected elements of the fictional HTML actually inspected.
// No live page, hidden check, contact data or customer report is read here.
export function sampleMarkup(sample:Sample,step:number):MarkupChange {
  const p=profiles[sample.id];
  const selectors=step===0?['main > h1',
    ...(p.missing!=='description'?['title','meta[property="og:title"]']:[]),
    ...(p.missing!=='title'?['meta[name="description"]','meta[property="og:description"]']:[])]
    :step===1?['main > h2 + p','main > img']
    :['main > a',...(p.field==='label'?['label[for="entry"]','input#entry']:p.field==='type'?['form > button']:['section#choose'])];
  function extract(mask:number){
    const $=load(sampleSource(sample,mask).src);
    return selectors.map(selector=>{
      const node=$(selector).first();
      if(!node.length)return '<!-- '+selector+' 없음 -->';
      if(selector==='section#choose')return '<section id="choose">…</section>';
      return $.html(node);
    }).join('\n');
  }
  return {target:selectors.join(' · '),before:extract(0),after:extract(1<<step)};
}

export function publicMarkupExamples():MarkupExamples{
  return Object.fromEntries(scannerSamples.map(s=>[s.id,s.edits.map((_,i)=>sampleMarkup(s,i))])) as MarkupExamples;
}
