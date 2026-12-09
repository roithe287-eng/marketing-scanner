import {SEMAS_API,SEMAS_FILE,RESTAURANT_API} from './localDirectoryFields';
import {repairQueries} from './homeRepair';
import {observedArea} from './localArea';
import {placeChannel} from './hospitalPlace';
import type {SiteDiagnostics} from './siteDiagnosticsSchema';
import {placeSector} from './localPlaceCatalog';
import {buildSeasonalPlaceReview} from './seasonalPlaceReview';
import {sameSite} from './siteIdentity';
import {registryCredit,registryRows,type SourceRow} from './localSourceRows';
export {LOCAL_PLACE_TITLE} from './localSourceRows';

export function buildLocalPlaceReview(diagnostics?:SiteDiagnostics|null){
  if(!diagnostics||diagnostics.limited)return;
  const root=diagnostics.pages.find(p=>p.url===diagnostics.targetUrl),evidence=root?.localPlaceEvidence;
  if(!root||!evidence||root.noindex)return;
  const sector=placeSector(evidence.sector),medical=sector.id==='medical';
  const pages=diagnostics.pages.filter(p=>sameSite(p.url,root.url)&&!p.noindex&&p.localPlaceEvidence?.sector===evidence.sector&&(p===root||!evidence.branch||p.localPlaceEvidence.branch===evidence.branch));
  const info=[
    ['offer',medical?'진료 안내':'서비스 안내','제공 항목과 상세 안내를 연결하세요.'],
    ['hours',medical?'진료·접수시간':'운영시간','평일·주말·휴무와 접수 마감 시간을 구분하세요.'],
    ['booking',medical?'진료 예약':'예약·문의','방문자가 예약을 시작할 수 있는 버튼과 연락 방법을 안내하세요.'],
    ['visit','방문·주차','출입구와 주차·대중교통 안내를 한곳에 모으세요.'],
    ['price','비용 안내','금액이 달라지는 조건과 상담이 필요한 항목을 안내하세요.'],
    ['conditions','이용 조건','예약 변경·취소와 방문 전 준비사항을 안내하세요.'],
  ];
  const source=medical?'병원 공식 홈페이지':'업체 홈페이지';
  const checks=info.map(([key,label,action])=>{
    const linked=pages.flatMap(p=>p.localPlaceEvidence?.journeyLinks||[]).find(l=>l.kind===key&&sameSite(l.url,root.url));
    const hit=pages.find(p=>p.localPlaceEvidence?.signals.some(s=>s.key===key));
    return {key,label,action,status:linked||hit?'홈페이지 확인':'수집된 근거 없음',value:linked?'안내 링크 확인':hit?'안내 문구 확인':'수집한 페이지에서 미확인',source,url:linked?.url||hit?.url||root.url};
  });
  const store=!medical&&diagnostics.storeRegistry?.status==='matched'?diagnostics.storeRegistry:undefined;
  const storeCredit=store?{source:'소상공인시장진흥공단 · 상가(상권)정보 · '+(store.period?store.period+' 분기 자료':'실시간 조회'),url:store.period?SEMAS_FILE:SEMAS_API}:undefined;
  const storeRows:SourceRow[]=store&&storeCredit?[
    {label:'업체명',value:store.record.name,...storeCredit},
    ...(store.record.branch?[{label:'지점',value:store.record.branch,...storeCredit}]:[]),
    {label:'업종',value:store.record.category,...storeCredit},
    {label:'사업장 소재지',value:store.record.address,...storeCredit},
  ]:[];
  const permit=evidence.sector==='restaurant'?diagnostics.restaurantRegistry:undefined;
  const permitCredit={source:'행정안전부 · 일반음식점 조회서비스',url:RESTAURANT_API};
  const permitRecord=permit?.status==='matched'?permit.record:undefined;
  const permitRows:SourceRow[]=permitRecord?[
    {label:'인허가 등록 상태',value:permitRecord.status,...permitCredit},
    ...(permitRecord.licensedOn?[{label:'인허가일',value:permitRecord.licensedOn,...permitCredit}]:[]),
    ...(permitRecord.updatedOn?[{label:'자료 갱신일',value:permitRecord.updatedOn,...permitCredit}]:[]),
  ]:[];
  const permitNote=permit?.status==='unavailable'?'행정안전부 일반음식점 자료의 응답을 확인하지 못했습니다.':permit?.status==='unconfirmed'?'상호와 도로명주소로 같은 업소를 특정하지 못했습니다.':'';
  const basic:SourceRow[]=medical?registryRows(diagnostics.hospitalRegistry):storeRows.length?storeRows:permitRecord?[
    {label:'업체명',value:permitRecord.name,...permitCredit},
    {label:'업종',value:'일반음식점',...permitCredit},
    {label:'사업장 소재지',value:permitRecord.address,...permitCredit},
  ]:[
    {label:'업체명',value:evidence.name,source,url:root.url},
    {label:'업종',value:sector.label,source:'마케팅스캐너 · 홈페이지 기반 분류',url:root.url},
    {label:'사업장 소재지',value:evidence.address||'홈페이지에서 미확인',source,url:root.url},
  ];
  const verified=evidence.links.map(l=>placeChannel(l.url,'',true)).filter(l=>l?.kind==='place');
  const links=[...new Set(verified.map(l=>l!.url))];
  const place:SourceRow[]=links.length?links.map((url,i)=>({label:links.length>1?'플레이스 원문 '+(i+1):'플레이스 원문',value:'원문 열기',source:'네이버 플레이스 · 홈페이지에 게시된 링크',url})):
    [{label:'플레이스 원문',value:'홈페이지에서 직접 연결된 장소 링크 미확인',source,url:root.url}];
  const regional=evidence.repair?.areas.length?repairQueries(evidence.repair):[];
  return {evidence,sector,medical,hospitalMatched:diagnostics.hospitalRegistry?.status==='matched',basic,storeCredit,permitRows,permitNote,permitCredit,permitRecord,storeStatus:diagnostics.storeRegistry?.status,credit:registryCredit(diagnostics.hospitalRegistry),checks,place,location:observedArea(evidence.address,evidence.repair?'':evidence.name),page:{url:root.url,title:root.title},regional,
    terms:pages.flatMap(p=>p.localPlaceEvidence!.terms.map(t=>({...t,url:p.url}))).filter((t,i,a)=>a.findIndex(v=>v.term===t.term&&v.group===t.group)===i).slice(0,40),
    seasonal:buildSeasonalPlaceReview(evidence,root.url,diagnostics.observedAt)};
}
export type LocalPlaceReview=NonNullable<ReturnType<typeof buildLocalPlaceReview>>;
