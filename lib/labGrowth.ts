import type { Count } from './lab';
import { rate } from './lab';
export function memoryChange(a: Count, b: Count, i: number) {
  const before = a.n ? rate(a.hits[i], a.n) : null,
    after = b.n ? rate(b.hits[i], b.n) : null;
  return { before, after, gap: before === null || after === null ? null : after - before };
}
export function calendarEntry(day: number, hour: number, now = Date.now()) {
  if (!Number.isInteger(day) || day < 1 || day > 28 || !Number.isInteger(hour) || hour < 9 || hour > 20)
    throw Error('알림 날짜와 시간을 확인하세요.');
  const kst = new Date(now + 9 * 3600000);
  const at = (month: number) => Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth() + month, day, hour - 9);
  const start = at(0) > now ? at(0) : at(1);
  const iso = (t: number) => new Date(t).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const href = 'https://www.mktscanner.com/lab#health/run';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'PRODID:-//MKTScanner//Monthly check//KO',
    'BEGIN:VEVENT',
    'UID:monthly-scan-' + day + '-' + hour + '@mktscanner.com',
    'DTSTAMP:' + iso(now),
    'DTSTART:' + iso(start),
    'DURATION:PT15M',
    'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + day,
    'SUMMARY:마케팅스캐너 월간 건강검진',
    'URL:' + href,
    'DESCRIPTION:같은 주소로 다시 진단해 보세요.\\n' + href,
    'BEGIN:VALARM',
    'TRIGGER:PT0S',
    'ACTION:DISPLAY',
    'DESCRIPTION:마케팅 건강검진을 시작하세요.',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return {
    start,
    content: lines
      .map((l) => {
        let s = '',
          n = 0;
        for (const c of l) {
          const size = new TextEncoder().encode(c).length;
          if (n + size > 74) {
            s += '\r\n ';
            n = 1;
          }
          n += size;
          s += c;
        }
        return s;
      })
      .join('\r\n'),
  };
}
export const growthEvents = ['card', 'calendar', 'demo', 'public'] as const;
export type ShareSummary = {
  title: string;
  metric: string;
  caption: string;
  lines: [string, number][];
  demo: boolean;
  unit?: string;
  note?: string;
};
