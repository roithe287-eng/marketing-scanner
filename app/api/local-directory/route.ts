import {NextRequest,NextResponse} from 'next/server';
import {DIRECTORY_REGIONS,directoryTokens,isStoreId} from '@/lib/localDirectoryFields';
import {searchHospitalDirectory} from '@/lib/hiraQuarter';
import {searchRestaurantDirectory} from '@/lib/restaurantRegistry';
import {currentStore} from '@/lib/storeRegistry';
import {storeDistrictRows,searchStores} from '@/lib/semasDirectory';
import {limitRequest} from '@/lib/saas/store';
import {requirePrincipal} from '@/lib/saas/auth';
import {AccessError,failure} from '@/lib/security/request';
export const runtime='nodejs';
export async function GET(req:NextRequest){
  try{
    await requirePrincipal(req);
    const p=req.nextUrl.searchParams,region=p.get('region')||'',query=(p.get('q')||'').trim(),kind=p.get('kind'),district=(p.get('district')||'').trim();
    const id=p.get('storeId');
    if(id&&kind==='store'&&isStoreId(id)&&DIRECTORY_REGIONS.some(r=>r===region)&&district&&district.length<=40){
      const source=await storeDistrictRows(region,region+' '+district);
      const archived=source.rows.find(row=>row[0]===id);
      if(!archived)throw new AccessError(404,'해당 지역의 등록 업체를 찾지 못했습니다.');
      await limitRequest(req.headers,'semas-store-live',30,60);
      const live=await currentStore(id);
      const [,name,branch,category,address]=live||archived;
      return NextResponse.json({live:!!live,period:source.period,name,branch,category,address},{headers:{'Cache-Control':'private, no-store'}});
    }
    if(!DIRECTORY_REGIONS.some(r=>r===region)||!['hospital','store','restaurant'].includes(kind||'')||query.length>80||district.length>40||directoryTokens(query).join('').length<2)throw new AccessError(400,'지역과 두 글자 이상의 검색어를 입력해 주세요.');
    if(kind==='restaurant'){
      await limitRequest(req.headers,'restaurant-directory',20,60);
      const result=await searchRestaurantDirectory(region,query).catch(()=>{throw new AccessError(503,'행정안전부 인허가 자료에 연결할 수 없습니다. 잠시 후 다시 조회해 주세요.');});
      return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
    }
    const result=kind==='hospital'?await searchHospitalDirectory(region,query,district):await searchStores(region,query,district);
    return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  }catch(e){return failure(e);}
}
