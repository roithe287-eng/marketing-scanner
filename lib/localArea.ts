import type {LocalPlaceItem} from './localPlaceSchema';

// Compare administrative areas observed on a page. They describe a search scope,
// not a measured distance between the businesses.
export type LocalArea = {area:string; district?:string};
const regions:Record<string,string>={
  서울:'서울',부산:'부산',대구:'대구',인천:'인천',광주:'광주',대전:'대전',울산:'울산',세종:'세종',
  경기:'경기',강원:'강원',충북:'충북',충청북도:'충북',충남:'충남',충청남도:'충남',
  전북:'전북',전라북도:'전북',전남:'전남',전라남도:'전남',경북:'경북',경상북도:'경북',경남:'경남',경상남도:'경남',제주:'제주',
};
const province=new Set(['경기','강원','충북','충남','전북','전남','경북','경남','제주']);
const regionPattern=/(?<![가-힣])(?:충청[남북]도|전라[남북]도|경상[남북]도|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(?:특별자치도|특별자치시|특별시|광역시|도|시)?(?=$|[^가-힣]|본점|지점|점)/gu;
// Standalone branch names are resolved only for unambiguous, supported names.
const branchAreas:Record<string,LocalArea>={
  수원:{area:'경기 수원'},성남:{area:'경기 성남'},고양:{area:'경기 고양'},용인:{area:'경기 용인'},
  창원:{area:'경남 창원'},청주:{area:'충북 청주'},전주:{area:'전북 전주'},천안:{area:'충남 천안'},
  해운대:{area:'부산',district:'해운대구'},강남:{area:'서울',district:'강남구'},서초:{area:'서울',district:'서초구'},
  분당:{area:'경기 성남',district:'분당구'},수성:{area:'대구',district:'수성구'},
};
function parseArea(text:string):LocalArea|undefined {
  const normalized=text.normalize('NFKC').replace(/(?<=[가-힣])(?=(?:서울|부산|대구|인천|광주|대전|울산|세종|제주)(?:본점|지점|점)(?:$|[\s|,]))/gu,' ');
  const matches=[...normalized.matchAll(regionPattern)].filter(match=>
    !(match[0]==='광주시'&&/(?:경기도|경기)\s*$/u.test(normalized.slice(0,match.index))));
  const parents=matches.map(match=>regions[match[0]]||regions[match[0].replace(/특별자치[시도]$|특별시$|광역시$|[시도]$/u,'')]);
  if(!matches.length||!parents[0]||parents.some(parent=>parent!==parents[0])){
    if(matches.length)return;
    const named=normalized.match(/(?:^|\s)([가-힣]{2,7}?)(?:본점|지점|점|시|구)(?=$|[\s|,])/u);
    if(!named)return;
    const city=branchAreas[named[1]];
    if(!city||city.district)return city;
    const rest=normalized.slice(named.index!+named[0].length);
    const district=rest.match(/^\s+([가-힣]{1,8}구)(?=$|[\s,|])/u)?.[1];
    return district?{...city,district}:city;
  }
  const parent=parents[0],match=matches[0];
  // 광주시 without a province is ambiguous. 경기도 광주시 is handled as a city below.
  if(parent==='광주'&&match[0]==='광주시')return;
  if(parent==='경기'&&match[0]==='경기'&&!/^\s+[가-힣]+[시군](?:\s|$)/u.test(normalized.slice(match.index!+match[0].length)))return;
  const tail=normalized.slice(match.index!+match[0].length);
  const city=province.has(parent)?tail.match(/^\s+([가-힣]{1,8})([시군])(?=$|[\s,|])/u):null;
  const area=city?parent+' '+city[1]:parent;
  const rest=city?tail.slice(city[0].length):tail;
  const district=(!province.has(parent)||city)?rest.match(/^\s+([가-힣]{1,8}[구군])(?=$|[\s,|])/u)?.[1]:undefined;
  return district?{area,district}:{area};
}

export function observedArea(address='',name=''):LocalArea|undefined {
  // An explicit address wins over a different location in the title or search tags.
  const [heading,...tags]=name.split(/[|｜]/u);
  const primary=parseArea(address)||parseArea(heading);
  if(primary)return primary;
  // Some titles end with a standalone branch label. Never infer a site from an SEO keyword list.
  const branch=tags.filter(tag=>/^\s*[가-힣]{2,8}(?:\s+[가-힣]{1,8}(?:구|군|시|점))?\s*$/u.test(tag));
  return parseArea(branch.join(' '));
}
export function areaLabel(value:LocalArea|undefined){
  return value?[value.area,value.district].filter(Boolean).join(' '):'';
}
export function areaPriority(own:LocalArea|undefined,other:LocalArea|undefined){
  if(!own?.area||!other?.area)return 0;
  if(own.area!==other.area)return own.area.startsWith(other.area+' ')||other.area.startsWith(own.area+' ')?0:-1;
  return own.district&&own.district===other.district?2:1;
}
export function areaRelation(own:LocalArea,other:LocalArea|undefined){
  const rank=areaPriority(own,other);
  if(rank===2)return '같은 구·군';
  if(rank===1&&own.district)return other?.district?'같은 도시 · 다른 구·군':'같은 지역 · 구·군 미확인';
  return rank===1?'같은 지역':rank===-1?'다른 지역':'지역 미확인';
}

export function withoutAreaPrefix(term:string,location:LocalArea){
  let core=term.trim();
  for(const part of [location.area,...location.area.split(' '),location.district]){
    if(part&&core.startsWith(part+' '))core=core.slice(part.length+1).trim();
  }
  return core||term;
}
export function localSearchTerms(term:string,location:LocalArea){
  const core=withoutAreaPrefix(term,location);
  return [...new Set([areaLabel(location),location.area])].filter(Boolean).map(area=>area+' '+core);
}

export function rankedPlaceItems(items:LocalPlaceItem[],origin:LocalArea|undefined):LocalPlaceItem[]{
  if(!origin)return [...items].sort((a,b)=>Number(b.match==='consistent')-Number(a.match==='consistent'));
  const withArea=items.map(item=>{
    const location=observedArea(item.roadAddress||item.address);
    const rank=areaPriority(origin,location);
    const conflicting=rank===-1||rank===1&&!!origin.district&&!!location?.district&&origin.district!==location.district;
    const reason='홈페이지와 API 주소의 지역이 다름';
    const row=conflicting?{...item,match:'candidate' as const,reasons:[reason,...item.reasons.filter(r=>r!==reason)].slice(0,4)}:item;
    return {row,rank};
  });
  return withArea.sort((a,b)=>Number(b.row.match==='consistent')-Number(a.row.match==='consistent')||b.rank-a.rank).map(entry=>entry.row);
}
