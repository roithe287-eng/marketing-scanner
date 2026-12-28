import {z} from 'zod';
const url=z.string().max(2048).refine(value=>{
  try {
    const parsed=new URL(value);
    return (parsed.protocol==='https:'||parsed.protocol==='http:')&&!parsed.username&&!parsed.password;
  } catch {return false;}
});
export const SeasonalPlaceEvidenceSchema=z.object({
  version:z.literal(1),
  profiles:z.array(z.object({id:z.string().max(40),excerpt:z.string().max(220),terms:z.array(z.object({label:z.string().max(80),matchedAs:z.string().max(80)})).max(8)})).max(4),
  destinations:z.array(z.object({id:z.string().max(40),label:z.string().max(80),matchedAs:z.string().max(80),excerpt:z.string().max(220)})).max(6),
  seasonLabels:z.array(z.string().max(30)).max(6),
  signals:z.array(z.object({key:z.string().max(40),label:z.string().max(80),excerpt:z.string().max(220)})).max(7),
});
export const RepairAreaSchema=z.object({
  area:z.string().min(1).max(100),district:z.string().max(40).optional(),town:z.string().max(20).optional(),
  services:z.array(z.string().min(1).max(60)).max(8).optional(),
  source:z.enum(['페이지 제목','구조화 데이터','출장 안내','사업장 주소']),
});
export const RepairContextSchema=z.object({
  services:z.array(z.string().min(1).max(60)).min(1).max(8),
  areas:z.array(RepairAreaSchema).max(6),
});
export const LocalPlaceEvidenceSchema=z.object({
  contextReviewed:z.literal(true).optional(),
  contextVersion:z.literal(2).optional(),
  repair:RepairContextSchema.optional(),
  seasonal:SeasonalPlaceEvidenceSchema.optional(),
  sector:z.string().max(40),name:z.string().max(120),legalNames:z.array(z.string().max(120)).max(4).optional(),identity:z.string().max(500),address:z.string().max(300),
  branch:z.string().max(80),franchise:z.boolean(),campusMenu:z.boolean().optional(),branchHosts:z.array(z.string().max(253)).max(12).optional(),
  journeyLinks:z.array(z.object({kind:z.enum(['offer','hours','booking','visit']),url})).max(4).optional(),
  links:z.array(z.object({url,kind:z.enum(['place','short'])})).max(8),
  terms:z.array(z.object({group:z.enum(['상품·서비스','방문·이용 조건','고객·목적','지역·지점']),term:z.string().max(80)})).max(32),
  signals:z.array(z.object({key:z.string().max(30),label:z.string().max(80),excerpt:z.string().max(200),anchor:z.string().min(1).max(300).optional(),mobileAnchor:z.string().min(1).max(300).optional(),anchorScope:z.enum(['mobile','desktop']).optional()})).max(8),
  media:z.object({images:z.number().int().nonnegative(),described:z.number().int().nonnegative(),videos:z.number().int().nonnegative()}),
});
export const LocalPlaceItemSchema=z.object({
  name:z.string().max(200),category:z.string().max(200),description:z.string().max(700),address:z.string().max(300),roadAddress:z.string().max(300),
  link:z.union([url,z.literal('')]),mapUrl:url,match:z.enum(['consistent','candidate']),reasons:z.array(z.string().max(160)).max(4),
});
export const LocalPlaceLookupSchema=z.object({
  status:z.enum(['observed','empty','unavailable','error','limited','not_queried']),observedAt:z.string().max(40),
  queries:z.array(z.string().max(180)).max(2),items:z.array(LocalPlaceItemSchema).max(5),note:z.string().max(700),
});
export type LocalPlaceEvidence=z.infer<typeof LocalPlaceEvidenceSchema>;
export type LocalPlaceItem=z.infer<typeof LocalPlaceItemSchema>;
export type LocalPlaceLookup=z.infer<typeof LocalPlaceLookupSchema>;

export const HospitalRegistrySchema=z.discriminatedUnion('status',[
  z.object({status:z.literal('matched'),quarter:z.string().regex(/^20\d{2}\.(?:3|6|9|12)$/).optional(),liveStatus:z.enum(['not_configured','unavailable','unconfirmed']).optional(),record:z.object({name:z.string().min(1).max(120),address:z.string().max(400),phone:z.string().max(60),url:z.union([url,z.literal('')])})}),
  z.object({status:z.literal('not_configured')}),z.object({status:z.literal('unavailable')}),z.object({status:z.literal('unconfirmed')}),
]);
export type HospitalRegistry=z.infer<typeof HospitalRegistrySchema>;

export const StoreRegistrySchema=z.discriminatedUnion('status',[
  z.object({status:z.literal('matched'),period:z.string().regex(/^20\d{2}\.\d{2}$/).optional(),
    record:z.object({name:z.string().min(1).max(200),branch:z.string().max(200),category:z.string().max(160),address:z.string().max(400)})}),
  z.object({status:z.literal('unconfirmed')}),z.object({status:z.literal('unavailable')}),
]);
export type StoreRegistry=z.infer<typeof StoreRegistrySchema>;

export const RestaurantPermitSchema=z.object({
  name:z.string().min(1).max(200),address:z.string().min(1).max(400),status:z.string().min(1).max(80),
  licensedOn:z.string().max(10),updatedOn:z.string().max(10),
});
export type RestaurantPermit=z.infer<typeof RestaurantPermitSchema>;
export const RestaurantRegistrySchema=z.discriminatedUnion('status',[
  z.object({status:z.literal('matched'),record:RestaurantPermitSchema}),
  z.object({status:z.literal('unconfirmed')}),z.object({status:z.literal('unavailable')}),
]);
export type RestaurantRegistry=z.infer<typeof RestaurantRegistrySchema>;
