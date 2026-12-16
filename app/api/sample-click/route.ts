import {z} from 'zod';
import {requireSameOrigin,readJson,privateJson,failure} from '@/lib/security/request';
import {limitRequest} from '@/lib/saas/store';
import {isClickCode,recordSampleClick} from '@/lib/saas/sampleClicks';

export const runtime='nodejs';
const click=z.object({eventId:z.string().regex(/^[0-9a-f]{32}$/),code:z.string().max(60).refine(isClickCode)}).strict();

export async function POST(req:Request){
  try{
    requireSameOrigin(req);
    const {code,eventId}=click.parse(await readJson(req,256));
    await limitRequest(req.headers,'sample-plan-click',60,60);
    await recordSampleClick(code,eventId);
    return privateJson({ok:true});
  }catch(error){return failure(error);}
}
