import React from 'react';
import './scanner-frame.css';

export default function ScannerFrame({admin=false,children}:{admin?:boolean;children:React.ReactNode}){
  return <div className={'sf-page scanner-home-page '+(admin?'sf-admin':'sf-price')}>
    <header className="scanner-home-header">
      <a className="scanner-skip-link" href="#sf-main">본문으로 건너뛰기</a>
      <div className="jm-container scanner-home-header-bar">
        <a href="/" className="scanner-home-wordmark">마케팅스캐너<small>by 진짜마케팅</small></a>
        <nav className="scanner-home-header-actions" aria-label="서비스 메뉴">
          <a href="/sample">진단 체험</a>
          {admin?<a href="/pricing">이용요금</a>:<a href="https://qz86j.channel.io/home" target="_blank" rel="noopener noreferrer" aria-label="1:1 문의 · 채널톡 새 창">1:1 문의</a>}
        </nav>
      </div>
    </header>
    <main className={'sf-main'+(admin?' access-shell access-wide':'')} id="sf-main" tabIndex={-1}>{children}</main>
    <footer className="access-footer"><a href="/">마케팅스캐너</a><a href="/notice">진단 이용 안내</a><a href="/privacy">개인정보·이용 기록 안내</a><a href={process.env.NEXT_PUBLIC_BRAND_URL||'https://prorealmkt.com'} target="_blank" rel="noopener noreferrer">진짜마케팅 ↗</a></footer>
  </div>;
}
