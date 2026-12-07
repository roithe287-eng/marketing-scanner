import {areaLabel, observedArea, type LocalArea} from './localArea';
import type {LocalPlaceEvidence} from './localPlaceSchema';

const trades: [string, RegExp][] = [
  ['누수탐지', /누수\s*(?:탐지(?!기)|검사|진단)/u],
  ['누수 수리', /누수\s*(?:수리|보수|공사)/u],
  ['하수구 막힘', /(?:하수구|배수구|하수관)\s*(?:막힘|뚫음|뚫기|뚫어)/u],
  ['싱크대 막힘', /싱크대\s*(?:막힘|뚫음|뚫기|뚫어)/u],
  ['변기 막힘', /변기\s*(?:막힘|뚫음|뚫기|뚫어)/u],
  ['배관 고압세척', /(?:하수관|하수구|배관)\s*고압\s*세척|고압\s*세척(?=\s*(?:출장|전문\s*배관))/u],
  ['배관 청소', /(?:하수관|하수구|배관)\s*(?:세척|청소)/u],
  ['배관 수리', /(?:수도관|배관)\s*(?:수리|보수)/u],
  ['배관 교체', /(?:수도관|배관)\s*교체/u],
  ['수도설비', /수도\s*(?:설비|공사)/u],
  ['옥상 방수', /옥상\s*(?:우레탄\s*)?방수/u],
  ['외벽 방수', /외벽\s*방수/u],
  ['욕실 방수', /(?:욕실|화장실)\s*방수/u],
  ['방수공사', /방수\s*(?:공사|시공|보수)/u],
  ['보일러 수리', /보일러\s*(?:배관\s*)?(?:수리|보수)/u],
  ['보일러 설치', /보일러\s*설치/u],
  ['보일러 교체', /보일러\s*교체/u],
];

const productOrOther = /(?:탐지기|측정기|누수\s*(?:탐지|감지)\s*(?:기기|장비|센서)|방수\s*(?:자재|용품|제품)).{0,20}(?:판매|렌탈|대여|유통|제조|쇼핑)|(?:쇼핑몰|교육과정|수강생|장비\s*판매|시공\s*사례집|셀프\s*(?:수리|시공))/u;
const excluded = /(?:출장|출동|방문|접수|시공|작업|서비스)?\s*(?:불가|제외|미제공|미취급|하지\s*않|하지\s*못)|(?:안\s*(?:갑니다|합니다|됩니다)|고객\s*후기|시공\s*사례|협력사|타\s*업체)/u;
export function repairServices(text:string):string[] {
  const clauses=text.split(/[\n|.!?。]+/u).filter(part=>!excluded.test(part)&&!productOrOther.test(part));
  const found=new Set<string>();
  for(const part of clauses){
    const matches=trades.map(([label,pattern])=>({label,index:part.search(pattern)})).filter(m=>m.index>=0);
    for(const match of matches.sort((a,b)=>a.index-b.index))found.add(match.label);
  }
  return [...found];
}

