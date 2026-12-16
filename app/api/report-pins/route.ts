import { verifyOwnerRun } from '@/lib/verificationAccess';
import { detectionPrompt, verifiedPoints } from '@/lib/pinDetection';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { safeJpeg } from '@/lib/saas/labImage';
import { requirePrincipal } from '@/lib/saas/auth';
import { rateLimit } from '@/lib/saas/store';
import { getOpenAI } from '@/lib/openaiClient';
import { withBudget } from '@/lib/runtime/budget';
import { AccessError, digest, privateJson, readJson, failure, clientIp } from '@/lib/security/request';
import { surfaces } from '@/lib/studio';

export const runtime = 'nodejs';
export const maxDuration = 30;
const request = z.object({ consent: z.literal(true), image: z.string().max(460000) }).strict();
const point = z.object({ target: z.enum(surfaces), x: z.number(), y: z.number(), certain: z.boolean() });
const output = z.object({ points: z.array(point).max(4) });
const format = zodResponseFormat(output, 'visible_locations');

export async function POST(req: NextRequest) {
  try {
    const user = await requirePrincipal(req, true);
    verifyOwnerRun(req.headers, user);
    const { image } = request.parse(await readJson(req, 470000));
    const id = user.kind === 'account' ? user.account.id : clientIp(req.headers) || 'network';
    await rateLimit('report-pins:' + digest(id), 6, 60);
    await rateLimit(
      'report-pins-day:' + digest(id),
      user.kind === 'account' ? Math.min(100, Math.max(3, user.account.monthlyLimit * 3)) : 150,
      86400
    );
    const jpeg = await safeJpeg(image, 1280);
    if (!process.env.OPENAI_API_KEY)
      throw new AccessError(503, '자동 표시를 사용할 수 없습니다. 화면을 눌러 직접 표시하세요.');
    const result = await withBudget(
      22000,
      () =>
        getOpenAI().chat.completions.create({
          model: 'gpt-4.1-mini',
          temperature: 0,
          store: false,
          max_tokens: 350,
          response_format: format,
          messages: [
            {
              role: 'system',
              content: detectionPrompt,
            },
            { role: 'user', content: [{ type: 'image_url', image_url: { url: jpeg, detail: 'high' } }] },
          ],
        }),
      req.signal
    );
    const choice = result.choices[0];
    if (!choice?.message.content || choice.finish_reason !== 'stop')
      throw new AccessError(422, '위치를 확인할 수 없습니다. 화면에서 직접 표시하세요.');
    const { points } = output.parse(JSON.parse(choice.message.content));
    return privateJson({ points: verifiedPoints(points) });
  } catch (error) {
    return failure(error);
  }
}
