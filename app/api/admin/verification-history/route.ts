import {NextRequest,NextResponse} from 'next/server';
import {requireAdmin} from '@/lib/saas/auth';
import {getAdminRecords} from '@/lib/saas/verificationHistory';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
export async function GET(req:NextRequest){
 const account=await requireAdmin(req).catch(()=>null);
 if(!account)return NextResponse.json({message:'관리자 로그인 필요'},{status:403,headers});
 try{return NextResponse.json({rows:await getAdminRecords(account)},{headers})}
 catch{return NextResponse.json({message:'이력 조회 실패'},{status:503,headers})}
}
