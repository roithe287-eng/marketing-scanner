import {z} from 'zod';
import {requireSameOrigin,readJson,privateJson,failure} from '@/lib/security/request';
import {limitRequest} from '@/lib/saas/store';
import {isClickCode} from '@/lib/saas/sampleClicks';
import {recordFunnel,validToken,validSite} from '@/lib/saas/sampleFunnel';

export const runtime='nodejs';
const token=z.string().refine(validToken);
const base={journey:token,site:z.string().refine(validSite)};
const event=z.union([
  z.object({...base,kind:z.literal('visit')}).strict(),
  // Older pages may still submit a sector-only view.
  z.object({...base,kind:z.literal('view'),code:z.string().max(60).refine(isClickCode).optional()})
    .strict().refine(body=>body.code===undefined||body.code.startsWith(body.site+':')),
  z.object({...base,kind:z.literal('pricing'),ticket:token}).strict(),
]);

export async function POST(req:Request){
  try{
    requireSameOrigin(req);
    const body=event.parse(await readJson(req,256));
    await limitRequest(req.headers,'sample-funnel',180,60);
    await recordFunnel(body.journey,body.site,body);
    return privateJson({ok:true});
  }catch(error){return failure(error);}
}
