import { unstable_cache } from 'next/cache';
import { publicSnapshot, sectors, publicRow } from '@/lib/publicLab';
import { getSiteUrl } from '@/lib/siteConfig';
import ScannerFrame from '@/components/report/ScannerFrame';
import PublicIndustry from './PublicIndustry';
import '../lab.css';
export const metadata = {
  title: '업종별 마케팅 공개 리포트 | 마케팅스캐너',
  description:
    '의료, 뷰티, 커머스, 법률, 외식, 교육, 부동산, 제조 8개 업종의 마케팅 점검 기준과 최근 90일 진단 표본을 확인하세요.',
  alternates: { canonical: getSiteUrl() + '/lab/industry' },
};
export const dynamic = 'force-dynamic';
const snapshot = unstable_cache(
  publicSnapshot,
  ['ms-public-bench-v1', process.env.VERCEL_ENV || 'local', process.env.OPENAI_MODEL || 'gpt-4.1-mini'],
  { revalidate: 3600 }
);
export default async function Page() {
  const stats = await snapshot().catch(() => ({
    at: Date.now(),
    rows: sectors.map((s) => publicRow(s, null, '')),
  }));
  return (
    <ScannerFrame>
      <PublicIndustry {...stats} />
    </ScannerFrame>
  );
}
