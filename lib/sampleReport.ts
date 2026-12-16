import {load} from 'cheerio';
import {captureSiteEditing} from './captureSiteEditing';
import {reviewIndustry} from './industryClassifier';
import {analyzeWebsitePurpose} from './websitePurpose';
import {launchReview} from './launchReview';
import {pageActions, type PageAction} from './pageActions';
import {interfaceActions, type InterfaceAction} from './interfaceActions';
import type {PageEvidence} from './reportSchema';
import {profiles,type SampleProfile} from './sampleProfiles';
import {scannerSamples,type Sample} from './scannerSamples';

// Build-time only. All input is local fiction. Only the selected observations
// and aggregate counts are passed to the client, never a real report.
const esc=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export function sampleSource(sample: Sample, mask:number) {
  const s=profiles[sample.id];
  const headline=!!(mask&1), detail=!!(mask&2), button=!!(mask&4);
  const [first,second,third]=sample.edits.map((edit,i)=>esc(edit[mask&(1<<i)?2:1]));
  const url='https://'+s.host;
  const title=headline||s.missing==='description' ? s.product+' | '+s.name : '홈';
  const description=headline||s.missing==='title'?s.subtitle:'';
  const size=detail||s.media!=='size'?'width="640" height="480"':'';
  const set=detail||s.media!=='responsive'?'srcset="/item.webp 640w, /item-sm.webp 320w"':'';
  const alt=detail||s.media!=='alt'?'alt="'+esc(s.alt)+'"':'';
  const buttonType=button||s.field!=='type'?'type="button"':'';
  const target=button||s.field!=='anchor'?'choose':'missing';
  const labeled=button||s.field!=='label';
  const shop=s.schema==='Product';
  const src=`<!doctype html><html lang="ko"><head>
    <title>${esc(title)}</title>
    ${description?'<meta name="description" content="'+esc(description)+'">':''}
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="canonical" href="${url}">
    <meta property="og:title" content="${esc(title)}">
    ${description?'<meta property="og:description" content="'+esc(description)+'">':''}
    ${s.schema?'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':s.schema,name:s.product})+'</script>':''}
    </head><body><header><a href="/about">${esc(s.name)}</a></header>
    <main><h1>${first}</h1><p>${esc(s.hero)}</p>
    <img src="/item.webp" ${size} ${set} ${alt}>
    <h2>${esc(s.detail)}</h2><p>${second}</p><a href="#${target}">${third}</a>
    <section id="choose"><h2>${esc(s.next)}</h2><p>${esc(s.subtitle)}</p><p>${esc(s.proof)}</p>
    <form>${labeled?'<label for="entry">'+esc(s.input)+'</label>':''}
    <input id="entry" placeholder="${esc(s.input)}"><button ${buttonType}>${sample.id==='b2b'?'도면 선택':sample.id==='clinic'?'일정 확인':'선택 확인'}</button></form>
    <p>${esc(s.terms)}</p>
    ${shop?'<a href="/order">구매하기</a>':''}
    <p>${esc(s.provider)}</p></section></main></body></html>`;
  return {url,src};
}

export function inspectSample(sample:Sample,mask:number) {
  const {url,src}=sampleSource(sample,mask);
  const $=load(src);
  const texts=(q:string)=>$(q).toArray().map(el=>$(el).text().trim());
  const title=$('title').text(),description=$('meta[name=description]').attr('content')||'';
  const h1=texts('h1'),h2=texts('h2'),bodyText=texts('main h1,main h2,main p').join('\n');
  const ctaButtons=texts('main a,main button');
  const siteEditing=captureSiteEditing($,url,new Headers());
  const types=texts('script[type="application/ld+json"]').map(x=>JSON.parse(x)['@type'] as string);
  const data={url,finalUrl:url,title,description,h1,h2,bodyText,siteEditing,ctaButtons,schemaTypes:types};
  const industryDecision=reviewIndustry(data);
  const sitePurpose=analyzeWebsitePurpose({...data,industryDecision});
  const pageEvidence:PageEvidence={version:1,requestedUrl:url,finalUrl:url,capturedAt:'2026-12-01T00:00:00.000Z',
    title,description,h1,h2,bodyText,bodyTruncated:false,ctaButtons,siteEditing,
    searchSignals:{version:1,httpStatus:200,titleCount:$('title').length,descriptionCount:$('meta[name=description]').length,
      canonicals:$('link[rel=canonical]').toArray().map(node=>$(node).attr('href')||''),googleDirectives:[],crawlers:[],
      schemaTypes:types,jsonLdErrors:0,internalLinkCount:$('a[href^="/"]').length,isJsHeavy:false,bodyTextLength:bodyText.length}};
  const dataForChecks={url,industryDecision,sitePurpose,pageEvidence};
  const results:(PageAction|InterfaceAction)[]=[...pageActions(dataForChecks),...interfaceActions(dataForChecks)];
  return {results,pageEvidence,industryDecision};
}

