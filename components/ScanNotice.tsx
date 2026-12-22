import React from 'react';
import {REPORT_NOTICE_SHORT, REPORT_USAGE_ITEMS} from '@/lib/reportNotice';
import './scan-notice.css';

export function ScanNotice({result = false, inline = false}: {result?: boolean; inline?: boolean}) {
  const heading = result ? '결과 이용 안내' : '진단 전 이용 안내';
  return (
    <aside className="scan-notice" data-scan-notice={result ? 'result' : 'entry'} aria-label={heading}>
      <details>
        <summary>
          <span className="scan-notice-title">
            <svg viewBox="0 0 20 20" width="18" height="18" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="8" />
              <path d="M10 9v5m0-9v2" />
            </svg>
            {heading}
          </span>
          <span className="scan-notice-toggle">
            <span>자세히 보기</span><span>접기</span>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m3 6 5 5 5-5" />
            </svg>
          </span>
          <span className="scan-notice-lead">{REPORT_NOTICE_SHORT}</span>
        </summary>
        {inline && <p className="scan-notice-intro">{REPORT_NOTICE_SHORT}</p>}
        <dl>
          {REPORT_USAGE_ITEMS.map(({title, text}) => (
            <div key={title}><dt>{title}</dt><dd>{text}</dd></div>
          ))}
        </dl>
        <div className="scan-notice-links">
          <a href="/notice" target="_blank" rel="noopener noreferrer" aria-label="진단 이용 안내 전문 새 창에서 열기">
            진단 이용 안내 전문 <span aria-hidden="true">↗</span>
          </a>
          <a href="/privacy" target="_blank" rel="noopener noreferrer" aria-label="개인정보·이용 기록 안내 새 창에서 열기">
            개인정보·이용 기록 안내 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </details>
    </aside>
  );
}

export default ScanNotice;
