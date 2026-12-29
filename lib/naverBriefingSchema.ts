import {z} from 'zod';

// No free-form answer, citation text, URL, ad, API payload or provider error belongs here.
export const BriefingRowSchema=z.object({
  question:z.string().min(2).max(160),
  state:z.enum(['shown','absent','unknown']),
  checkedAt:z.string().datetime().nullable(),
  mention:z.boolean().nullable(),
  citation:z.boolean().nullable(),
}).strict().refine(row=>row.state==='unknown'
  ?row.checkedAt===null&&row.mention===null&&row.citation===null
  :!!row.checkedAt&&(row.state==='shown'||row.mention===null&&row.citation===null));
export const BriefingDataSchema=z.object({
  provider:z.literal('leoworks-pc-v1'),
  site:z.string().min(1).max(300),
  brand:z.string().min(2).max(48),
  rows:z.array(BriefingRowSchema).min(1).max(8),
}).strict().refine(data=>new Set(data.rows.map(row=>row.question)).size===data.rows.length);
export const BriefingSnapshotSchema=z.object({
  data:BriefingDataSchema,
  seal:z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
export type BriefingData=z.infer<typeof BriefingDataSchema>;
export type BriefingRow=z.infer<typeof BriefingRowSchema>;
export type BriefingSnapshot=z.infer<typeof BriefingSnapshotSchema>;
