/**
 * Run with node --import tsx scripts/check-service-evidence.ts.
 * Generated test inputs, not production observations or additional crawls.
 */
import {serviceDecision} from '../lib/serviceEvidence';
import {analyzeWebsitePurpose} from '../lib/websitePurpose';
import {services} from '../lib/serviceProfiles';
import {nonCommercePlaybook} from '../lib/nonCommercePlaybook';

const vocabulary:Record<string,[string,string]>={
  architecture:['건축사사무소|건축연구소|건축설계 전문|건축 설계 회사|건축 설계 사무소','주택 설계|사옥 설계|공간 설계|건축 감리|건축 프로젝트'],
  counselling:['심리상담센터|심리 상담소|심리상담연구소|심리상담 전문|심리 상담 서비스','개인상담|집단상담|진로상담|가족상담|심리검사'],
  pet_care:['강아지 호텔|반려견 돌봄|애견 유치원|반려견 위탁|펫 호텔','보호자 상담|예방접종|반려견 미용|등하원|데이케어'],
  translation:['통번역|통역 전문|번역회사|통역·번역|전문 번역','동시통역|순차통역|문서 번역|지원 언어|콘텐츠 현지화'],
  cold_storage:['냉동창고 시공|저온저장고 설치|냉장창고 제작|냉동 설비 설치|저온 저장 설비 시공','냉동기|현장 실측|냉매 배관|제어설비|유니트쿨러'],
  video_production:['영상제작사|영상 제작 업체|영상제작 전문|기업 영상 제작|홍보영상 제작','모션그래픽|드론 촬영|촬영과 편집|브랜드 필름|다큐멘터리'],
  photo_studio:['사진·영상 스튜디오|사진 영상 촬영 스튜디오|프로필 영상 스튜디오|사진관 영상 촬영|사진&영상 스튜디오','프로필 촬영|룩북|보정 컷|촬영 시간|촬영 예약'],
  shared_office:['공유오피스|공유 오피스|비상주 사무실|소호 사무실|소호사무실','독립실|회의실|자유석|현장 투어|사업자 주소'],
};
const url='https://sample.example/';
const endings=[' 제공 범위입니다.',' 관련 세부 절차입니다.',' 항목을 비교해 보세요.',' 이용 기준입니다.',' 담당자와 일정을 정합니다.'];
const noise=['주요 고객사: 대학병원','사용 후기: 호텔에 다녀왔어요.','인근 시설: 치과와 약국','제휴사: 인테리어 업체','협력사: 광고 대행사'];
const actions=['상담 신청','견적 문의','예약하기','제휴문의','공지사항'];
const counts:Record<string,number>={};let n=0,errors=0,confirmed=0;
const unique=new Set<string>();
for(const s of services){
  const [a,b]=vocabulary[s.id];
  for(const name of a.split('|'))for(const item of b.split('|'))for(const ending of endings)
  for(const other of noise)for(const action of actions)for(const mode of ['body','linked','external','portfolio']){
    const text=item+ending,own=mode==='body'||mode==='linked';
    const input={url,finalUrl:url,title:'푸른 '+name,description:'',h1:[],h2:[],ctaButtons:[action],
      bodyText:mode==='body'?text+'\n'+other:other,
      businessDocuments:mode==='body'?[]:[{source:'merchant_html' as const,url:mode==='external'?'https://other.example/service':url+'service',
        title:'서비스 소개',capturedAt:'2026-12-15T00:00:00Z',sections:[{heading:mode==='portfolio'?'고객사 포트폴리오':'이용 안내',text}]}]};
    unique.add(JSON.stringify(input));
    const d=serviceDecision(input);
    let ok=!d;
    if(own){
      const p=d?.status==='matched'?analyzeWebsitePurpose({...input,industryDecision:d}):null;
      ok=!!(d?.status==='matched'&&d.category===s.category&&d.label===s.label&&p?.kind==='service'&&
        p.goal.observed===actions.slice(0,3).includes(action)&&p.checks.length===5&&
        nonCommercePlaybook(p).id===s.id&&d.evidence.some(e=>e.text===text&&e.url===(mode==='body'?url:url+'service')));
      if(ok)confirmed++;
    }
    if(!ok&&errors++<6)console.error(s.id,name,item,mode,action,d?.status);
    if(ok)counts[mode]=(counts[mode]||0)+1;
    n++;
  }
}
console.log(JSON.stringify({n,unique:unique.size,confirmed,counts,errors}));
if(errors||n!==100000||unique.size!==n)process.exitCode=1;
