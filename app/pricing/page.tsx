import LabLinks from '@/components/LabLinks';
import React from 'react';
import type { Metadata } from 'next';
import ScannerFrame from '@/components/report/ScannerFrame';
import ScannerIcon from '@/components/report/ScannerIcon';
import PlanFinder from '@/components/pricing/PlanFinder';
import PricingReportPreview from '@/components/pricing/PricingReportPreview';
import {agencyBenefit,agencyPlanId,planInquiryHref} from '@/lib/pricing';
import './plans.css';

export const metadata: Metadata = {
  title: '이용요금 | 마케팅스캐너',
  description: '1회 진단 4,900원부터, 월 15회·30회·100회 이용권과 대량 이용 안내. 진짜마케팅 네이버/메타 광고 대행 시 마케팅스캐너 무료 제공.',
};

const questions = [
  { title:'진단 도구는 어떤 이용권에서 쓸 수 있나요?',answer:'예시와 5초 테스트는 무료입니다. 월 이용권은 계정에 열린 기능에 따라 직접 비교, 광고 문구 대조, 건강검진과 업종 벤치마크를 이용할 수 있습니다. 직접 비교는 성공 시 경쟁사 분석 1회, 광고 이미지 인식은 성공 시 상세 분석 1회를 사용합니다. 문구 직접 입력과 기록 열람은 종합 진단 횟수를 사용하지 않습니다.' },
  { title: '진단 1회는 어떤 기준인가요?', answer: 'URL 1개를 새로 분석해 종합 진단 결과를 만들면 1회로 계산합니다. 같은 사이트라도 다른 페이지를 진단하거나, 수정 후 새로 진단하면 각각 1회에 해당합니다. 분석 실패는 진단 횟수에서 차감하지 않습니다.' },
  { title: 'PDF는 어떤 이용권에 포함되나요?', answer: 'PDF 포함 1회 진단권과 모든 월 이용권에 포함됩니다. PDF 미포함 1회 진단권은 화면에서 결과를 확인하는 상품입니다. 기존 보고서의 PDF 재다운로드는 새 진단 횟수에 포함되지 않습니다.' },
  { title: '월 이용권은 어떻게 시작하나요?', answer: '필요한 이용권으로 문의해 주세요. 이용 기간과 제공 횟수를 확인한 뒤 계정 승인 절차를 안내합니다. 문의 접수만으로 결제가 진행되지는 않습니다.' },
  { title: '광고 대행 고객은 무료로 이용할 수 있나요?', answer: '진짜마케팅에서 네이버/메타 광고를 대행하는 고객에게 마케팅스캐너를 무료로 제공합니다. 이용 계정과 제공 범위는 담당자를 통해 안내받으실 수 있습니다.' },
  { title: '보고서는 얼마나 보관되나요?', answer: '공유 보고서는 최초 보관 후 최대 7일간 열람할 수 있습니다. PDF 포함 이용권은 보관 기간 내 필요한 보고서를 다운로드해 주세요.' },
];

export default function PricingPage(){
  return <ScannerFrame>
    <PlanFinder/>
    <aside className="sp-agency sf-panel">
      <span><ScannerIcon name="spark" size={25}/></span>
      <div><p>진짜마케팅 광고 대행 고객 혜택</p><h2>{agencyBenefit}</h2></div>
      <a className="sf-btn" href={planInquiryHref(agencyPlanId)+'#inquiry-request'}>광고 대행 문의 <ScannerIcon name="arrow" size={17}/></a>
    </aside>
    <PricingReportPreview/>
    <section className="sp-sample sf-panel">
      <div className="sf-caption"><ScannerIcon name="compare"/>마케팅 · SEO · GEO 종합 진단</div>
      <h2>내 업종에 맞는 진단을 먼저 체험하세요</h2>
      <p>실제 진단은 업종과 주소에 따라 공공데이터를 대조합니다. 가상 사례에서 결과와 수정 요청서까지 확인해 보세요.</p>
      <div className="sp-sources">{([['clinic','심평원 병원정보','hira'],['education','소진공 상가정보','store'],['food','행안부 인허가','permit']] as const).map(([icon,title,kind])=>
        <a key={kind} href={'/sample#public-'+kind}><ScannerIcon name={icon} size={21}/>{title}<ScannerIcon name="arrow" size={16}/></a>)}</div>
      <a href="/sample" className="sf-btn sf-primary">6개 업종 진단 체험 <ScannerIcon name="arrow" size={17}/></a>
    </section>
    <LabLinks title="진단 도구 미리 보기"/>
      <section className="sp-faq" aria-labelledby="pricing-faq-heading">
      <header className="sf-heading"><h2 id="pricing-faq-heading">이용 전 자주 묻는 질문</h2></header>
      <div className="sf-panel">{questions.map(q=><details key={q.title}><summary>{q.title}<ScannerIcon name="chevron"/></summary><p>{q.answer}</p></details>)}</div>
    </section>
    <div className="sp-end"><a className="sf-btn" href="#sf-main">이용권 다시 선택</a><a className="sf-btn sf-primary" href="/inquiry#inquiry-request">이용 문의 <ScannerIcon name="arrow" size={16}/></a></div>
  </ScannerFrame>;
}
