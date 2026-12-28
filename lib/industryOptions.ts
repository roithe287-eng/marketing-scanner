import {withoutThirdPartyRoles} from './industryLanguage';
import {companyFields} from './companyFields';
import {visitorProfiles} from './visitorProfiles';
import {sameSite} from './siteIdentity';
import type {MarketingReport} from './reportSchema';

export type IndustryOption={id:string;word:string;label:string};

/** Suggest disclosure-safe terms found on this page. Never return a diagnosis or
 * assign a score. Do not expose the surrounding sentence to a client control. */
export function industryOptions(report:Pick<MarketingReport,'url'|'pageEvidence'|'industryDecision'>):IndustryOption[]{
 const p=report.pageEvidence,d=report.industryDecision;
 if(!p||!d||d.status==='review'&&['restricted','redirected'].includes(d.reason)||
    !sameSite(p.finalUrl,report.url)||!sameSite(p.finalUrl,d.sourceUrl)||
    p.searchSignals?.googleDirectives.includes('noindex'))return [];
 const skip=/채용공고|고객사|납품처|적용사례|보도자료|포트폴리오|파트너사|종료|제공하지|후기|구축사례|수상소식|광고문의|개인정보|@|https?:/i;
 const lines=[p.title,p.description,...p.h1,...p.h2,...p.bodyText.slice(0,5200).split(/\n+/).slice(0,145)];
 const rows=lines.map((s,index)=>({text:s.trim(),index})).filter(r=>r.text.length<=240&&!skip.test(r.text))
   .map(row=>({...row,text:withoutThirdPartyRoles(row.text)}));
 const candidates=[...companyFields.map(c=>({id:c.id,label:c.label,pattern:c.pattern})),
   ...visitorProfiles.map(c=>({id:c.id,label:c.label,pattern:c.identity}))];
 const options: (IndustryOption&{weight:number})[]=[];
 for(const c of candidates){
   const words=new Set<string>();
   let word='',weight=0;
   for(const row of rows){
     const hit=row.text.match(c.pattern)?.[0]?.trim();
     if(!hit||hit.length<2||hit.length>28||/\d{4}|[<>@]|^(?:it|ai|제품|사업|금융|개발|공장|게임|서비스|대표|투자|상품|연구)$/i.test(hit))continue;
     // Never surface wildcard matches that contain unrelated text or names.
     if(c.pattern.source.includes('.{')&&hit.length>9)continue;
     if(!word)word=hit;
     words.add(hit.toLowerCase());
     weight+=row.index<=1+p.h1.length?5:1;
   }
   if(word&&(weight>=5||words.size>=2))options.push({id:c.id,label:c.label,word,weight});
 }
 return options.sort((a,b)=>b.weight-a.weight).slice(0,3).map(({id,label,word})=>({id,label,word}));
}
