import {NextRequest,NextResponse} from 'next/server';
import {DIRECTORY_REGIONS,directoryTokens} from '@/lib/localDirectoryFields';
import {searchHospitalDirectory} from '@/lib/hiraQuarter';
import {searchStores} from '@/lib/semasDirectory';
import {requirePrincipal} from '@/lib/saas/auth';
import {AccessError,failure} from '@/lib/security/request';
export const runtime='nodejs';
export async function GET(req:NextRequest){
  try{
    await requirePrincipal(req);
    const p=req.nextUrl.searchParams,region=p.get('region')||'',query=(p.get('q')||'').trim(),kind=p.get('kind'),district=(p.get('district')||'').trim();
    if(!DIRECTORY_REGIONS.some(r=>r===region)||!['hospital','store'].includes(kind||'')||query.length>80||district.length>40||directoryTokens(query).join('').length<2)throw new AccessError(400,'지역과 두 글자 이상의 검색어를 입력해 주세요.');
    const result=kind==='hospital'?await searchHospitalDirectory(region,query,district):await searchStores(region,query,district);
    return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  }catch(e){return failure(e);}
}
