import React from 'react';
import type {Metadata} from 'next';
import BrandHeader from '@/components/BrandHeader';
import {getSiteUrl} from '@/lib/siteConfig';
import SampleExperience from './SampleExperience';

const title = '업종별 진단 체험 | 마케팅스캐너';
const description = '식품몰부터 기업 서비스까지, 업종별 첫 화면과 행동 버튼을 비교하고 담당자에게 전달할 수정 요청서를 직접 만들어 보세요.';
export const metadata:Metadata = {
  title, description, alternates:{canonical:getSiteUrl() + '/sample'},
  openGraph:{title, description, url:getSiteUrl() + '/sample', locale:'ko_KR', type:'website'},
};

export default function SamplePage() {
  return <div className="scanner-home-page">
    <BrandHeader landing accountMenu={<a href="/login">로그인</a>}/>
    <main className="mss-main" id="scanner-start" tabIndex={-1}>
      <div className="mss-intro">
        <p className="mss-eyebrow">업종별 진단 체험</p>
        <h1>광고를 켜기 전,<br/><em>어떤 문장</em>부터 바꿀까요?</h1>
        <p>업종을 고르고 수정 전후를 비교해 보세요. <br/>로그인과 진단 횟수 차감이 없는 가상 사례입니다.</p>
      </div>
      <SampleExperience/>
      <div className="mss-cta">
        <h2>우리 홈페이지에서 확인해 보세요</h2>
        <p>이용 승인을 받은 계정으로 홈페이지 주소를 입력하면 실제 진단을 시작할 수 있습니다.</p>
        <div className="msb-buttons">
          <a className="msb-btn is-primary" href="/inquiry">진단 이용 문의</a>
          <a className="msb-btn" href="/#scanner-start">진단 화면으로</a>
        </div>
      </div>
    </main>
    <footer className="mss-footer">진짜마케팅 · 마케팅스캐너</footer>
  </div>;
}
