import Link from 'next/link';
import { agencyBenefit, formatWon, scannerPlans } from '@/lib/pricing';

export default function LandingPricing() {
  return (
    <section className="scanner-pricing-summary" aria-labelledby="scanner-pricing-heading">
      <div className="scanner-pricing-summary-copy">
        <h2 id="scanner-pricing-heading">이용요금</h2>
        <p className="home-rates"><span>1회 <strong>{formatWon(scannerPlans[0].price)}원</strong>부터</span><span>월 {scannerPlans[2].count}회 <strong>{formatWon(scannerPlans[2].price)}원</strong>부터</span></p>
        <small>부가세 포함 · 1회 기본권은 PDF 미포함, 월 이용권은 PDF 포함</small>
      </div>
      <p className="scanner-pricing-benefit"><span aria-hidden="true">✓</span>{agencyBenefit}</p>
      <Link className="scanner-pricing-summary-link" href="/pricing">요금제 비교하기 <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
