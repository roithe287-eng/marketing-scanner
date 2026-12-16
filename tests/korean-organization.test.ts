import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewIndustry} from '../lib/industryClassifier';
import {organizationEvidence} from '../lib/organizationEvidence';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {reconcileStoredIndustry} from '../lib/storedIndustry';
import {MarketingReportSchema} from '../lib/reportSchema';
import {fixture} from './fixtures/report';

function page(title:string,bodyText:string,address='example.or.kr/'){
  const url='https://'+address;
  return {url,finalUrl:url,title,bodyText,h1:[],h2:[],ctaButtons:[] as string[],description:''};
}
const tech=page('가상테크노파크','기업 지원\n시설·장비 조회','example.or.kr/base/main/view');
const records=[
  [tech,'기업 지원·산업 진흥'],
  [page('새봄항만공사','부두 안내\n입출항 통계','example.com/index.do'),'항만 운영·물류 지원'],
  [page('미래도시개발공사','공영 주차장\n통합 예약','example.co.kr/www/1245'),'공공시설 운영·예약'],
  [page('가상문화재단','패밀리 사이트\n주요 서비스\n지원사업\n공연 일정'),'지역 문화·예술 지원'],
  [page('미래교통공사','운임 안내\n열차 시각'),'대중교통·도시철도 안내'],
  [page('서부환경공단','자원 순환\n수질 관리'),'환경 관리·기술 지원'],
  [page('저작권보호원','긴급차단·접속차단\n침해 대응\n심의 결과'),'저작권 등록·보호 지원'],
  [page('새봄도서관','소장자료 조회\n희망도서 신청'),'도서관·학술 자료'],
  [page('새봄시청','전자민원\n지방세 납부\n주민센터','example.go.kr/www/index.do'),'행정·민원 서비스'],
  [page('기술기획평가원','사업관리\n정보공개','example.re.kr/main.web'),'공공 연구·기술개발'],
] as const;

test('기관명과 서로 다른 업무 근거를 결합하고 신청 버튼의 존재를 추정하지 않는다',()=>{
  for(const [data,label] of records){
    const decision=reviewIndustry(data);
    assert.equal(decision.status,'matched',label);
    assert.equal(decision.label,label);
    assert.ok(decision.evidence.length>=3);
    assert.ok(decision.evidence.every(v=>v.url===data.url&&[data.title,...data.bodyText.split('\n')].includes(v.text)));
    const purpose=analyzeWebsitePurpose({...data,industryDecision:decision});
    assert.equal(purpose.kind,'public_service');
    assert.equal(purpose.goal.observed,false);
  }
});

test('지주·투자·직접 운영 사업부를 구별해 한 제품이 전체 기업을 대신하지 않게 한다',()=>{
  for(const data of [
    page('새봄홀딩스','투자 정보\n재무 현황\n계열사 소개','example.com/ko/main.do'),
    page('새봄산업','사업 안내\n에너지솔루션 부문\n첨단소재 부문\n식품','example.co.kr/'),
    page('새봄','사업영역\n수산사업\n식품사업\n경영실적','example.kr/'),
    page('가상서비스','사업소개\n자회사 새봄의 부동산 시설 운영\n투자정보','example.kr/'),
    page('가상 Holdings','글로벌 브랜드 포트폴리오\n다양한 브랜드가 협력합니다','example.com/'),
    {...page('새봄투자','주요 사업\nInvestor Relations\n주주총회'),description:'성장 잠재력이 높은 기업들에 투자합니다.'},
  ]){
    const d=reviewIndustry(data);
    assert.equal(d.status,'matched',data.title);
    assert.equal(d.label,'기업집단·복수 사업',data.title);
    assert.ok(new Set(d.evidence.map(v=>v.text)).size>=3);
  }
});

test('고객·협력사 목록, 유사 메뉴, 기사와 수집 제한은 사업 증거가 아니다',()=>{
  const holding=page('새봄홀딩스','계열사\n투자정보\n지배구조');
  for(const data of [
    page('새봄테크노파크','지원사업\n지원 사업\n지원사업 공고'),
    page('새봄도서관','관리자\n회원정보'),
    page('미래연구원','연구성과\n연구분야','example.com/'),
    page('테크노파크 구축사례',tech.bodyText),
    page('단일기업','사업 현황\n타이어\nTechnology\n미디어\nIR'),
    page('세미컨덕터','그룹사 바로가기\n미래그룹\n투자정보'),
    page('가상홀딩스','회사소개\n오시는 길'),
    page('가상홀딩스','협력사\n계열사\n투자정보\n지배구조'),
    page('예시기업','사업소개\n환경\n전자\nGovernance'),
    page('가상그룹 계열사','사업소개\n투자정보\n경영실적'),
    page('예시그룹','사업소개\n지배구조\n투자정보\n장바구니'),
    {...holding,collectionNotice:'접근 제한'},
    {...holding,finalUrl:'https://other.co.kr/'},
    ...['news/main','products/main','view?articleId=14','?boardId=1','jobs/','partners/'].map(path=>page(holding.title,holding.bodyText,'example.co.kr/'+path)),
  ])assert.equal(organizationEvidence(data),undefined,data.title+' '+data.url);
});

test('저장된 공공 안내는 원문 내 업무 근거로만 구체화한다',()=>{
  const capturedAt='2026-12-15T12:00:00.000Z';
  const report=MarketingReportSchema.parse({...fixture,url:tech.url,siteDiagnostics:undefined,sitePurpose:undefined,productContext:undefined,
    industryDecision:{status:'page_type',kind:'public_service',label:'공공기관 안내·자료',sourceUrl:tech.url,evidence:[]},
    pageEvidence:{...tech,version:1,requestedUrl:tech.url,capturedAt,bodyTruncated:false}});
  const saved=reconcileStoredIndustry(report);
  assert.equal(saved.industryDecision?.status,'matched');
  assert.equal(saved.industryDecision.label,'기업 지원·산업 진흥');
  assert.equal(saved.sitePurpose?.capturedAt,capturedAt);
  assert.equal(saved.overallScore,report.overallScore);
  assert.ok(MarketingReportSchema.safeParse(saved).success);
  assert.deepEqual(reconcileStoredIndustry(saved).industryDecision,saved.industryDecision);
});
