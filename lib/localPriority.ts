import {buildLocalPlaceReview,type LocalPlaceReview} from './localPlaceReview';
import {buildHospitalPlaceReview,type HospitalPlaceReview} from './hospitalPlace';
import {koreanParticle} from './koreanParticle';
import {placeSector} from './localPlaceCatalog';
import {areaLabel,observedArea} from './localArea';
import {repairAreaLabel} from './homeRepair';
import {sameSite} from './siteIdentity';
import {excerptLocation,evidenceExcerpt} from './sourceLocation';
import {isSecondarySection} from './websiteIdentity';
import type {MarketingReport} from './reportSchema';
import type {DiagnosticPage} from './siteDiagnosticsSchema';
import type {ReportBlock} from './reportDocument';

export const LOCAL_PRIORITY_TITLE='플레이스 점검 전, 홈페이지 보완 순서';
type Reference={label:string;url:string;quote?:string};
type Finding={title:string;summary:string;level:'먼저 수정'|'우선 확인'|'운영 점검';observed:string;action:string;refs:Reference[]};
type PagePlan={basis:string;query:string;title:string;content:string};
type Brief={name:string;url:string;lead:string;findings:Finding[];plans:PagePlan[]};
const path=(url:string)=>new URL(url).pathname;
const pageRef=(url:string):Reference=>({label:path(url)==='/'?'홈페이지':path(url),url});

function planPages(local:LocalPlaceReview|undefined,clinic:HospitalPlaceReview|undefined):PagePlan[]{
  const sector=local?.sector||placeSector('medical');
  const repair=local?.evidence.repair;
  if(sector.id==='home_service'&&!repair){
    const name=local!.evidence.name,region=areaLabel(local!.location);
    return [{basis:region?'소재지 기준 · 출장권역 확인':'출장 지역 확인 후 제안',query:(region||'[확인한 지역]')+' '+name,title:name+' | 출장 가능 지역·견적 절차',content:'사업장 주소와 실제 출장권역을 구분하고, 출장비와 견적에 필요한 정보, 지역 내 작업 사례를 안내하세요.'}];
  }
  if(repair){
    const plans:PagePlan[]=repair.areas.slice(0,3).map(a=>{
      const service=(a.services||repair.services)[0],region=repairAreaLabel(a);
      const query=region+' '+service;
      const address=a.source==='사업장 주소',unconfirmed=a.source==='페이지 제목';
      return {basis:address?'사업장 소재지':unconfirmed?'제목에 나온 지역 · 출장 범위 확인':a.source+'에서 확인',
        query,title:query+' | '+(address?'상담·출장 절차':'출장 범위·현장 사례'),
        content:address?'실제 사업장 주소, 상담 연락처, 출장 가능 범위를 구분해 안내하세요.':unconfirmed?'실제 출장 여부를 먼저 확인하고, 가능한 동네와 완료 사례를 정리하세요.':'출장 가능한 동네, 현장별 비용 기준, 해당 지역의 실제 작업 사례를 담으세요.'};
    });
    if(!repair.areas.some(a=>a.source==='출장 안내'||a.source==='구조화 데이터')&&plans.length<3)plans.push({basis:'출장 실적 확인 후 제안',query:'[실제 출장 지역] '+repair.services[0],title:'[지역] '+repair.services[0]+' | 출장비·작업 사례',content:'작업 기록에서 지역을 확인한 뒤 출장비 조건, 작업 전후 사진과 문의 방법을 담으세요.'});
    return plans;
  }
  const addr=local?.evidence.address||clinic?.profile.address||'';
  const region=areaLabel(observedArea(addr))||areaLabel(local?.location);
  const name=local?.evidence.name||clinic?.profile.name||'';
  const category=sector.identity.exec(name+' '+(local?.page.title||clinic?.page.title||''))?.[0];
  const subject=category||name;
  const first:PagePlan={basis:region?(addr?'사업장 주소 기준':'업체명에서 확인 · 주소 대조'):'주소 확인 후 제안',
    query:(region||'[확인한 지역]')+' '+subject,title:[region||'[지역]',name].join(' ')+' | '+sector.fields[0].split('·')[0]+' 안내',
    content:koreanParticle(sector.fields.slice(0,2).join(', '),'object')+' 먼저 안내하고 '+(local?.evidence.franchise?'해당 지점의 주소와 이용 경로를 연결하세요.':'주소와 방문·문의 경로를 연결하세요.')};
  if(!addr)return [first];
  return [first,{basis:'기존 지점 페이지의 방문 안내',query:name+' 오시는 길',title:name+' | 위치·방문 안내',
    content:'실제 주소와 출입구를 보여주고 대중교통·주차 조건, 방문 전 연락할 방법을 함께 안내하세요.'}];
}

