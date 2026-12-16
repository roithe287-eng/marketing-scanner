import {scannerSamples,type Sample} from './scannerSamples';
import {profiles} from './sampleProfiles';
import {diagnosisAxes} from './diagnosisVisuals';

export function axisFor(sample:Sample,step?:number) {
  const ratings=profiles[sample.id].ratings;
  const candidates=diagnosisAxes.map((axis,i)=>({i,r:ratings[axis.key]}))
    .filter(({r})=>step===undefined||r[1]===step);
  return candidates.sort((a,b)=>a.r[0]-b.r[0])[0]?.i??0;
}

export function sampleState(sample:Sample,axis=axisFor(sample),mask=0) {
  const step=profiles[sample.id].ratings[diagnosisAxes[axis].key][1];
  return {sample,step,axis,mask};
}

export function parseSampleHash(hash:string){
  const [key,params]=hash.replace(/^#/,'').split('?');
  const sample=scannerSamples.find(s=>key===s.id||s.edits.some((_,i)=>key===s.id+'-'+i));
  if(!sample)return sampleState(scannerSamples[0]);
  const step=key===sample.id?undefined:Number(key.slice(sample.id.length+1));
  const query=new URLSearchParams(params);
  const axis=query.get('axis')||'',mask=query.get('applied')||'';
  const i=/^[0-7]$/.test(axis)?Number(axis):axisFor(sample,step);
  const next=sampleState(sample,i,/^[0-7]$/.test(mask)?Number(mask):0);
  if(step!==undefined&&next.step!==step)return sampleState(sample,axisFor(sample,step),next.mask);
  return next;
}

// Only fixed choices are shareable. Never include drafts, contact details
// or a link to a customer report in the URL.
export function sampleHash(state:ReturnType<typeof sampleState>){
  const {sample,step,axis,mask}=state;
  const q=new URLSearchParams();
  if(axis!==axisFor(sample,step))q.set('axis',String(axis));
  if(mask)q.set('applied',String(mask));
  return '#'+sample.id+'-'+step+(q.toString()?'?'+q:'');
}
