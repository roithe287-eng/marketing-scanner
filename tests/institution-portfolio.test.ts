import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewIndustry} from '../lib/industryClassifier';
import {overviewEvidence} from '../lib/overviewEvidence';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {MarketingReportSchema} from '../lib/reportSchema';
import {fixture} from './fixtures/report';

function page(host:string,title:string,bodyText:string,description=''){
  const url='https://'+host;
  return {url,finalUrl:url,title,description,h1:[],h2:[],ctaButtons:[] as string[],bodyText};
}
const research=page('example.re.kr/html/kor/main/main','미래정책연구원','연구보고서\n발간자료\n연구부서');
const samples=[
  [research,'공공 연구·기술개발'],
  [page('example.go.kr/index.local','가상군청','민원 신청\n자동차세\n가족관계증명서'),'행정·민원 서비스'],
  [page('example.or.kr/','가상전력거래소','전력시장 운영규칙\n전력계통 운영'),'전력시장·계통 운영'],
  [page('example.or.kr/','새빛국제교류재단','인적교류\n문화교류\n공공외교'),'국제교류·공공외교 지원'],
  [page('example.or.kr/','미래전파진흥원','방송제작 지원\n무선국 검사'),'방송통신·전파산업 지원'],
  [page('example.go.kr/','지역발전지원센터','정책 사업\n통계자료\n정책자료'),'지역 정책·사업 정보'],
  [page('example.com/','가상금융그룹','그룹소개\n주주총회\n재무정보'),'기업집단·복수 사업'],
  [page('example.com/','Acme Corp','Activities\nUtilities\nConstruction Contracting\nTechnology\nGovernance','A conglomerate operating in construction and technology.'),'기업집단·복수 사업'],
  [page('example.com/','Diversified Business','Divisions\nAutomotive\nFinancial Services\nRetail'),'기업집단·복수 사업'],
  [page('example.com/','Acme Industries','Corporate Profile\nOur Business\nMobility Business Unit\nMineral Resources Business Unit\nIntegrated Energy Business Unit'),'기업집단·복수 사업'],
  [page('example.com/','Acme Holdings','Ownership Structure\nCorporate Governance\nPortfolio\nOur Portfolio'),'기업집단·복수 사업'],
] as const;
for(const [data,label] of samples)test('original evidence · '+data.title,()=>{
  const d=reviewIndustry(data);
  assert.equal(d.status,'matched');assert.equal(d.label,label);
  assert.ok(new Set(d.evidence.map(e=>e.text)).size>=3);
  assert.ok(d.evidence.every(e=>e.url===data.url&&[data.title,data.description,...data.bodyText.split('\n')].includes(e.text)));
  if(label!=='기업집단·복수 사업'){
    const purpose=analyzeWebsitePurpose({...data,industryDecision:d});
    assert.equal(purpose.kind,'public_service');
    assert.equal(purpose.goal.observed,false);
  }
});

