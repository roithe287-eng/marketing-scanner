import {z} from 'zod';
import {requireSameOrigin,readJson,privateJson,failure} from '@/lib/security/request';
import {limitRequest} from '@/lib/saas/store';
import {isClickCode,recordSampleClick} from '@/lib/saas/sampleClicks';
import {recordFunnel,validToken} from '@/lib/saas/sampleFunnel';

export const runtime='nodejs';
const click=z.object({eventId:z.string().regex(/^[0-9a-f]{32}$/),code:z.string().max(60).refine(isClickCode),journey:z.string().refine(validToken).optional()}).strict();

export async function POST(req:Request){
  try{
    requireSameOrigin(req);
    const {code,eventId,journey}=click.parse(await readJson(req,256));
    await limitRequest(req.headers,'sample-plan-click',60,60);
    const accepted=await recordSampleClick(code,eventId);
    if(accepted&&journey){
      await recordFunnel(journey,code.split(':')[0],{kind:'click',ticket:eventId,code}).catch(()=>{});
    }
    return privateJson({ok:true});
  }catch(error){return failure(error);}
}
