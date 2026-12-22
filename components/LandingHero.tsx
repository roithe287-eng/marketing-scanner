import LabLinks from '@/components/LabLinks';
import ScannerIcon from './report/ScannerIcon';
import Image from 'next/image';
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
  showOverview?: boolean;
  submittedUrl?: string;
  feedback?: ReactNode;
};
const capabilities = [
  {title:'검색·AI',detail:'AI가 우리 페이지를 인용할까요?',kind:'search',target:'citation'},
  {title:'경쟁사 비교',detail:'경쟁사는 무엇을 강조할까요?',kind:'comparison',target:'competition'},
  {title:'수정·실행',detail:'어떤 문장부터 바꿀까요?',kind:'rewrite',target:'rewrite'},
] as const;

// A previous visit may have folded the card. Open it before native anchor navigation.
function revealFeature(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const card = document.getElementById(event.currentTarget.hash.slice(1));
  const details = card?.querySelector('details');
  if (details) details.open = true;
}

function CapabilityIcon({kind}:{kind:typeof capabilities[number]['kind']}) {
  return <svg aria-hidden="true" width="36" height="36" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {kind==='search' ? <><circle cx="13.5" cy="13.5" r="10"/><path d="m21 21 8 8"/></> : kind==='comparison' ? <><path d="M4 19h5v10H4zM13.5 11h5v18h-5zM23 3h5v26h-5z"/></> : <><path d="m5 21 17-17a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3L11 27l-8 2 2-8Z"/><path d="m19 7 6 6M5 21l6 6"/></>}
  </svg>;
}
export default function LandingHero({ onSubmit, loading, allowed = false, checking = false, compact = false, singleUse = false, showOverview = !compact, submittedUrl, feedback }: Props) {
  return <section className={`scanner-landing scanner-landing--gate${compact ? ' scanner-landing--compact' : ''}`} aria-labelledby="scanner-heading">
    <div className="jm-container">
      <div className="scanner-gate-hero">
        <div className="scanner-gate-copy">
          {compact ? <h2 id="scanner-heading">{loading ? '사이트 진단 중' : '다른 웹사이트 진단하기'}</h2> : <><h1 id="scanner-heading"><span>한 번의 진단,</span><strong>다음 행동은 <em className="scanner-gate-emphasis">선명하게</em><span className="scanner-gate-period">.</span></strong></h1>
          <p>URL 하나로 검색·AI 노출부터 바꿀 문장까지.</p></>}
        </div>
        <div className="scanner-gate-stage">
          {!compact && <div className="scanner-gate-art" aria-hidden="true">
            <Image src="/images/scanner-gate.webp" alt="" width={1942} height={809} priority sizes="(max-width: 1440px) 100vw, 1400px" />
          </div>}
          <div className="scanner-gate-entry" id="scanner-start" tabIndex={-1}>
            {checking ? <div className="scanner-entry-checking" role="status" aria-live="polite">진단 이용 권한을 확인하고 있습니다.</div> : allowed ? <UrlForm showOptions={compact} onSubmit={onSubmit} loading={loading} singleUse={singleUse} submittedUrl={submittedUrl} feedback={feedback} /> : <div className="scanner-url-form scanner-gated-form">
              <div className="scanner-url-row">
                <div className="scanner-url-input scanner-gated-input"><ScannerIcon name="scan" size={24}/><span>이용 승인 후 URL 진단을 시작할 수 있습니다.</span></div>
                <a href="/inquiry" className="jm-button scanner-submit">진단 이용 문의<span aria-hidden="true">→</span></a>
              </div>
              {feedback}
              <div className="scanner-entry-help">{showOverview && !loading && <a className="mss-start" href="/sample">로그인 없이 6개 업종 둘러보기 <span aria-hidden="true">→</span></a>}<a href="/login">기존 계정으로 로그인 <span aria-hidden="true">→</span></a></div>
            </div>}
          </div>
          <ScanNotice />
        </div>
        {showOverview && <ol className="scanner-gate-capabilities" aria-label="진단 결과에서 확인할 내용">
          {capabilities.map(item=><li key={item.kind}><a className="scanner-capability-link" onClick={revealFeature} href={`#scanner-feature-${item.target}`}>
            <CapabilityIcon kind={item.kind}/><strong>{item.title}</strong>
            <span className="scanner-capability-question">{item.detail}</span>
          </a></li>)}
        </ol>}
      </div>
      {showOverview && !loading && <LabLinks home run={allowed && !singleUse}/> }
      {showOverview && <LandingActivityPanel />}
      {showOverview && <div className="scanner-gate-details">
        <LandingReportFeatures />
        <LandingPricing />
      </div>}
    </div>
  </section>;
}
