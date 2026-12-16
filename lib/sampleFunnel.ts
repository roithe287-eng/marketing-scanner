import type {Sector,ClickPeriod} from './sampleClickStats';

export const funnelSteps=['체험판 방문','실행안 열람','유료 플랜 클릭','요금제 확인','이용 문의 완료'] as const;
export const windowSeconds=30*60;
export type FunnelCounts=Partial<Record<Sector,number[]>>;
export type FunnelSnapshot={
  firstDay:string|null;
  totals:FunnelCounts;
  days:{day:string;counts:FunnelCounts}[];
};

export function funnelSummary(snapshot:FunnelSnapshot,period:ClickPeriod,sector:Sector){
  const records=period==='all'?[snapshot.totals]:snapshot.days.slice(-Number(period)).map(day=>day.counts);
  const counts=funnelSteps.map((_,i)=>records.reduce((n,row)=>n+(row[sector]?.[i]??0),0));
  const rows=funnelSteps.map((name,i)=>{
    const previous=counts[i-1],count=counts[i];
    const lost=i?previous-count:0;
    return {name,count,lost,rate:previous?count/previous:null,lossRate:previous?lost/previous:null,
      share:counts[0]?count/counts[0]:null};
  });
  const largest=Math.max(...rows.map(r=>r.lost));
  const drops=largest?rows.filter(r=>r.lost===largest):[];
  return {rows,visits:counts[0],completed:counts[4],conversion:rows[4].share,drops};
}
