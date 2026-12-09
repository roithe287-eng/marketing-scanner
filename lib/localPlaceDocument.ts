import type {MarketingReport} from './reportSchema';
import type {ReportBlock} from './reportDocument';
import {HIRA_LICENSE,type SourceRow} from './localSourceRows';
import {buildLocalPlaceReview,LOCAL_PLACE_TITLE} from './localPlaceReview';

export function buildLocalPlaceDocument(report:MarketingReport,r=buildLocalPlaceReview(report.siteDiagnostics)):ReportBlock[]{
  if(!r)return [];
  const rows=(items:(SourceRow&{status?:string})[]):ReportBlock[]=>items.flatMap(row=>[
    {kind:'body',text:row.label+' · '+row.value},
    {kind:'body',text:(row.status==='수집된 근거 없음'?'직접 확인 · ':'출처 · ')+row.source,href:row.url}
  ]);
  const gaps=r.checks.filter(c=>c.status!=='홈페이지 확인');
  return [
    {kind:'heading',text:r.medical?'병의원 기본정보와 진료·예약 동선':LOCAL_PLACE_TITLE},
    {kind:'body',text:r.evidence.name+' · 홈페이지에서 식별',href:r.page.url},
    ...(r.medical?[{kind:'subheading' as const,text:r.hospitalMatched?'공공데이터 저작자 표시':'동일 기관 대조 미확인 · 조회 대상 자료'},{kind:'body' as const,text:r.credit.label+(r.credit.label.includes(r.credit.date)?'':' · '+r.credit.date),href:r.credit.url},{kind:'body' as const,text:'공공누리 제1유형 이용조건',href:HIRA_LICENSE}]:[]),
    ...(!r.medical&&r.storeStatus&&!r.storeCredit&&!r.permitRecord?[{kind:'body' as const,text:'상가 공공자료 대조 미확인 · 업체 홈페이지 기준'}]:[]),
    {kind:'subheading',text:r.medical?'병의원 기본정보':'업체 기본정보'},...rows(r.basic),...rows(r.permitRows),
    ...(r.permitRows.length?[{kind:'body' as const,text:'인허가 대장에 기록된 상태입니다. 방문 가능 시간은 업체 안내에서 확인하세요.'}]:[]),
    ...(r.permitNote?[{kind:'body' as const,text:r.permitNote,href:r.permitCredit.url}]:[]),...(r.medical&&r.credit.note?[{kind:'body' as const,text:r.credit.note}]:[]),
    {kind:'subheading',text:r.medical?'진료·예약 동선':'방문·예약 동선'},...rows(r.checks),
    {kind:'subheading',text:'네이버 플레이스 원문'},...rows(r.place),
    {kind:'subheading',text:'홈페이지 보완 제안 · 마케팅스캐너 자체 진단'},
    ...(gaps.length?gaps:r.checks).slice(0,3).map(c=>({kind:'body' as const,text:c.action,href:c.url})),
    ...(r.regional.length?[{kind:'body' as const,text:'출장 지역별 페이지 주제 · '+r.regional.join(' · ')}]:[]),
    ...(r.seasonal?[{kind:'body' as const,text:'시즌 방문 안내 · '+r.seasonal.profiles.map(p=>p.label).join(' · ')}]:[]),
  ];
}
