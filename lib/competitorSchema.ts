import {MetadataTruncationSchema} from './metadataCoverage';
import {CompetitionScopeSchema} from './competitionScope';
import {z} from 'zod';
import {OwnProductContextSchema} from './ownProductSchema';
export const CompetitorResearchSchema=z.object({
  version:z.literal(2),capturedAt:z.string(),provider:z.enum(['naver_web','official_wig_stores','public_web']),requestedCount:z.number().int().nonnegative(),
  returnedCount:z.number().int().nonnegative(),apiStart:z.number().int().positive(),totalDocuments:z.number().int().nonnegative().nullable(),
  officialSources:z.array(z.string().url().max(2048)).max(8).optional(),webLookupFailed:z.boolean().optional(),
  searchVolumeStatus:z.literal('not_measured'),keywordReason:z.string(),
  keywordEvidence:z.array(z.object({field:z.string(),text:z.string(),matched:z.array(z.string())})),
  alternatives:z.array(z.object({keyword:z.string(),fields:z.array(z.string())})),
  attemptedKeywords:z.array(z.string()),eligibleCount:z.number().int().nonnegative(),budgetDeferredCount:z.number().int().nonnegative(),
  successfulPages:z.number().int().nonnegative(),selectedCount:z.number().int().nonnegative(),
  recovery:z.object({
    firstChecked:z.number().int().nonnegative(),additionalChecked:z.number().int().nonnegative(),
    mode:z.enum(['reserve','expanded','unavailable','deadline']),
  }).optional(),
  productContext:OwnProductContextSchema.optional(),
  selectionStatus:z.enum(['matched','no_relevant_candidates','insufficient_source','lookup_unavailable']).optional(),selectionMessage:z.string().optional(),
});
type Research=z.infer<typeof CompetitorResearchSchema>;

export function directoryNote(research:Research|undefined,kind?:string,profile?:string,multiCampus=false){
  if(!research?.officialSources?.length)return '';
  if(profile==='visit_language_academy')return (research.webLookupFailed?'웹 검색 응답을 받지 못해 등록된 학원 공식 주소를 조회했습니다.':'웹 검색 결과와 등록된 학원 공식 주소를 함께 조회했습니다.')+' 양쪽 원문에서 공통 과목과 수강 정보를 확인한 학원만 표시합니다.'+(multiCampus?' 여러 지점을 운영하는 학원을 먼저 보여 줍니다.':'');
  if(profile==='medical')return '진료과를 소개하는 병원 공식 페이지도 확인했습니다.';
  return kind==='commerce'?'같은 품목의 상품 상세 주소도 확인했습니다.':'업체의 공식 업무 소개 페이지도 확인했습니다.';
}

export function recoverySummary(research?:Research){
  const result=research?.recovery;
  if(!result)return '';
  const start=result.firstChecked?'첫 후보 '+result.firstChecked+'곳에서 비교 근거가 부족해':'첫 검색에서 비교할 주소가 없어';
  if(result.additionalChecked)return start+' 다른 업체 '+result.additionalChecked+'곳을 추가로 확인했습니다.';
  if(result.mode==='unavailable'||result.mode==='deadline')return '추가 검색을 마치지 못했습니다.';
  return '조건을 유지해 다시 검색했지만 새로운 업체 주소를 찾지 못했습니다.';
}

/** A failed source fetch is not an observed absence of a competing offer. */
export function reviewCandidateCoverage<T extends {research?:Research;filtering?:{metadataCheckedCount:number};competitors:unknown[]}>(analysis:T):T {
  const research=analysis.research;
  const attempted=analysis.filtering?.metadataCheckedCount??0;
  if(analysis.competitors.length||research?.selectionStatus!=='no_relevant_candidates'||!attempted||research.successfulPages>=attempted)return analysis;
  const read=research.successfulPages;
  const selectionMessage=read
    ?`원문을 읽은 ${read}곳에서 같은 상품·서비스를 확인하지 못했습니다. 나머지 ${attempted-read}곳은 원문 미확인입니다.`
    :`후보 ${attempted}곳의 원문을 읽지 못했습니다. 경쟁사 여부를 판정할 자료가 부족합니다.`;
  if(research.selectionMessage===selectionMessage&&read>0)return analysis;
  return {...analysis,research:{...research,selectionStatus:read?'no_relevant_candidates':'lookup_unavailable',selectionMessage}};
}

export const CompetitorOwnSiteSchema=z.object({metadataTruncated:MetadataTruncationSchema.optional(),scope:CompetitionScopeSchema.optional(),url:z.string().optional(),domain:z.string(),title:z.string(),metaDescription:z.string(),h1:z.string()});
