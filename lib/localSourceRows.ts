import type {HospitalRegistry} from './localPlaceSchema';

export const HIRA_SOURCE='https://www.data.go.kr/data/15001698/openapi.do';
export const HIRA_ATTRIBUTION='저작자 · 건강보험심사평가원 | 병원정보서비스 | 공공누리 제1유형 (출처표시)';
export const LOCAL_PLACE_TITLE='업체 정보와 방문·예약 동선';
export type SourceRow={label:string;value:string;source:string;url?:string};
const fields=[['name','의료기관명'],['address','소재지'],['phone','대표전화'],['url','등록 홈페이지']] as const;
export function registryRows(registry?:HospitalRegistry):SourceRow[]{
  if(registry?.status==='matched')return fields.map(([key,label])=>({label,value:registry.record[key]||'해당 필드 미제공',source:HIRA_ATTRIBUTION,url:HIRA_SOURCE}));
  const status=registry?.status;
  const value=status==='not_configured'?'인증키 미연결':status==='unavailable'?'조회 응답 미확인':status==='unconfirmed'?'동일 의료기관 확인 보류':'조회 기록 없음';
  return [{label:'의료기관명 · 소재지 · 대표전화 · 등록 홈페이지',value,source:'조회 대상 · 건강보험심사평가원 병원정보서비스',url:HIRA_SOURCE}];
}

export const HIRA_LICENSE='https://www.kogl.or.kr/info/licenseType1.do';