export type SampleCheckState=PageAction['state'];
function publicKeys(s:SampleProfile){
  return ['title','description','images','industry','labels','completion',
    s.media==='responsive'?'source':s.media==='size'?'space':'screen',
    'sequence','destination',s.field==='anchor'?'anchor':s.field==='label'?'placeholder':'submit','share-desc','share-image'] as const;
}
export type SampleObservation=Pick<PageAction|InterfaceAction,'group'|'title'|'fact'|'state'> & {
  id:ReturnType<typeof publicKeys>[number];
};
export type SampleTotals=Record<SampleCheckState,number>;
export type SampleSlice={stages:{title:string;total:number;count:number;manual:number}[];totals:SampleTotals;visible:number[];title:string;description:string};
export type PublicAnalysis={sector:string;observations:SampleObservation[];versions:SampleSlice[];steps:[string,string,string]};
export type SampleReports=Record<Sample['id'],PublicAnalysis>;

export function analyzeSample(sample:Sample):PublicAnalysis{
  const s=profiles[sample.id];
  let sector=sample.sector;
  const observations:SampleObservation[]=[];
  const memo=new Map<string,number>();
  const keys=publicKeys(s);
  const versions=Array.from({length:8},(_,mask)=>{
    const {results,pageEvidence,industryDecision}=inspectSample(sample,mask);
    if(!mask&&industryDecision.status==='matched')sector=industryDecision.label||sector;
    const totals:SampleTotals={seen:0,check:0,manual:0};
    results.forEach(row=>{totals[row.state]++;});
    const visible=keys.flatMap(id=>{
      const row=results.find(r=>r.id===id);
      if(!row)return [];
      // Allowlist at the server boundary. Never serialize the full action behind a visual blur.
      const {group,title,fact,state}=row;
      const observation:SampleObservation={id,group,title,fact,state};
      const k=JSON.stringify(observation);
      if(!memo.has(k))memo.set(k,observations.push(observation)-1);
      return [memo.get(k)!];
    });
    const stages=launchReview(results).map(({title,total,count,manual})=>({title,total,count,manual}));
    return {stages,totals,visible,title:pageEvidence.title,description:pageEvidence.description};
  });
  return {sector,observations,versions,steps:[
    s.missing==='title'?'검색·공유 제목에 브랜드와 상품 또는 서비스 이름을 넣습니다.':
      s.missing==='description'?'검색 결과와 공유 링크에 소개 문장을 추가합니다.':'검색·공유 제목과 소개 문장을 함께 채웁니다.',
    s.media==='alt'?'안내 이미지에 내용을 설명하는 대체 문구를 붙입니다.':
      s.media==='size'?'이미지 크기를 지정해 사진이 뜨기 전에 자리를 확보합니다.':'휴대폰과 PC에 맞는 두 가지 이미지 크기를 연결합니다.',
    s.field==='anchor'?'누르면 실제 선택 영역으로 이동하도록 도착 위치를 연결합니다.':
      s.field==='label'?'값을 입력해도 항목 이름이 보이도록 입력란에 이름표를 붙입니다.':'보조 버튼을 눌렀을 때 신청서가 바로 제출되지 않도록 유형을 지정합니다.',
  ]};
}

export function publicSampleReports(): SampleReports {
  return Object.fromEntries(scannerSamples.map(s=>[s.id,analyzeSample(s)])) as SampleReports;
}
