import {QuickImage} from './report/ReadImage';
import LabLinks from '@/components/LabLinks';
import ScannerIcon from './report/ScannerIcon';
import LandingScan from './LandingScan';
import type {ReactNode} from 'react';
import UrlForm from '@/components/UrlForm';
import ScanNotice from '@/components/ScanNotice';
import LandingReportFeatures from '@/components/LandingReportFeatures';
import LandingPricing from '@/components/LandingPricing';
import LandingActivityPanel from '@/components/LandingActivity';

type Props = {
  onSubmit: (url: string, questions?: string[]) => void;
  loading: boolean;
  allowed?: boolean;
  checking?: boolean;
  compact?: boolean;
  singleUse?: boolean;
  imageAccess?: "metered"|"unlimited";
  showOverview?: boolean;
  submittedUrl?: string;
  feedback?: ReactNode;
};
const capabilities = [
  {title:'검색·AI 노출', icon:'search', target:'search'},
  {title:'경쟁사 비교', icon:'compare', target:'competition'},
  {title:'문구 개선', icon:'edit', target:'rewrite'},
] as const;

// A previous visit may have folded the card. Open it before native anchor navigation.
function revealFeature(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const card = document.getElementById(event.currentTarget.hash.slice(1));
  const details = card?.querySelector('details');
  if (details) details.open = true;
}

export default function LandingHero({ imageAccess, onSubmit, loading, allowed = false, checking = false, compact = false, singleUse = false, showOverview = !compact, submittedUrl, feedback }: Props) {
  return <section className={`scanner-landing scanner-landing--gate${compact ? ' scanner-landing--compact' : ''}`} aria-labelledby="scanner-heading">
    <div className="jm-container">
      <div className="scanner-gate-hero">
        <div className="scanner-gate-copy">
          {compact ? <h2 id="scanner-heading">{loading ? '사이트 진단 중' : '다른 웹사이트 진단하기'}</h2> : <>
            <h1 id="scanner-heading">우리 사이트,{' '}<em className="scanner-gate-emphasis">어디부터 바꿀까요?</em></h1>
            {showOverview && <ul className="scanner-gate-capabilities" aria-label="진단 항목 바로가기">
              {capabilities.map(item => <li key={item.target}>
                <a className="scanner-capability-link" onClick={revealFeature} href={`#scanner-feature-${item.target}`}>
                  <ScannerIcon name={item.icon} size={19}/>{item.title}
                </a>
              </li>)}
            </ul>}
          </>}
        </div>
        <div className="scanner-gate-stage" data-directory={allowed && !loading && !checking && !compact ? 'inline' : undefined}>
          {!compact && <LandingScan loading={loading}/>}
          <div className="scanner-gate-entry" id="scanner-start" tabIndex={-1}>
            {checking ? <div className="scanner-entry-checking" role="status" aria-live="polite">이용 권한 확인 중</div> : allowed ? <UrlForm showOptions={compact} onSubmit={onSubmit} loading={loading} singleUse={singleUse} submittedUrl={submittedUrl} feedback={feedback} /> : <div className="scanner-url-form scanner-gated-form">
              <div className="scanner-url-row">
                <div className="scanner-url-input scanner-gated-input"><ScannerIcon name="scan" size={24}/><span>이용 승인 후 URL을 진단할 수 있어요.</span></div>
                <a href="/inquiry" className="jm-button scanner-submit">진단 이용 문의<span aria-hidden="true">→</span></a>
              </div>
              {feedback}
              <div className="scanner-entry-help">{showOverview && !loading && <a className="mss-start" href="/sample">6개 업종 미리보기 <span aria-hidden="true">→</span></a>}<a href="/login">기존 계정 로그인 <span aria-hidden="true">→</span></a></div>
            </div>}
          </div>
          <ScanNotice inline={!compact} />
        </div>
      </div>
      {showOverview&&!loading&&imageAccess&&<QuickImage unlimited={imageAccess==='unlimited'}/>}
      {showOverview && !loading && <LabLinks home/>}
      {showOverview && <LandingActivityPanel />}
      {showOverview && <div className="scanner-gate-details">
        <LandingReportFeatures />
        <LandingPricing />
      </div>}
    </div>
  </section>;
}