export function buildLocalPriority(report:MarketingReport,local=buildLocalPlaceReview(report.siteDiagnostics),clinic=buildHospitalPlaceReview(report.siteDiagnostics)):Brief|undefined{
  const d=report.siteDiagnostics,root=d?.pages.find(p=>p.url===d.targetUrl);
  if(!d||!root||(!local&&!clinic)||report.sitePurpose?.community||root.noindex)return;
  const published=[root.title,root.description,...(root.businessDocument?.sections||[]).filter(s=>!isSecondarySection(s.heading,s.text)).map(s=>s.text)].join(' ');
  if(!clinic&&!local?.evidence.repair){
    const exclusivelyOnline=/오프라인\s*(?:매장|지점)(?:이|은|을|이\s*따로)?\s*(?:없습니다|운영하지\s*않)|온라인\s*(?:전용\s*(?:쇼핑몰|스토어|업체)|(?:에서만|판매만)\s*(?:운영|판매|진행))/u.test(published);
    const visitSignal=local?.evidence.links.length||local?.evidence.signals.some(s=>s.key==='visit')||clinic;
    if(exclusivelyOnline&&!visitSignal||report.sitePurpose?.kind==='commerce'&&!visitSignal&&!/오프라인\s*(?:매장|지점)|방문\s*(?:수령|픽업)|매장\s*픽업/.test(published))return;
  }
  const name=local?.evidence.name||clinic!.profile.name;
  if(d.limited)return {name,url:root.url,lead:'수집 범위가 제한되어 홈페이지 보완 순서를 판단할 근거가 부족합니다.',findings:[{title:'방문·문의 안내 원문 확인',summary:'방문·문의 안내 원문을 확보하세요.',level:'우선 확인',observed:'이번 진단에서 비교할 페이지 본문을 충분히 수집하지 못했습니다.',action:'고객이 이용하는 공개 안내 페이지에서 주소, 운영시간, 문의 경로를 확인하세요.',refs:[pageRef(root.url)]}],plans:[]};
  const findings:Finding[]=[];
  const pages=d.pages.filter(p=>!p.noindex&&sameSite(p.url,root.url));
  const other=pages.filter(p=>p.url!==root.url&&p.localPlaceEvidence&&local&&p.localPlaceEvidence.sector!==local.sector.id&&p.localPlaceEvidence.sector!=='local'&&p.localPlaceEvidence.name!==name&&!isSecondarySection(p.title,'',p.url));
  const listed=new Set((d.sitemap.listedPages||[]).filter(url=>sameSite(url,root.url)));
  if(other.length){
    const p=other[0],business=p.localPlaceEvidence!;
    findings.push({title:'다른 업체·업종으로 읽히는 페이지 정리',summary:'다른 업체명으로 식별된 '+other.length+'개 페이지의 운영 여부를 먼저 확인하세요.',level:'우선 확인',observed:'홈페이지에서는 ‘'+name+'’, '+path(p.url)+'에서는 ‘'+business.name+'’('+placeSector(business.sector).label+')로 식별됐습니다.'+(listed.has(p.url)?' 이 주소가 사이트맵에도 있습니다.':''),action:'실제 운영하는 별도 서비스인지 확인하세요. 남겨둔 템플릿이면 메뉴와 사이트맵에서 제외하고 공개 상태를 정리하세요.',refs:other.slice(0,3).map(p=>pageRef(p.url))});
  }else if(listed.size){
    const siblings=[...listed].filter(url=>{const u=new URL(url);if(u.search||!/[a-z_-]\d+\/?$/i.test(u.pathname))return false;u.pathname=u.pathname.replace(/\d+(\/?)$/,'$1');return listed.has(u.href);});
    if(siblings.length)findings.push({title:'비슷한 주소의 운영 목적 확인',summary:'사이트맵에서 발견한 유사 주소 '+siblings.length+'쌍의 내용을 대조하세요.',level:'우선 확인',observed:'사이트맵 표본에 '+siblings.slice(0,3).map(u=>path(u).replace(/\d+(\/?)$/,'$1')+'와 '+path(u)).join(', ')+'가 함께 있습니다.',action:'각 주소를 열어 제공 내용과 메뉴 연결을 대조하세요. 사용이 끝난 템플릿이라면 메뉴·사이트맵과 공개 상태를 함께 정리하세요.',refs:[{label:'사이트맵',url:d.sitemap.url},...siblings.slice(0,2).map(pageRef)]});
  }
  const broken=d.internalLinks?.rows.find(r=>r.status==='broken'&&sameSite(r.source,root.url)&&/예약|상담|문의|길찾기|오시는|전화|신청/.test(r.anchor));
  if(broken)findings.unshift({title:'방문·문의 버튼의 끊긴 연결 수정',summary:'‘'+broken.anchor+'’ 버튼을 실제 이용 가능한 주소로 연결하세요.',level:'먼저 수정',observed:'‘'+broken.anchor+'’ 버튼의 목적지에서 '+(broken.http?'HTTP '+broken.http:'없는 페이지 응답')+'를 받았습니다.',action:'버튼을 운영 중인 지점 안내나 예약·상담 페이지로 연결하고 실제 접수까지 확인하세요.',refs:[pageRef(broken.source)]});
  const ownCopy=(p:DiagnosticPage)=>(p.businessDocument?.source==='merchant_html'?p.businessDocument.sections:[])||[];
  const promise=ownCopy(root).find(s=>s.text.length<=180&&!isSecondarySection(s.heading,s.text)&&/(?:무상\s*(?:A\/?S|보증|수리)|(?:보증|A\/?S).{0,12}\d+\s*(?:년|개월)|(?:미해결|못\s*찾).{0,9}0\s*원)/iu.test(s.text));
  if(promise)findings.push({title:'가격·보증 문구의 적용 조건 확인',summary:'홈페이지에 적힌 가격·보증 문구 옆에 적용 범위를 명시하세요.',level:'우선 확인',observed:'홈페이지 안내에 ‘'+promise.text+'’ 표현이 있습니다.',action:'대상 서비스, 적용 기간, 별도 비용을 문구 옆에 표시하세요. 광고를 운영한다면 광고 문구와도 대조하세요.',refs:[{label:'해당 안내 문구',url:root.url,quote:promise.text}]});
  const missing=[!root.title.trim()?'페이지 제목':'',!root.description.trim()?'메타 설명':''].filter(Boolean).join('과 ');
  const meta= d.findings.find(f=>f.status==='action'&&f.urls.includes(root.url)&&/^canonical-\d+$/.test(f.id));
  if(missing||meta)findings.push({title:missing?missing+' 보완':'검색에 사용할 대표 주소 확인',summary:missing?'홈페이지의 '+koreanParticle(missing,'object')+(root.metadataDeferred?' 실제 화면에서 먼저 확인하세요.':' 지점·서비스에 맞게 작성하세요.'):'홈페이지의 대표 주소 선언을 하나로 맞추세요.',level:root.metadataDeferred?'우선 확인':'먼저 수정',observed:missing?'수집한 홈페이지 HTML에서 '+koreanParticle(missing,'object')+' 찾지 못했습니다.'+(root.metadataDeferred?' 화면을 그린 뒤 추가될 수 있습니다.':''):meta!.evidence,action:missing?'페이지 설정에서 실제 지점·서비스를 담은 고유한 '+koreanParticle(missing,'object')+' 작성하고 발행된 값을 확인하세요.':meta!.action,refs:[pageRef(root.url)]});
  const repair=local?.evidence.repair;
  if(repair&&!repair.areas.some(a=>a.source==='출장 안내'||a.source==='구조화 데이터'))findings.push({title:'사업장 소재지와 출장권역 구분',summary:'사업장 주소와 별도로 실제 출장 가능한 지역을 안내하세요.',level:'우선 확인',observed:local?.evidence.address?'사업장 주소는 ‘'+local.evidence.address+'’입니다. 수집 표본에서 별도의 출장권역 안내는 확인되지 않았습니다.':'수집한 표본에서 명시적인 출장권역 안내를 확인하지 못했습니다.',action:'실제 출동 기록으로 지역을 확정하고 출장 가능 범위, 출장비 조건, 지역별 사례를 묶어 안내하세요.',refs:[pageRef(root.url)]});
  const address=local?.evidence.address||clinic?.profile.address;
  if(!address&&!repair)findings.push({title:'지점 주소와 방문 경로 확인',summary:'고객이 방문할 지점의 주소와 길찾기 경로를 확인하세요.',level:'우선 확인',observed:'수집한 업체 정보에서 방문할 지점의 주소를 특정하지 못했습니다.',action:'실제 방문 가능한 지점의 주소와 출입구, 길찾기 링크를 같은 화면에 배치하세요.',refs:[pageRef(root.url)]});
  const gaps=local?.checks.filter(c=>c.status==='수집된 근거 없음'&&['booking','hours','price'].includes(c.key)&&(!repair||c.key!=='hours'))||[];
  if(gaps.length){
    const labels=gaps.map(g=>g.label).join(' · ');
    findings.push({title:repair?'견적·문의 전에 필요한 정보 보완':'방문 결정에 필요한 정보 보완',summary:'고객이 문의 전에 '+koreanParticle(labels,'object')+' 확인할 수 있게 하세요.',level:'우선 확인',observed:'홈페이지 표본에서 '+labels+' 안내를 확인하지 못했습니다.',action:koreanParticle(local?.sector.fields[0]||'대표 서비스','object')+' 기준으로 '+labels+'에 대한 실제 운영 정보를 방문·상담 버튼 가까이에 안내하세요.',refs:[pageRef(root.url)]});
  }
  if(!findings.length)findings.push({title:'공개 안내와 실제 운영 정보 대조',summary:'공개된 지점 정보와 현장의 운영시간·연락처가 일치하는지 확인하세요.',level:'운영 점검',observed:address?'수집한 업체 정보에 ‘'+address+'’ 주소가 있습니다.':'수집 범위에서는 우선 수정할 항목을 특정하지 못했습니다.',action:'홈페이지와 플레이스의 지점명, 운영시간, 연락처를 대조하고 실제 이용 경로를 확인하세요.',refs:[pageRef(root.url)]});
  findings.sort((a,b)=>Number(b.level==='먼저 수정')-Number(a.level==='먼저 수정'));
  const selected=findings.slice(0,3);
  const lead=selected.slice(0,2).map(f=>f.summary).join(' ');
  return {name,url:root.url,lead,findings:selected,plans:planPages(local,clinic)};
}

