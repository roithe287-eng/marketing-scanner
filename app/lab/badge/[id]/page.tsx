import ScannerFrame from '@/components/report/ScannerFrame';
import { badgeById } from '@/lib/saas/labBadge';
import { activityDay } from '@/lib/saas/activity';
import '../../lab.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: '진단 기록 확인 | 마케팅스캐너', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const badge = await badgeById((await params).id).catch(() => null);
  return (
    <ScannerFrame>
      <div className="ml ml-participant">
        <section className="sf-night ml-join">
          <span className="ml-kicker">마케팅스캐너 · 진단 기록</span>
          {badge ? (
            <>
              <h1>{badge.host}</h1>
              <p>진단일 {activityDay(badge.at)} · 한국 시간</p>
              <p>{activityDay(badge.expires - 1)}까지 공개</p>
            </>
          ) : (
            <h1>현재 확인할 수 없는 배지입니다</h1>
          )}
          <a href="/sample#tool-health" className="sf-btn">
            건강검진 예시 보기
          </a>
        </section>
        <p className="ml-tip">
          배지에 연결된 도메인과 방문한 사이트 주소를 비교하세요. 진단 사실만 표시하며 사이트의 품질이나
          소유권을 인증하지 않습니다.
        </p>
      </div>
    </ScannerFrame>
  );
}
