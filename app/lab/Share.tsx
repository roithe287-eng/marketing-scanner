'use client';
import React, { useEffect, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { calendarEntry, type ShareSummary } from '@/lib/labGrowth';
import { postLab, message } from '@/lib/labClient';
import { getSiteUrl } from '@/lib/siteConfig';
import { stamp } from '@/lib/lab';
import { Copy } from './Parts';

export const grow = (event: 'calendar' | 'card' | 'demo' | 'public') =>
  void postLab({ action: 'growth', event }).catch(() => {});
function save(link: string, name: string) {
  const a = document.createElement('a');
  a.href = link;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}
async function render(data: ShareSummary, portrait: boolean) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = portrait ? 1350 : 1080;
  const g = c.getContext('2d');
  if (!g) throw Error('이미지를 만들 수 없습니다. 다른 브라우저에서 시도하세요.');
  const family = getComputedStyle(document.querySelector('.ml') || document.body).fontFamily;
  await document.fonts.ready;
  const text = (
    v: string,
    x: number,
    y: number,
    n: number,
    color = '#fff',
    weight = 730,
    align: CanvasTextAlign = 'left',
    limit = 920
  ) => {
    g.fillStyle = color;
    g.textAlign = align;
    g.font = weight + ' ' + n + 'px ' + family;
    g.fillText(v, x, y, limit);
  };
  const rect = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    if (w <= 0) return;
    g.fillStyle = color;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
    g.fill();
  };
  const ink = '#102e5c',
    blue = '#1745d1',
    mint = '#78f0db',
    delta = portrait ? 120 : 0;
  const grad = g.createLinearGradient(0, 0, 1080, c.height);
  grad.addColorStop(0, '#0b2040');
  grad.addColorStop(0.65, '#164587');
  grad.addColorStop(1, '#0b2040');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < c.height; i += 60) {
    rect(i, 0, 1, c.height, 0, '#ffffff0a');
    rect(0, i, 1080, 1, 0, '#ffffff0a');
  }
  text('마케팅스캐너', 68, 92, 36, mint);
  text(data.demo ? '가상 사례' : '진단 요약', 1012, 92, 30, '#fff', 670, 'right');
  text(data.title, 540, 194 + delta / 2, 52, 'white', 760, 'center');
  text(data.metric, 540, 339 + delta, 138, mint, 810, 'center');
  text(data.caption, 540, 410 + delta, 34, '#deedff', 600, 'center');
  const top = 475 + delta,
    height = 438 + delta;
  rect(58, top, 964, height, 38, '#fff');
  const max = data.unit === '건' ? Math.max(1, ...data.lines.map((r) => r[1])) : 100;
  data.lines.forEach(([s, v], i) => {
    const y = top + 34 + ((height - 68) * (i + 0.5)) / data.lines.length;
    text(s, 112, y + 12, 34, ink, 700, 'left', 228);
    rect(370, y - 10, 428, 20, 10, '#e8eff8');
    rect(370, y - 10, 428 * Math.min(1, Math.max(0, v / max)), 20, 10, i === 0 ? blue : '#138574');
    text(v + (data.unit || '점'), 966, y + 12, 36, blue, 780, 'right', 150);
  });
  text(data.note || '공개 화면을 기준으로 한 진단입니다.', 540, c.height - 90, 26, '#d3e3fa', 540, 'center');
  text('www.mktscanner.com', 540, c.height - 39, 29, mint, 700, 'center');
  try {
    return await new Promise<Blob>((ok, fail) =>
      c.toBlob((blob) => (blob ? ok(blob) : fail(Error('이미지를 내보내지 못했습니다.'))), 'image/png')
    );
  } finally {
    c.width = 0;
    c.height = 0;
  }
}
export function ShareCard({ data }: { data: ShareSummary }) {
  const [open, toggle] = useState(false),
    [portrait, size] = useState(false),
    [url, set] = useState(''),
    [error, fail] = useState('');
  const id = JSON.stringify(data);
  const [fileData, fileSet] = useState<Blob | null>(null);
  useEffect(() => {
    set('');
    fail('');
    fileSet(null);
    if (!open) return;
    let live = true,
      href = '';
    void render(JSON.parse(id), portrait)
      .then((v) => {
        if (live) {
          href = URL.createObjectURL(v);
          fileSet(v);
          set(href);
        }
      })
      .catch((e) => {
        if (live) fail(message(e));
      });
    return () => {
      live = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [open, id, portrait]);
  async function share() {
    if (!fileData) return;
    const body = fileData;
    const file = new File([body], 'marketing-scanner.png', { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] }))
        await navigator.share({ files: [file], title: data.title });
      else {
        fail('이 브라우저에서는 PNG로 저장한 후 공유하세요.');
        return;
      }
      grow('card');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') fail('PNG로 저장한 후 공유하세요.');
    }
  }
  return (
    <div className="sf-panel ml-export">
      <button type="button" onClick={() => toggle(!open)} aria-expanded={open}>
        <ScannerIcon name="save" />
        <b>공유 이미지 만들기</b>
        <small>PNG · 1:1 / 4:5</small>
        <ScannerIcon name="chevron" />
      </button>
      {open && (
        <div className="ml-output">
          {url ? (
            <img
              alt={data.title + ' 이미지 미리보기'}
              width={1080}
              height={portrait ? 1350 : 1080}
              src={url}
            />
          ) : (
            <p role="status">{error ? '미리보기 중단' : '준비 중…'}</p>
          )}
          <div>
            <h4>공유할 비율을 선택하세요</h4>
            <p>점수와 집계 수치만 담습니다. 업체명, 주소, 응답과 원본 이미지는 제외합니다.</p>
            <div className="ml-switch">
              {['정사각형 1:1', '세로형 4:5'].map((s, i) => (
                <button type="button" key={s} aria-pressed={portrait === !!i} onClick={() => size(!!i)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="ml-flex">
              <button
                type="button"
                className="sf-btn sf-primary"
                disabled={!url}
                onClick={() => {
                  save(url, 'marketing-scanner-' + (portrait ? '4x5' : '1x1') + '.png');
                  grow('card');
                }}
              >
                PNG 저장
              </button>
              {typeof navigator !== 'undefined' && !!navigator.canShare && (
                <button className="sf-btn" type="button" disabled={!url} onClick={share}>
                  공유하기
                </button>
              )}
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
export function Reminder() {
  const [day, set] = useState(1),
    [hour, change] = useState(9),
    [saved, confirm] = useState(false);
  return (
    <details className="sf-panel ml-accessory">
      <summary>
        <ScannerIcon name="clock" />
        매월 건강검진 알림
        <ScannerIcon name="chevron" />
      </summary>
      <p>진단할 날을 정해 캘린더에 추가하세요. 알림만 울리고 진단 횟수는 차감되지 않습니다.</p>
      <div className="ml-remind">
        <label>
          매월
          <select
            value={day}
            onChange={(e) => {
              set(+e.target.value);
              confirm(false);
            }}
          >
            {Array.from({ length: 28 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}일
              </option>
            ))}
          </select>
        </label>
        <label>
          시간 · 한국 기준
          <select
            value={hour}
            onChange={(e) => {
              change(+e.target.value);
              confirm(false);
            }}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 9}>
                {i + 9}시
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="sf-btn sf-primary"
          onClick={() => {
            const file = calendarEntry(day, hour),
              u = URL.createObjectURL(new Blob([file.content], { type: 'text/calendar;charset=utf-8' }));
            save(u, 'marketing-scanner.ics');
            setTimeout(() => URL.revokeObjectURL(u), 30000);
            confirm(true);
            grow('calendar');
          }}
        >
          캘린더 파일 받기
        </button>
      </div>
      <small role="status">
        {saved
          ? '받은 .ics 파일을 열어 반복 일정을 저장하세요. 변경하거나 취소할 때는 캘린더에서 수정하세요.'
          : '모든 달에 있는 1~28일 중 선택할 수 있습니다. 알림은 캘린더 앱 설정을 따릅니다.'}
      </small>
    </details>
  );
}
export type Emblem = { id: string; host: string; at: number; expires: number };
export function Badge({
  group,
  at,
  host,
  issued,
  refresh,
}: {
  group: string;
  at: number;
  host: string;
  issued: Emblem[];
  refresh: (badges: Emblem[]) => void;
}) {
  const [busy, run] = useState(false),
    [error, fail] = useState(''),
    [ok, set] = useState(false);
  async function send(id?: string) {
    run(true);
    fail('');
    try {
      const { badges } = await postLab<{ badges: Emblem[] }>(
        id ? { action: 'revoke', id } : { action: 'issue', group, at, consent: true }
      );
      refresh(badges);
      set(false);
    } catch (e) {
      fail(message(e));
    } finally {
      run(false);
    }
  }
  return (
    <details className="sf-panel ml-accessory">
      <summary>
        <ScannerIcon name="check" />
        사이트에 진단 배지 달기
        <ScannerIcon name="chevron" />
      </summary>
      <p>
        진단한 도메인과 날짜만 공개합니다. 진단일부터 최대 7일간 유효하며 사이트의 품질이나 소유권을 인증하지
        않습니다.
      </p>
      {!issued.some((x) => x.at === at && x.host === host) && host && (
        <>
          <label className="ml-agree">
            <input type="checkbox" checked={ok} onChange={(e) => set(e.target.checked)} />
            {host}의 진단 사실을 공개할 권한이 있으며 배지 발급에 동의합니다.
          </label>
          <button type="button" className="sf-btn" disabled={busy || !ok} onClick={() => send()}>
            진단 배지 발급
          </button>
        </>
      )}
      {issued.map((b) => {
        const url = getSiteUrl() + '/lab/badge/' + b.id,
          img = getSiteUrl() + '/api/lab/badge/' + b.id;
        return (
          <div key={b.id} className="ml-badge">
            <a href={url} target="_blank" rel="noopener noreferrer">
              <img width="242" height="56" alt="마케팅스캐너 진단 기록 확인" src={img} />
            </a>
            <div>
              <b>{b.host}</b>
              <small>{stamp(b.expires)} 만료 · 한국 시간</small>
            </div>
            <div className="ml-flex">
              <Copy
                text={
                  '<a href="' +
                  url +
                  '" rel="noopener noreferrer" target="_blank"><img src="' +
                  img +
                  '" alt="마케팅스캐너 진단 기록 확인" width="242" height="56"></a>'
                }
                label="삽입 코드 복사"
              />
              <button type="button" className="ml-danger" disabled={busy} onClick={() => send(b.id)}>
                공개 중지
              </button>
            </div>
          </div>
        );
      })}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
