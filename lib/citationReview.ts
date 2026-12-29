import {brandMentioned,ownHost,safeHttpUrl} from './citationMeasurement';
import {canonicalPage,matchesReportPage} from './geoComparison';
import {siteIdentity} from './siteIdentity';
import {offerFacts,offerPhrases} from './offerFacts';
import {excludedPlatformReason} from './competitorSelection';
import type {MarketingReport,LlmCitationQuestionResult as Row} from './reportSchema';

export function verifiedAnswers(report:MarketingReport){
  const test=report.llmCitationTest;
  if(test?.measurementVersion!==2||!test.targetUrl||!matchesReportPage(report,test.targetUrl))return [];
  const rows=test.results.filter(r=>r.engine==='chatgpt');
  return rows.filter(r=>r.question.trim()&&r.status==='ok'&&r.searchUsed&&r.citationVerified&&r.responseText?.trim()&&
    rows.filter(v=>v.question.trim()===r.question.trim()).length===1);
}

/** A host or an external link alone does not prove a competitor relationship.
 * Return suggestions for operator confirmation only when the fetched URL matches. */
export function competitorGapReview(report:MarketingReport){
  let external=0,matched=0;
  const page=report.pageEvidence,brand=report.llmCitationTest?.brandName?.trim();
  const target=canonicalPage(page?.finalUrl||'');
  if(!page||!target||!brand||canonicalPage(page.requestedUrl)!==canonicalPage(report.url)||
     !page.bodyText.trim()||page.searchSignals?.googleDirectives.includes('noindex'))return {gaps:[],reason:'자사 페이지의 원문과 검색 공개 설정을 먼저 확인하세요.'};
  const own=[page.title,page.description,...page.h1,...page.h2,page.bodyText].join('\n');
  const gaps=verifiedAnswers(report).flatMap(row=>{
    if(row.branded!==false||row.questionType==='brand'||brandMentioned(row.question,brand,target)||row.cited||
       !row.sources?.length||row.sources.some(s=>s.ownership!=='external'||!safeHttpUrl(s.url)||
         ownHost(s.url,target)||ownHost(s.url,report.url)||ownHost(target,s.url)))return [];
    external++;
    for(const source of row.sources){
      const url=canonicalPage(source.url),identity=siteIdentity(source.url);
      if(!url||!identity||identity.shared||excludedPlatformReason(identity.host))continue;
      const peer=report.competitorAnalysis?.competitors.find(c=>c.finalUrl&&canonicalPage(c.finalUrl)===url&&
        ownHost(url,c.link)&&c.relevance==='keyword_match'&&
        (c.relevanceBasis==='page_content'||c.relevanceBasis==='page_metadata')&&!c.fetchError);
      if(!peer)continue;
      matched++;
      const phrases=offerPhrases(peer.offerPhrases?.join('\n')||peer.sourceExcerpt||'');
      for(const fact of offerFacts){
        const quote=phrases.find(v=>fact.value.test(v));
        if(!quote||!fact.topic.test(row.question)||fact.topic.test(own)||fact.value.test(own))continue;
        return [{question:row.question,owner:fact.owner,topic:fact.label,quote,url,target}];
      }
    }
    return [];
  });
  const reason=gaps.length?'':!external?'브랜드를 지정하지 않은 질문 중 외부 출처만 인용한 답변이 없습니다.':
    !matched?'외부 출처만 인용한 답변 '+external+'건에서 수집한 경쟁사 원문과 일치하는 주소를 확인하지 못했습니다.':
    '인용된 경쟁사 원문과 자사 페이지를 대조했지만 추가로 안내할 조건을 확인하지 못했습니다.';
  return {gaps,reason};
}
export function competitorGaps(report:MarketingReport){
  return competitorGapReview(report).gaps;
}

export type FactType='휴무일'|'납기'|'서비스 지역';
export type BusinessFact={type:FactType; value:string;branch:string;since:string;brand:string;singleSite?:boolean};
const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export function factConflicts(rows:Row[],fact:BusinessFact){
  const branch=normalize(fact.branch),brand=normalize(fact.brand),value=normalize(fact.value);
  if(!brand||(!branch&&!fact.singleSite)||!value||!/^\d{4}-\d\d-\d\d$/.test(fact.since)||!Number.isFinite(Date.parse(fact.since))||new Date(fact.since).toISOString().slice(0,10)!==fact.since)return [];
  return rows.flatMap(row=>{
    const date=Date.parse(row.measuredAt||'');
    if(!row.brandMentioned||!row.responseText||!Number.isFinite(date)||
       new Date(date+9*3600000).toISOString().slice(0,10)<fact.since)return [];
    return row.responseText.split(/[\n.!?。]/).flatMap(sentence=>{
      const s=normalize(sentence);
      if(!s.includes(brand)||!s.includes(branch)||s.length>200||
         /(?:불가(?:능)?하지|영업하지|없|약속|주중에만|제외|과거|예정|이전|이후|공휴일|명절|한시|변경|임시|예외|휴가|경우|추정|수도있|따라|아닙|않|또는|일부|격주|주차|문의|확인필요|[0-9]년|[0-9]월|[0-9]일자|지난|내년|작년|부터|까지)/.test(s))return [];
      const withoutBranch=s.replace(brand,'').replace(branch,'');
      if(!branch&&/(?:[가-힣]{2,}점|지사|지점|분점|본점|본사|센터별|매장별)/.test(withoutBranch))return [];
      if(/(?:[가-힣]+점(?:은|는|이|과|의|도|에서)|지점|본사|본점)/.test(withoutBranch))return [];
      let conflict=false;
      if(fact.type==='휴무일'){
        const days=s.match(/[월화수목금토일]요일/g)||[];
        conflict=/^[월화수목금토일]요일$/.test(value)&&days.length===1&&days[0]===value&&new RegExp(value+'(?:에도|은|도|에)?(?:정상)?(?:영업|진료)(?:합니다|중|하고|해요|$)').test(s)&&!/휴무|쉬는|휴점|휴업|휴진|제한|취소|종료|중단/.test(s);
      }else if(fact.type==='납기'){
        const lead=withoutBranch.match(/납기(?:는|가|:)?(\d{1,3})영업일(?:입니다|이에요|소요|$)/);
        conflict=!!lead&&/^[1-9]\d{0,2}$/.test(value)&&Number(lead[1])!==Number(value)&&
          (withoutBranch.match(/\d+/g)||[]).length===1&&!/평균|최대|최소|통상|약|대략|이내/.test(s);
      }else{
        const start=withoutBranch.indexOf(value);
        conflict=value.length>=2&&start>=0&&/^(?:은|는|에서도|에서|에|도)?(?:출장|서비스|배송|방문)(?:이|가|은|는)?(?:불가(?:능)?(?:합니다|해요|입니다|$)|어렵습니다|를제공하지못합니다)/.test(withoutBranch.slice(start+value.length));
      }
      return conflict?[{question:row.question,sentence:sentence.trim(),date:row.measuredAt}]:[];
    });
  });
}
