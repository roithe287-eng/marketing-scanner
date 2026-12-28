import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requirePrincipal} from '@/lib/saas/auth';
import {accountPlan} from '@/lib/saas/types';
import {limitRequest} from '@/lib/saas/store';
import {privateJson,readJson,failure,AccessError} from '@/lib/security/request';
import {publicUrl} from '@/lib/security/safeFetch';
import {permitted,readNaverScreens} from '@/lib/naverSurfaceReader';
import {withBudget} from '@/lib/runtime/budget';

export const runtime='nodejs';
export const maxDuration=60;
export async function POST(req:NextRequest){
  try{
    const user=await requirePrincipal(req,true);
    if(user.kind==='account'&&accountPlan(user.account)!=='monthly')throw new AccessError(403,'이용 권한을 확인하세요.');
    if(!permitted())return privateJson({available:false});
    await limitRequest(req.headers,'naver-surface',4,60);
    const {question,url,brand}=z.object({question:z.string().trim().min(2).max(250),url:z.string().max(2048),brand:z.string().max(90)}).strict().parse(await readJson(req,4500));
    publicUrl(url);
    const pair=await withBudget(50000,()=>readNaverScreens(question,url,brand),req.signal);
    return privateJson({available:!!pair,pair});
  }catch(e){return failure(e)}
}
