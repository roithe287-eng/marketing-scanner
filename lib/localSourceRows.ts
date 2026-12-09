import type {HospitalRegistry} from './localPlaceSchema';

export const HIRA_SOURCE='https://www.data.go.kr/data/15001698/openapi.do';
export const HIRA_QUARTER_SOURCE='https://www.data.go.kr/data/15051059/fileData.do';
export const HIRA_ATTRIBUTION='저작자 · 건강보험심사평가원 | 병원정보서비스 | 공공누리 제1유형 (출처표시)';
export const LOCAL_PLACE_TITLE='업체 정보와 방문·예약 동선';
export type SourceRow={label:string;value:string;source:string;url?:string};
const fields=[['name','의료기관명'],['address','소재지'],['phone','대표전화'],['url','등록 홈페이지']] as const;
export function registryCredit(registry?:HospitalRegistry){
  if(registry?.status==='matched'&&registry.quarter){
    const [year,month]=registry.quarter.split('.');
    const date=year+'년 '+month+'월 기준';
    return {title:'전국 병의원 및 약국 현황',date,url:HIRA_QUARTER_SOURCE,label:'저작자 · 건강보험심사평가원 | 전국 병의원 및 약국 현황 | '+date+' | 공공누리 제1유형',note:'실시간 기본정보를 확인하지 못해 심평원 분기 공표본에서 동일 기관을 대조했습니다.'};
  }
  return {title:'병원정보서비스',date:'2016년 등록, 2026년 갱신',url:HIRA_SOURCE,label:HIRA_ATTRIBUTION,note:registry?.status==='matched'?'실시간 API에서 동일 의료기관을 확인했습니다.':''};
}
export function registryRows(registry?:HospitalRegistry):SourceRow[]{
  const credit=registryCredit(registry);
  if(registry?.status==='matched')return fields.map(([key,label])=>({label,value:registry.record[key]||'해당 필드 미제공',source:credit.label,url:credit.url}));
  const status=registry?.status;
  const value=status==='not_configured'?'인증키 미연결':status==='unavailable'?'조회 응답 미확인':status==='unconfirmed'?'동일 의료기관 확인 보류':'조회 기록 없음';
  return [{label:'의료기관명 · 소재지 · 대표전화 · 등록 홈페이지',value,source:'조회 대상 · 건강보험심사평가원 병원정보서비스',url:HIRA_SOURCE}];
}

export const HIRA_LICENSE='https://www.kogl.or.kr/info/licenseType1.do';
