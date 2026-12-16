import { badgeById } from '@/lib/saas/labBadge';
import { activityDay } from '@/lib/saas/activity';
export const dynamic = 'force-dynamic';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const badge = await badgeById((await params).id).catch(() => null);
  const date = badge ? activityDay(badge.at).replaceAll('-', '.') : '공개 종료';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 242 56" width="242" height="56" role="img" aria-label="마케팅스캐너 진단 기록 ${date}"><rect width="242" height="56" rx="13" fill="${badge ? '#102e5c' : '#47566b'}"/><g stroke="#78f0db" stroke-linecap="round" fill="none" stroke-width="2.6"><circle cx="28" cy="28" r="14"/><path d="${badge ? 'M21 28l5 5 9-10' : 'M22 28h12'}"/></g><g font-family="sans-serif"><text x="54" y="24" font-size="15" font-weight="700" fill="white">마케팅스캐너</text><text x="54" y="42" font-size="12" fill="#b9e7ff">진단 기록 · ${date}</text></g><path d="M211 33l10-10m-9 0h9v9" fill="none" stroke="#78f0db" stroke-width="2"/></svg>`;
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  });
}
