import { randomInt } from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  AccessError,
  digest,
  failure,
  readJson,
  requireSameOrigin,
  privateJson,
} from '@/lib/security/request';
import { limitRequest, rateLimit, key, db, token } from '@/lib/saas/store';
import { getPrincipal } from '@/lib/saas/auth';
import { countLab, settings, attributeReferral, referralTicket } from '@/lib/saas/lab';
import { safeJpeg } from '@/lib/saas/labImage';
import { activityDay } from '@/lib/saas/activity';
import type { TestStats } from '@/lib/lab';

export const runtime = 'nodejs';
const secret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const id = z.object({ id: secret }).strict();
const join = id.extend({ visitor: z.string().regex(/^[a-f0-9]{32}$/) });
const clean = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^가-힣a-z0-9%]/g, '');
const schema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('create'),
      image: z.string().max(460000),
      after: z.string().min(1).max(460000).optional(),
      consent: z.literal(true),
      keys: z
        .array(
          z
            .string()
            .trim()
            .min(1)
            .max(80)
            .refine((v) => v.split(',').every((a) => clean(a).length >= 2))
        )
        .length(4),
    })
    .strict(),
  join.extend({ action: z.literal('start') }),
  join.extend({
    action: z.literal('answer'),
    cohort: z.number().int().min(1).max(3),
    answers: z.array(z.string().max(120)).length(4),
  }),
  id.extend({ action: z.literal('preview'), owner: secret }),
  id.extend({ action: z.literal('results'), owner: secret }),
  id.extend({ action: z.literal('delete'), owner: secret }),
]);
const expired = () => new AccessError(410, '테스트가 종료됐거나 링크가 올바르지 않습니다.');
const testKey = (value: string) => key('recall:v1:' + digest(value));