const cities:Record<string,string>={
  경기:'수원 성남 고양 용인 부천 안산 안양 남양주 화성 평택 의정부 파주 시흥 김포 광명 하남 군포 오산 이천 안성 구리 포천 의왕 양주 여주 동두천 과천 가평 양평 연천',
  강원:'춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 고성 양양',
  충북:'청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양',
  충남:'천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안',
  전북:'전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안',
  전남:'목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안',
  경북:'포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉',
  경남:'창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 고성 남해 하동 산청 함양 거창 합천',
  제주:'서귀포',
};
const metroDistricts:Record<string,string>={
  서울:'종로 중 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포 양천 강서 구로 금천 영등포 동작 관악 서초 강남 송파 강동',
  부산:'중 서 동 영도 부산진 동래 남 북 해운대 사하 금정 강서 연제 수영 사상 기장군',
  대구:'중 동 서 남 북 수성 달서 달성군 군위군', 인천:'연수 남동 부평 계양 서 강화군 옹진군 미추홀 제물포 영종 검단',
  광주:'동 서 남 북 광산', 대전:'동 중 서 유성 대덕', 울산:'중 남 동 북 울주군',
  '경기 성남':'분당 수정 중원','경기 수원':'장안 권선 팔달 영통','경기 고양':'덕양 일산동 일산서',
  '경기 용인':'처인 기흥 수지','경기 안양':'만안 동안','경기 안산':'상록 단원','경기 부천':'원미 소사 오정',
  '경남 창원':'의창 성산 마산합포 마산회원 진해','충남 천안':'동남 서북','충북 청주':'상당 서원 흥덕 청원','전북 전주':'완산 덕진',
};
const named=new Map<string,LocalArea|null>();
function addName(name:string,area:LocalArea){named.set(name,named.has(name)?null:area);}
for(const [province,list] of Object.entries(cities))for(const city of list.split(' '))addName(city,{area:province+' '+city});
for(const [area,list] of Object.entries(metroDistricts))for(const name of list.split(' ')){
  const district=name.endsWith('군')?name:name+'구';
  addName(district,{area,district});
  if(name.length>=2&&!name.endsWith('군'))addName(name,{area,district});
}
const namedPattern=new RegExp('(?<![가-힣])('+[...named.keys()].sort((a,b)=>b.length-a.length).join('|')+')(?:시|군)?(?=$|[^가-힣]|에서|전역|일대|출장|출동)','gu');
const boundaries=/(누수|하수구|배수구|싱크대|변기|수도설비|배관|옥상|외벽|욕실|방수공사|보일러|전역|전지역|일대|에서|출장|출동)/gu;
function parsePart(raw:string,parent?:LocalArea):LocalArea|undefined{
  const spaced=raw.normalize('NFKC').replace(boundaries,' $1').replace(/하수구|배수구/gu,' ').trim();
  const text=spaced.replace(/(?<![가-힣])(서울|부산|대구|인천|광주|대전|울산)(?:특별시|광역시|시)?([가-힣]{1,7}[구군])(?=\s|$)/gu,
    (token,city:string,district:string)=>named.has(token)?token:city+' '+district);
  if(!text)return;
  const parsed=observedArea('',text),first=parsed?{...parsed}:undefined;
  const match=[...text.matchAll(namedPattern)][0];
  const alias=match&&named.get(match[1]);
  if(first?.district&&metroDistricts[first.area]&&!metroDistricts[first.area].split(' ').some(d=>first.district===d||first.district===d+'구'))delete first.district;
  if(first){
    if(!first.district&&alias?.area===first.area&&alias.district)return alias;
    if(!first.district&&alias?.area.startsWith(first.area+' '))return alias;
    return first;
  }
  if(parent&&match&&metroDistricts[parent.area]?.split(' ').some(d=>match[1]===d||match[1]===d+'구'))
    return {area:parent.area,district:match[1].replace(/구$/u,'')+(match[1].endsWith('군')?'':'구')};
  return alias||undefined;
}
export type RepairContext=NonNullable<LocalPlaceEvidence['repair']>;
type AreaSource=RepairContext['areas'][number]['source'];
function readAreas(values:string[],source:AreaSource){
  const result:RepairContext['areas']=[];
  for(const value of values){
    let parent:LocalArea|undefined;
    // Preserve a province/city pair; split independent cities and sibling districts.
    const separated=value.replace(/(\S+[구군])\s+(?=[가-힣]{1,6}(?:구|군)(?:\s|$))/gu,'$1, ')
      .replace(/(서울|부산|대구|인천|광주|대전|울산|세종)(?:광역시|특별시)?\s+(?=(?:서울|부산|대구|인천|광주|대전|울산|세종)(?:광역시|시)?(?:\s|$))/gu,'$1, ');
    for(const part of separated.split(/[,，、·ㆍ/|]|\s+및\s+/u)){
      const area=parsePart(part,parent);
      if(!area)continue;
      parent=area;
      const words=part.normalize('NFKC').replace(boundaries,' $1');
      // Only retain a locality immediately following an identified district.
      const town=area.district?words.match(new RegExp(area.district+'\\s+([가-힣]{1,8}(?:제?\\d{1,2})?[동읍면])(?=$|[^가-힣]|에서|전역)','u'))?.[1]:undefined;
      const entry={...area,...(town&&!/^(?:출동|활동|작동|자동|공동|이동|방문하면)$/u.test(town)?{town}:{}),source};
      if(!result.some(item=>repairAreaLabel(item)===repairAreaLabel(entry)))result.push(entry);
    }
  }
  return result;
}
function schemaNames(value:unknown):string[]{
  if(Array.isArray(value))return value.slice(0,24).flatMap(item=>Array.isArray(item)?[]:schemaNames(item));
  if(typeof value==='string')return [value.slice(0,200)];
  if(value&&typeof value==='object'&&'name' in value&&typeof value.name==='string')return [value.name.slice(0,200)];
  return [];
}
export function captureRepairContext(input:{headings:string[];description:string;lines:string[];served?:unknown;address:string;detailPage?:boolean}):RepairContext|undefined{
  const {headings,description,lines}=input;
  const offers=lines.filter(line=>/^(?:주요\s*(?:작업|서비스)|제공\s*서비스|전문\s*분야)\s*[:：]/u.test(line));
  const leading=headings.map(t=>t.split(/[|｜]/u)[0]);
  const primary=leading.some(t=>repairServices(t).length)?leading:headings.flatMap(t=>t.split(/[|｜]/u).slice(0,3));
  const titleServices=repairServices(primary.join('\n'));
  const services=titleServices.length?titleServices:repairServices([description,...offers].join('\n'));
  if(!services.length)return;
  const primaryAreas=readAreas(primary.filter(t=>repairServices(t).length),'페이지 제목');
  const structured=readAreas(schemaNames(input.served),'구조화 데이터');
  const declarations=[description,...lines].filter(t=>t.length<=220&&!excluded.test(t)).flatMap(line=>{
    const label=line.match(/(?:출장|출동|서비스)\s*(?:가능\s*)?(?:지역|권역|범위)\s*[:：]\s*(.+)/u);
    const mentioned=repairServices(line);
    if(mentioned.length&&!mentioned.some(s=>services.includes(s)))return [];
    const jobs=mentioned.filter(s=>services.includes(s));
    const result=(text:string)=>readAreas([text],'출장 안내').map(area=>jobs.length?{...area,services:jobs}:area);
    if(label)return result(label[1]);
    return /(?:출장|출동)\s*(?:가능|합니다|전문)|(?:전역|전지역|일대)\s*(?:에\s*)?(?:출장|출동)/u.test(line)?result(line):[];
  });
  const declared=declarations;
  // A district-specific landing page can also contain nationwide footer/navigation data.
  // Keep its geography; refine a city heading only with matching declared districts.
  const explicit=[...structured,...declared];
  const useHeading=primaryAreas.length&&(input.detailPage||!explicit.length);
  const relevant=useHeading?primaryAreas.flatMap(p=>{
    const details=p.district?[]:explicit.filter(a=>a.area===p.area&&a.district);
    return details.length?details:[p];
  }):explicit;
  const unique=new Map<string,RepairContext['areas'][number]>();
  for(const area of relevant.length?relevant:readAreas([input.address],'사업장 주소')){
    const key=repairAreaLabel(area),previous=unique.get(key);
    if(!previous)unique.set(key,area);
    else if(previous.services)previous.services=area.services?[...new Set([...previous.services,...area.services])]:undefined;
  }
  const areas=[...unique.values()].slice(0,6);
  return {services:services.slice(0,8),areas};
}
export function repairAreaLabel(area:LocalArea&{town?:string}){return [areaLabel(area),area.town].filter(Boolean).join(' ');}
export function repairSearchAreas(repair:RepairContext,term:string){
  const services=repairServices(term);
  return repair.areas.filter(a=>!a.services||services.some(s=>a.services!.includes(s)));
}
export function repairQueries(repair:RepairContext){
  if(!repair.areas.length)return repair.services.slice(0,5);
  const queries=new Set<string>();
  for(const service of repair.services)for(const area of repairSearchAreas(repair,service))queries.add(repairAreaLabel(area)+' '+service);
  const [service]=repair.services,area=repairSearchAreas(repair,service)[0];
  if(area?.town)queries.add(areaLabel(area)+' '+service);
  if(area?.district)queries.add(area.area+' '+service);
  return [...queries].slice(0,5);
}