test('no implied public role from domain, repeated headings or outside evidence',()=>{
  for(const data of [
    {...research,bodyText:'연구성과\n연구보고서\n발간자료'},
    {...research,collectionNotice:'차단됨'},
    {...research,finalUrl:'https://external.go.kr/'},
    {...research,bodyText:'연구부서\n연구부서\n개인정보 처리방침'},
    page('example.com/','연구원','연구부서\n연구보고서'),
    page('example.go.kr/','시청 안내','정보공개\n조직도\n주민소식'),
    page('example.go.kr/','가상군청','민원신청\n민원접수\n민원상담'),
    page('example.go.kr/news/story','가상군청','민원신청\n지방세'),
  ])assert.equal(overviewEvidence(data),undefined);
});
test('customer lists, unrelated groups and a single subsidiary cannot establish ownership',()=>{
  const body='Our Businesses\nSteel\nAutomotive\nRetail\nCorporate Governance';
  for(const title of ['Research Group','Group Travel','Industries we serve | ACME Corp','Subsidiary of the Global Group','Example Group | Our Clients']){
    assert.notEqual(overviewEvidence(page('example.com/',title,body))?.label,'기업집단·복수 사업');
  }
  assert.equal(overviewEvidence(page('example.com/','Example Holdings','Board of Directors\nCorporate Governance')),undefined);
  assert.equal(overviewEvidence(page('example.com/','나무기업','계열사 현황\n공시정보\n그룹소식')),undefined);
});
test('refine a saved public page only from allowed evidence and preserve scan date and score',()=>{
  const capturedAt='2026-12-15T14:00:00.000Z';
  const report=MarketingReportSchema.parse({...fixture,url:research.url,siteDiagnostics:undefined,sitePurpose:undefined,productContext:undefined,
    industryDecision:{status:'page_type',kind:'public_service',label:'공공기관 안내·자료',sourceUrl:research.url,evidence:[]},
    pageEvidence:{...research,version:1,requestedUrl:research.url,capturedAt,bodyTruncated:false}});
  const updated=reconcileStoredIndustry(report);
  assert.equal(updated.industryDecision?.status,'matched');
  assert.equal(updated.industryDecision.label,'공공 연구·기술개발');
  assert.equal(updated.sitePurpose?.goal.label,'연구 분야 찾기 · 경로 점검');
  assert.equal(updated.overallScore,report.overallScore);
  assert.equal(updated.sitePurpose?.capturedAt,capturedAt);
  assert.ok(MarketingReportSchema.safeParse(updated).success);
  assert.deepEqual(reconcileStoredIndustry(updated).industryDecision,updated.industryDecision);
  const pageEvidence=report.pageEvidence!;
  for(const extra of [{metadataTruncated:{title:true,description:false}},{finalUrl:'https://external.example/'},
    {searchSignals:{googleDirectives:['noindex']}}]){
    const snapshot={...report,pageEvidence:{...pageEvidence,...extra}} as typeof report;
    assert.equal(reconcileStoredIndustry(snapshot).industryDecision?.status,'page_type');
  }
});

test('consolidated operations take precedence over one product or material',()=>{
  const data=page('example.org/','Example Group','Group of Companies\nKey Businesses\nGroup Revenue\nPackaging paper\nPaper products');
  const d=reviewIndustry(data);
  assert.equal(d.status,'matched');
  assert.equal(d.label,'기업집단·복수 사업');
  const blocked=page('example.gov/','Welcome to Example Council','Website will be back soon\nCouncil tax\nWaste collection');
  assert.equal(overviewEvidence(blocked),undefined);
  assert.equal(overviewEvidence({...data,bodyText:'Paper products\nGroup Revenue\nInvestor Relations'}),undefined);
});
test('language roots support corporate evidence without treating editorial paths as home pages',()=>{
  const data=page('example.com/en','Example Group','Example Business Groups\nExpertise across industries');
  assert.equal(overviewEvidence(data)?.label,'기업집단·복수 사업');
  assert.equal(overviewEvidence({...data,finalUrl:data.url+'/news/article'}),undefined);
});

test('a corporate directory outranks a single award in the news',()=>{
  const body='Investor Relations\nOur Group of Companies\nHome Solutions\nPipes & Steel\nInfrastructure & Energy\nWinner of a supply chain award';
  const d=reviewIndustry(page('example.org/','Home textiles and pipes',body,'Textiles, steel, infrastructure and warehousing'));
  assert.equal(d.status,'matched');assert.equal(d.label,'기업집단·복수 사업');
  assert.ok(d.evidence.every(x=>!x.text.includes('award')));
  assert.notEqual(overviewEvidence(page('example.org/','Home textiles and pipes',body.replace('Our Group of Companies','Our Clients')))?.label,'기업집단·복수 사업');
});
test('city services require independent transactions on an official host',()=>{
  const body='Your Council\nCouncil Tax\nHousing\nBins & Recycling';
  assert.equal(overviewEvidence(page('example.gov.uk/','Example Home',body))?.label,'행정·민원 서비스');
  assert.equal(overviewEvidence(page('example.org/','Example Home',body)),undefined);
  assert.equal(overviewEvidence(page('example.gov.uk/','Example Home','Your Council\nCouncil Tax\nCouncil Tax Online\nHousing')),undefined);
});
test('match operating divisions in the original company introduction and the navigation together',()=>{
  const body='사업소개\n투자정보\n건설사업\n환경사업\n콘크리트사업';
  const data=page('example.co.kr/','가상기업',body,'건설사업, 환경사업, 콘크리트사업, 투자정보');
  assert.equal(overviewEvidence(data)?.label,'기업집단·복수 사업');
  assert.notEqual(overviewEvidence({...data,description:'고객사 안내'})?.label,'기업집단·복수 사업');
});
