import {profiles,type SampleId} from './sampleProfiles';
import {scannerSamples} from './scannerSamples';
import {preview,publicKeys,sampleClickCode} from './sampleCheckPreview';

type Item=ReturnType<typeof publicKeys>[number];
export type Sector=SampleId|'all';
export type GroupBy='topic'|'item';
export type ClickPeriod='1'|'7'|'30'|'all';
export type ClickCounts=Record<string,number>;
export type ClickSnapshot={
  updatedAt:number;firstDay:string|null;totals:ClickCounts;
  days:{day:string;counts:ClickCounts}[];
};
export const clickSectors=scannerSamples.map(({id,sector})=>({id,sector}));
const titles:Record<Item,string>={
  title:'검색 제목',description:'소개 문구',images:'이미지 설명',industry:'제공 업무',labels:'버튼 문구',
  completion:'완료 확인',space:'이미지 공간 확보',source:'화면별 이미지',screen:'기기 너비 적용',
  sequence:'제목 단계',destination:'비어 있는 목적지',anchor:'페이지 안 이동',placeholder:'입력 후 남는 설명',
  submit:'의도치 않은 제출','share-desc':'공유 설명','share-image':'공유 이미지 주소',
};

// Only accept actions actually displayed across the eight variants of each sample.
// The public report tests compare this list with the generated observations.
function possibleStates(site:SampleId,id:Item):('seen'|'manual'|'check')[]{
  const p=profiles[site];
  if(id==='completion')return ['manual'];
  if(id==='share-image')return ['check'];
  if(['industry','sequence','screen','destination'].includes(id)
    ||(id==='title'&&p.missing==='description')
    ||((id==='description'||id==='share-desc')&&p.missing==='title')
    ||(id==='images'&&p.media!=='alt')||(id==='labels'&&site!=='food'))return ['seen'];
  return ['check','seen'];
}

export const clickCatalog=clickSectors.flatMap(({id:site,sector})=>
  publicKeys(profiles[site]).flatMap(id=>possibleStates(site,id).map(state=>{
    const [,topic,owner]=preview({id,state},profiles[site]);
    return {code:sampleClickCode(site,{id,state}),site,sector,id,state,topic,owner,title:titles[id]};
  })));

type Part={name:string;count:number};
type RankRow={id:string;title:string;detail:string;count:number;rank:number;parts:Part[]};
const byCount=(a:Part,b:Part)=>b.count-a.count||a.name.localeCompare(b.name,'ko');
export function clickSummary(data:ClickSnapshot,period:ClickPeriod,sector:Sector,group:GroupBy){
  const entries=clickCatalog.filter(e=>sector==='all'||e.site===sector);
  const recent=period==='all'?data.days:data.days.slice(-Number(period));
  const days=recent.map(({day,counts})=>({day,value:entries.reduce((sum,e)=>sum+(counts[e.code]||0),0)}));
  const rows=new Map<string,RankRow>();
  let total=0;
  for(const e of entries){
    const count=period==='all'?(data.totals[e.code]||0):recent.reduce((sum,d)=>sum+(d.counts[e.code]||0),0);
    if(!count)continue;
    total+=count;
    const isTopic=group==='topic';
    const id=isTopic?e.id+':'+e.state:e.id;
    const row:RankRow=rows.get(id)??{id,title:isTopic?e.topic:e.title,detail:isTopic?e.title+' · '+e.owner:'',rank:0,count:0,parts:[]};
    row.count+=count;
    const name=isTopic?e.sector:e.topic;
    const part=row.parts.find(p=>p.name===name);
    if(part)part.count+=count;
    else row.parts.push({name,count});
    rows.set(id,row);
  }
  const ranked=[...rows.values()].sort((a,b)=>b.count-a.count||a.title.localeCompare(b.title,'ko'));
  ranked.forEach((row,i)=>{
    row.rank=i&&ranked[i-1].count===row.count?ranked[i-1].rank:i+1;
    row.parts.sort(byCount);
  });
  return {total,days,ranked};
}
