import {NextRequest} from 'next/server';
import {z} from 'zod';
import {requirePrincipal} from '@/lib/saas/auth';
import {planFeatures} from '@/lib/saas/types';
import {limitRequest} from '@/lib/saas/store';
import {AccessError,privateJson,readJson,failure} from '@/lib/security/request';
import {verifyOwnerRun} from '@/lib/verificationAccess';
import {siteCapture} from '@/lib/siteCapture';
import {withBudget} from '@/lib/runtime/budget';
export const runtime='nodejs';
export const maxDuration=45;
export async function POST(req:NextRequest){
  try{
    const actor=await requirePrincipal(req,true);
    verifyOwnerRun(req.headers,actor);
    if(actor.kind==='account'&&!planFeatures(actor.account).deepdive)throw new AccessError(403,'상세 분석 권한을 확인하세요.');
    await limitRequest(req.headers,'site-capture',12,60);
    const {url}=z.object({url:z.string().url().max(2048)}).strict().parse(await readJson(req,4096));
    return privateJson(await withBudget(32000,()=>siteCapture(url),req.signal));
  }catch(e){return failure(e)}
}
