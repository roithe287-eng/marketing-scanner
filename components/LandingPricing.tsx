import Link from 'next/link';
import { agencyBenefit, formatWon, scannerPlans } from '@/lib/pricing';

export default function LandingPricing() {
  return (
    <section className="scanner-pricing-summary" aria-labelledby="scanner-pricing-heading">
      <div className="scanner-pricing-summary-copy">
        <div className="home-price-title">
          <h2 id="scanner-pricing-heading">이용요금</h2>
          <small>부가세 포함</small>
        </div>
        <dl className="home-rates">
          {[scannerPlans[0], scannerPlans[2]].map(plan => (
            <div key={plan.id}>
              <dt>{plan.monthly ? `월 ${plan.count}회` : '1회 기본권'}</dt>
              <dd>
                <strong>{formatWon(plan.price)}원</strong>부터
                <small>{plan.pdf ? 'PDF 포함' : 'PDF 미포함'}</small>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="scanner-pricing-benefit"><span aria-hidden="true">✓</span>{agencyBenefit}</p>
      <Link className="scanner-pricing-summary-link" href="/pricing">요금제 비교하기 <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
