// Keep the street and building number even when an address element also contains contact or legal details.
const province='(?:서울(?:특별시|시)?|(?:부산|대구|인천|광주|대전|울산)(?:광역시|시)?|세종(?:특별자치시|시)?|경기(?:도)?|강원(?:특별자치도|도)?|충청[남북]도|충[남북]|전남광주통합특별시|전라[남북]도|전북(?:특별자치도)?|전남|경상[남북]도|경[남북]|제주(?:특별자치도|도)?)';
const street='([가-힣a-zA-Z0-9·.]+(?:로|길)(?:\\s*\\d+(?:번길|길))?)\\s*(\\d+(?:-\\d+)?)(?![\\d-])';
const road=new RegExp(street,'u');
const regionalRoad=new RegExp('('+province+'\\s+(?:[가-힣0-9·.]+(?:시|군|구|읍|면|동|리)\\s+){0,4})'+street,'u');
export function koreanRoadAddress(text:string){
  const m=regionalRoad.exec(text);
  return m?(m[1]+m[2].replace(/\s+/gu,'')+' '+m[3]).replace(/\s+/gu,' ').trim():'';
}
export function streetAndBuilding(address:string){
  const m=road.exec(address);
  return m?m[1].replace(/\s+/gu,'').toLowerCase()+' '+m[2]:'';
}
