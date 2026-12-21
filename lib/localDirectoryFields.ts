export const DIRECTORY_REGIONS=['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'] as const;
export const isStoreId=(value:string)=>/^MA[A-Z0-9]{18}$/.test(value);
export const SEMAS_API='https://www.data.go.kr/data/15012005/openapi.do';
export const SEMAS_FILE='https://www.data.go.kr/data/15083033/fileData.do';
export const RESTAURANT_API='https://www.data.go.kr/data/15154916/openapi.do';
export const DIRECTORY_HIRA='https://www.data.go.kr/data/15051059/fileData.do';
export type DirectoryEntry={name:string;branch:string;category:string;address:string;licensedOn?:string;updatedOn?:string;storeId?:string;district?:string;phone?:string;url?:string;website?:{url:string;checked:string}};
export type DirectoryResult={rows:DirectoryEntry[];period:string;more:boolean;source:string};
const aliases:Record<string,string>={'충청북도':'충북','충청남도':'충남','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남'};
export function addressRegion(address:string){
  const [province,district]=address.trim().split(/\s+/);
  if(province==='전남광주통합특별시')return ['동구','서구','남구','북구','광산구'].includes(district)?'광주':'전남';
  return aliases[province]||DIRECTORY_REGIONS.find(r=>province===r||province.startsWith(r)&&/도|시/.test(province.slice(r.length)))||'';
}
export const directoryKey=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9]/gu,'');
export const directoryTokens=(s:string)=>s.trim().split(/\s+/u).map(directoryKey).filter(Boolean);

const letters=['에이','비','씨','디','이','에프','지','에이치','아이','제이','케이','엘','엠','엔','오','피','큐','알','에스','티','유','브이','더블유','엑스','와이','제트'];
export function storeSearchTerms(query:string){
  return directoryTokens(query).map(token=>/^[a-z]{2,6}$/.test(token)?[token,[...token].map(ch=>letters[ch.charCodeAt(0)-97]).join('')]:[token]);
}