export async function POST(req: NextRequest) {
  try {
    requireSameOrigin(req);
    await limitRequest(req.headers, 'lab-recall', 50, 60);
    const body = schema.parse(await readJson(req, 930000));
    const r = db();
    const principal = body.action === 'create' || body.action === 'start' || body.action === 'answer'
      ? await getPrincipal(req) : null;
    const review = principal?.kind === 'account' && principal.account.internalReview === true;
    if (body.action === 'create') {
      const cap = (await settings()).recall;
      if (!cap) throw new AccessError(403, '현재 새 테스트 생성을 중단했습니다.');
      const image = await safeJpeg(body.image);
      const after = body.after ? await safeJpeg(body.after) : '';
      if (after === image) throw new AccessError(400, '수정 전과 다른 이미지를 올려 주세요.');
      await limitRequest(req.headers, 'recall-new', 3, 86400);
      const id = token(),
        owner = token(),
        expires = Date.now() + 7 * 86400000;
      await rateLimit((review ? 'recall-review:' : 'recall-total:') + activityDay(), cap, 86400);
      // Keep test results available to the owner, but keep even anonymous responses
      // to a review link out of public totals and referral attribution.
      await r.eval(
        "redis.call('HSET',KEYS[1],'image',ARGV[1],'owner',ARGV[2],'words',ARGV[3],'expires',ARGV[4]);if ARGV[5]~='' then redis.call('HSET',KEYS[1],'after',ARGV[5],'paired','1','offset',ARGV[6]) end;if ARGV[7]=='1' then redis.call('HSET',KEYS[1],'review','1') end;redis.call('PEXPIREAT',KEYS[1],ARGV[4]);return 1",
        [testKey(id)],
        [image, digest(owner), JSON.stringify(body.keys), expires, after, randomInt(2), review ? 1 : 0]
      );
      if (!review) {
        await countLab('recall:run', ...(after ? ['recall:pair'] : []));
        await attributeReferral(req.headers, 'newTest');
      }
      return privateJson({ id, owner, expires, paired: !!after });
    }
    const k = testKey(body.id);
    if (body.action === 'delete' || body.action === 'results' || body.action === 'preview') {
      if ((await r.hget(k, 'owner')) !== digest(body.owner)) throw expired();
      if (body.action === 'delete') {
        await r.del(k);
        return privateJson({ ok: true });
      }
      // Owner-only, on demand. Never enroll the owner as a participant or expose the other arm to visitors.
      if (body.action === 'preview') {
        const stored = await r.hmget<{image?: string; after?: string; paired?: string | number}>(k, 'image', 'after', 'paired');
        const images = stored?.paired ? [stored.image, stored.after] : [stored?.image];
        if (!images.every((image) => typeof image === 'string' && image.startsWith('data:image/jpeg;base64,'))) throw expired();
        return privateJson({ images });
      }
      const fields = [
        'started',
        'expires',
        'words',
        'paired',
        ...['', 'a', 'b'].flatMap((prefix) =>
          [0, 1, 2, 3].flatMap((i) => [prefix + 'n' + i, ...[0, 1, 2, 3].map((j) => prefix + 'hit' + i + j)])
        ),
      ];
      const data = await r.hmget<Record<string, unknown>>(k, ...fields);
      if (!data?.expires) throw expired();
      const groups = (prefix: string) =>
        [0, 1, 2, 3].map((i) => ({
          n: Number(data[prefix + 'n' + i] || 0),
          hits: [0, 1, 2, 3].map((j) => Number(data[prefix + 'hit' + i + j] || 0)),
        }));
      const result: TestStats = {
        expires: Number(data.expires),
        started: Number(data.started || 0),
        keys: typeof data.words === 'string' ? JSON.parse(data.words) : (data.words as string[]),
        groups: groups(''),
        ...(data.paired
          ? { versions: [groups('a'), groups('b')] as [ReturnType<typeof groups>, ReturnType<typeof groups>] }
          : {}),
      };
      return privateJson(result);
    }
    const voter = 'v:' + digest(body.id + body.visitor);
    if (body.action === 'start') {
      if (!(await settings()).recall) throw new AccessError(403, '현재 참여가 일시 중지됐습니다.');
      const result = await r.eval<unknown[], [number, string, number?]>(
        [
          "if redis.call('EXISTS',KEYS[1])==0 then return {-1,''} end",
          "local old=redis.call('HGET',KEYS[1],ARGV[1])",
          "if old=='done' then return {-2,''} end",
          "if not old and tonumber(redis.call('HGET',KEYS[1],'started') or '0')>=200 then return {-3,''} end",
          "local v='a';local paired=redis.call('HGET',KEYS[1],'paired')",
          "if not old then local n=redis.call('HINCRBY',KEYS[1],'started',1);if paired then if (n+tonumber(redis.call('HGET',KEYS[1],'offset')))%2==0 then v='b' end;redis.call('HSET',KEYS[1],'arm:'..ARGV[1],v) end elseif paired then v=redis.call('HGET',KEYS[1],'arm:'..ARGV[1]) end",
          "redis.call('HSET',KEYS[1],ARGV[1],ARGV[2])",
          "return {old and 0 or 1,redis.call('HGET',KEYS[1],v=='b' and 'after' or 'image'),redis.call('HEXISTS',KEYS[1],'review')}",
        ].join('\n'),
        [k],
        [voter, Date.now()]
      );
      if (result[0] === -2) throw new AccessError(409, '이 브라우저에서는 이미 참여했습니다.');
      if (result[0] === -3) throw new AccessError(409, '참여 인원이 마감됐습니다.');
      if (result[0] < 0) throw expired();
      if (result[0] && !result[2] && !review) await countLab('recall:start');
      return privateJson({ image: result[1] });
    }
    const words = await r.hget<string[]>(k, 'words');
    if (!Array.isArray(words)) throw expired();
    const scores = words.map((terms, i) =>
      terms.split(',').some((term) => clean(body.answers[i]).includes(clean(term))) ? 1 : 0
    );
    const saved = await r.eval<unknown[], number>(
      [
        "local at=redis.call('HGET',KEYS[1],ARGV[1]);if not at then return -1 end",
        "if at=='done' then return -2 end",
        'local dt=tonumber(ARGV[2])-tonumber(at);if dt<5000 or dt>1800000 then return -3 end',
        "redis.call('HSET',KEYS[1],ARGV[1],'done')",
        "local v=redis.call('HGET',KEYS[1],'arm:'..ARGV[1]);local prefixes={''};if v then table.insert(prefixes,v) end",
        "for _,p in ipairs(prefixes) do for _,i in ipairs({'0',ARGV[3]}) do redis.call('HINCRBY',KEYS[1],p..'n'..i,1)",
        "for j=0,3 do redis.call('HINCRBY',KEYS[1],p..'hit'..i..j,ARGV[4+j]) end end end;return 1+redis.call('HEXISTS',KEYS[1],'review')",
      ].join('\n'),
      [k],
      [voter, Date.now(), body.cohort, ...scores]
    );
    if (saved === -2) throw new AccessError(409, '이미 참여한 테스트입니다.');
    if (saved === -3) throw new AccessError(409, '화면을 5초 동안 본 뒤 30분 안에 응답해 주세요.');
    if (saved !== 1 && saved !== 2) throw expired();
    if (review || saved === 2) return privateJson({ ok: true });
    await countLab('recall:answer', 'recall:group:' + body.cohort);
    return privateJson({ ok: true, ticket: await referralTicket() });
  } catch (e) {
    return failure(e);
  }
}
