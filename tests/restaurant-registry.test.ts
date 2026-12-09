import assert from 'node:assert/strict';
import test from 'node:test';
import {matchRestaurant,readRestaurantPage} from '../lib/restaurantRegistry';
import type {LocalPlaceEvidence} from '../lib/localPlaceSchema';

const row={BPLC_NM:'가람 식당 본점',ROAD_NM_ADDR:'부산광역시 동구 중앙대로214번길 3-8, 1층',SALS_STTS_NM:'폐업',LCPMT_YMD:'20120904',DAT_UPDT_PNT:'2026-11-30 12:31:00'};
const e:LocalPlaceEvidence={sector:'restaurant',name:'가람식당',branch:'본점',address:'부산 동구 중앙대로214번길 3-8',identity:'',franchise:false,links:[],terms:[],signals:[],media:{images:0,described:0,videos:0}};
const page=(items:unknown[],count=items.length)=>readRestaurantPage({response:{header:{resultCode:'00'},body:{totalCount:count,items:{item:items}}}});

test('인허가 상호, 행정구역, 도로명 및 건물번호가 일치할 때 폐업 상태까지 보존한다',()=>{
  const r=matchRestaurant(e,page([row]));
  assert.equal(r.status,'matched');
  if(r.status==='matched')assert.deepEqual(r.record,{name:row.BPLC_NM,address:row.ROAD_NM_ADDR,status:'폐업',licensedOn:'2012-09-04',updatedOn:'2026-11-30'});
});
test('동명 지점, 다른 건물, 지역 또는 중복·일부 응답은 확정하지 않는다',()=>{
  for(const data of [page([{...row,BPLC_NM:'가람식당 서면점'}]),page([{...row,ROAD_NM_ADDR:row.ROAD_NM_ADDR.replace('3-8','3-80')}]),page([{...row,ROAD_NM_ADDR:row.ROAD_NM_ADDR.replace('동구','서구')}]),page([row,row]),page([row],105),page([])])assert.equal(matchRestaurant(e,data).status,'unconfirmed');
});
test('인증 오류와 깨진 데이터는 검색 결과 0건과 구분한다',()=>{
  assert.throws(()=>readRestaurantPage({response:{header:{resultCode:'30'},body:{totalCount:0}}}));
  assert.throws(()=>readRestaurantPage({message:'forbidden'}));
  assert.throws(()=>page([],10));assert.deepEqual(page([]),{rows:[],incomplete:false});
  assert.equal(page([{...row,DAT_UPDT_PNT:'20260231'}]).rows[0].updatedOn,'');
});

test('공식 홈페이지의 국·영문 병기와 동일 주소의 한글 등록 상호를 대조한다',()=>{
  const site={...e,name:'한일관 l Hanilkwan',branch:'',address:'서울특별시 강남구 압구정로38길 14'};
  const registered={...row,BPLC_NM:'한일관',ROAD_NM_ADDR:site.address+' (신사동)'};
  assert.equal(matchRestaurant(site,page([registered])).status,'matched');
  assert.equal(matchRestaurant({...site,name:'한일관 압구정점'},page([registered])).status,'unconfirmed');
});
