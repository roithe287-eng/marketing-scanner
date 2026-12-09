import {NextRequest,NextResponse} from 'next/server';
import {DIRECTORY_REGIONS,directoryTokens} from '@/lib/localDirectoryFields';
import {searchHospitalDirectory} from '@/lib/hiraQuarter';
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
    if(id&&kind==='store'&&/^MA[0-9]{12,24}$/.test(id)&&DIRECTORY_REGIONS.some(r=>r===region)&&district&&district.length<=40){
      const source=await storeDistrictRows(region,region+' '+district);
      const archived=source.rows.find(row=>row[0]===id);
      if(!archived)throw new AccessError(404,'해당 지역의 등록 업체를 찾지 못했습니다.');
      await limitRequest(req.headers,'semas-store-live',30,60);
      const live=await currentStore(id);
      const [,name,branch,category,address]=live||archived;
      return NextResponse.json({live:!!live,period:source.period,name,branch,category,address},{headers:{'Cache-Control':'private, no-store'}});
    }
    if(!DIRECTORY_REGIONS.some(r=>r===region)||!['hospital','store'].includes(kind||'')||query.length>80||district.length>40||directoryTokens(query).join('').length<2)throw new AccessError(400,'지역과 두 글자 이상의 검색어를 입력해 주세요.');
    const result=kind==='hospital'?await searchHospitalDirectory(region,query,district):await searchStores(region,query,district);
    return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  }catch(e){return failure(e);}
}
