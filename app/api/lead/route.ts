import { NextRequest } from "next/server";
import {
  requireSameOrigin,
  readJson,
  failure,
  privateJson,
} from "@/lib/security/request";
import { inquirySchema } from "@/lib/saas/validation";
import { saveInquiry, limitRequest, rateLimit } from "@/lib/saas/store";
import { digest } from "@/lib/security/request";
import { notifyInquiry } from '@/lib/saas/inquiryNotification';
import {labLead} from '@/lib/saas/lab';
import { getPrincipal } from '@/lib/saas/auth';
import { captureFunnelLead } from '@/lib/saas/sampleFunnel';
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    await limitRequest(req.headers, "inquiry", 4, 3600);
    const { website: _, ...body } = inquirySchema.parse(await readJson(req));
    await rateLimit("inquiry-email:" + digest(body.email), 3, 86400);
    const inquiryId = await saveInquiry(body);
    const attribution = getPrincipal(req).then(async (principal) => {
      if (principal?.kind === 'account' && principal.account.internalReview === true) return;
      await Promise.all([captureFunnelLead(req.headers),labLead(inquiryId,req.headers)]);
    }).catch(() => {}); // Optional metrics must not invalidate an accepted inquiry.
    await Promise.all([notifyInquiry(inquiryId), attribution]);
    return privateJson({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