export function localPriorityBlocks(brief:Brief|undefined):ReportBlock[]{
  if(!brief)return [];
  const blocks:ReportBlock[]=[{kind:'heading',text:LOCAL_PRIORITY_TITLE},{kind:'body',text:brief.name+' · '+brief.lead}];
  for(const f of brief.findings){
    blocks.push({kind:'subheading',text:f.level+' · '+f.title},{kind:'body',text:'확인한 내용 · '+f.observed},{kind:'body',text:'권장 수정 · '+f.action});
    for(const ref of f.refs.filter(r=>r.quote||r.url!==brief.url))blocks.push({kind:'body',text:ref.label,href:ref.quote?excerptLocation(ref.url,evidenceExcerpt(ref.quote))||undefined:ref.url});
  }
  if(brief.findings.some(f=>f.refs.some(r=>!r.quote&&r.url===brief.url)))blocks.push({kind:'body',text:'수집한 홈페이지',href:brief.url});
  if(brief.plans.length)blocks.push({kind:'subheading',text:'지역 검색어와 페이지 구성 제안'});
  for(const p of brief.plans)blocks.push({kind:'body',text:p.basis+' · '+p.query},{kind:'body',text:'추천 제목 · '+p.title},{kind:'body',text:'첫 화면 · '+p.content});
  return blocks;
}
export type LocalPriorityBrief=Brief;
