import {clickCatalog,type Sector,type ClickPeriod} from './sampleClickStats';

export type ActionSeries=[views:number,clicks:number,pricing:number,leads:number];
export type ActionCounts=Record<string,ActionSeries>;
export type ActionSnapshot={
  updatedAt:number;firstDay:string|null;totals:ActionCounts;
  days:{day:string;counts:ActionCounts}[];
};
export type ActionOrder='leads'|'viewRate'|'clickRate'|'views';
export const minViews=30,minLeads=3;

// Use a conservative lower bound to choose what to test, not as a lift estimate.
function lowerBound(n:number,successes:number){
  if(!n||!successes)return 0;
  const p=successes/n,z=1.96;
  return (p+z*z/(2*n)-z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n);
}

const details=new Map(clickCatalog.map(e=>[e.id+':'+e.state,e]));
export function actionSummary(data:ActionSnapshot,period:ClickPeriod,sector:Sector,order:ActionOrder){
  const records=period==='all'?[data.totals]:data.days.slice(-Number(period)).map(d=>d.counts);
  const prefix=sector+':';
  const combined=new Map<string,ActionSeries>();
  for(const counts of records){
    for(const [code,series] of Object.entries(counts)){
      if(!code.startsWith(prefix))continue;
      const id=code.slice(prefix.length);
      const row:ActionSeries=combined.get(id)??[0,0,0,0];
      for(let i=0;i<4;i++)row[i]+=series[i];
      combined.set(id,row);
    }
  }
  const rows=Array.from(combined).flatMap(([id,[views,clicks,pricing,leads]])=>{
    const entry=details.get(id);
    if(!entry||!views)return [];
    return [{id,title:entry.topic,item:entry.title,owner:entry.owner,views,clicks,pricing,leads,
      viewRate:leads/views,clickRate:clicks?leads/clicks:null,score:lowerBound(views,leads)}];
  });
  const qualified=rows.filter(r=>r.views>=minViews);
  const candidates=qualified.length<2?[]:qualified.filter(r=>r.leads>=minLeads)
    .sort((a,b)=>b.score-a.score||b.leads-a.leads||a.title.localeCompare(b.title,'ko'));
  const priority=candidates.filter(row=>row.score===candidates[0].score);
  rows.sort((a,b)=>(b[order]??-1)-(a[order]??-1)||b.leads-a.leads||b.views-a.views||a.title.localeCompare(b.title,'ko'));
  return {rows,priority,comparable:qualified.length,totalLeads:rows.reduce((n,r)=>n+r.leads,0)};
}
