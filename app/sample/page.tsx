import LabLinks from '@/components/LabLinks';
import React from 'react';
import type {Metadata} from 'next';
import BrandHeader from '@/components/BrandHeader';
import ScannerIcon from '@/components/report/ScannerIcon';
import {getSiteUrl} from '@/lib/siteConfig';
import {publicSampleReports} from '@/lib/sampleReport';
import {publicMarkupExamples} from '@/lib/sampleMarkup';
import {samplePublicData} from '@/lib/samplePublicData';
import SampleExperience from './SampleExperience';

const title = '업종별 진단 체험 | 마케팅스캐너';
const description = '심평원 병원정보와 상가·인허가 자료의 대조 과정을 체험하세요. 17개 시도 공표 자료와 6개 업종의 가상 사이트에서 수정 전후 40개 점검 결과를 비교할 수 있습니다.';
export const metadata:Metadata = {
  title, description, alternates:{canonical:getSiteUrl() + '/sample'},
  openGraph:{title, description, url:getSiteUrl() + '/sample', locale:'ko_KR', type:'website'},
};

export default function SamplePage() {
  return <div className="scanner-home-page mss-page">
    <BrandHeader landing accountMenu={<a href="/login">로그인</a>}/>
    <main className="mss-main" id="scanner-start" tabIndex={-1}>
      <SampleExperience publicData={samplePublicData()} reports={publicSampleReports()} examples={publicMarkupExamples()}/>
      <LabLinks title="비교부터 재진단까지, 다섯 가지 도구"/>
      <section className="mss-paid" id="mss-plans" tabIndex={-1} aria-labelledby="mss-plan-title">
        <div className="mss-paid-inner">
          <div className="mss-paid-icon"><ScannerIcon name="lock" size={23}/> 유료 플랜</div>
          <h2 id="mss-plan-title">우리 사이트, 어디를 어떻게 고칠까요?</h2>
          <p>내 URL의 점검 근거(AS-IS)와 항목별 실행안(TO-BE)을 함께 확인하세요. 먼저 고칠 부분부터 수정 방법과 적용 후 확인할 점까지 안내합니다.</p>
          <div className="msb-buttons">
            <a className="msb-btn is-primary" href="/pricing">이용요금 보기 <ScannerIcon name="arrow"/></a>
            <a className="msb-btn" href="/inquiry">진단 이용 문의</a>
          </div>
          <a className="mss-access" href="/#scanner-start">이용 중이라면 내 사이트 진단하기 <ScannerIcon name="arrow" size={16}/></a>
        </div>
        <div aria-hidden="true" className="mss-locked-art">
          <div className="mss-paper">{[.82,.38,.64,.95,.51].map(f=><div key={f}><i/><b style={{width:f*66+'%'}}/><span/></div>)}</div>
          <span><ScannerIcon name="lock" size={30}/></span>
        </div>
      </section>
    </main>
    <footer className="mss-footer">진짜마케팅 · 마케팅스캐너</footer>
  </div>;
}
