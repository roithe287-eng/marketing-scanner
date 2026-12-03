import {z} from 'zod';

export type LandingActivity = {
  requested: number;
  completed: number;
};

export type LandingCard = {
  id: string;
  kind: 'review';
  title: string;
  text: string;
  industry?: string;
  byline?: string;
  sourceUrl?: string;
};

export const landingReviewSchema = z.object({
  title: z.string().trim().min(1).max(70),
  text: z.string().trim().min(1).max(240),
  byline: z.string().trim().min(1).max(40),
  industry: z.string().trim().min(1).max(24).optional(),
  sourceUrl: z.string().url().max(512).refine(value => {
    try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}
    catch{return false;}
  }).optional(),
});

const totalsSchema=z.object({requested:z.number().int().safe().nonnegative(),completed:z.number().int().safe().nonnegative()});
const publishedCard=landingReviewSchema.extend({id:z.string().min(1),kind:z.literal('review')});

export function readLandingSnapshot(input:unknown) {
  const envelope=z.object({activity:z.unknown(),reviews:z.unknown()}).safeParse(input);
  const totals=totalsSchema.safeParse(envelope.success?envelope.data.activity:null);
  const entries=envelope.success?envelope.data.reviews:null;
  const valid=Array.isArray(entries)?entries.slice(0,20).flatMap(entry=>{
    const card=publishedCard.safeParse(entry);
    return card.success?[card.data]:[];
  }):[];
  const reviews=Array.isArray(entries)&&(entries.length===0||valid.length>0)?valid:null;
  return {activity:totals.success?totals.data:null,reviews,complete:totals.success&&Array.isArray(entries)&&valid.length===entries.length};

}

export function firstLandingCard(cards: LandingCard[], previousId: string | null, random = Math.random) {
  const choices = cards.filter(card => card.id !== previousId);
  return (choices[Math.floor(random() * choices.length)] ?? cards[0]).id;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** 08:00 in Korea is 23:00 UTC on the previous calendar day. */
export function landingCheckWindow(now = Date.now()) {
  const start = Math.floor((now + HOUR_MS) / DAY_MS) * DAY_MS - HOUR_MS;
  return {start, next: start + DAY_MS};
}
