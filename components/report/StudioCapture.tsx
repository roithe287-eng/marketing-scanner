'use client';
import React, { useEffect, useRef, useState } from 'react';
import { compressImage } from '@/lib/labClient';
import { requestJson, RequestError } from '@/lib/client/request';
import type { ScannerBrief } from '@/lib/briefText';
import { mergeMarks, pinTargets, type Marks, type Surface } from '@/lib/studio';
import ScannerIcon from './ScannerIcon';

export type Shot = { src: string; marks: Marks };
export const emptyShot: Shot = { src: '', marks: {} };

async function takeTab() {
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('이 브라우저에서는 캡처 파일을 선택해 주세요.');
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser' },
    audio: false,
  });
  const video = document.createElement('video');
  try {
    if (stream.getVideoTracks()[0]?.getSettings().displaySurface !== 'browser')
      throw Error('화면 전체 대신 홈페이지 탭 하나를 선택하세요. 탭 선택이 없으면 파일을 이용해 주세요.');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await Promise.race([
      video.play(),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error('탭을 읽지 못했습니다. 캡처 파일을 선택하세요.')), 6000)
      ),
    ]);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1800 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const file = await new Promise<File>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(new File([blob], 'capture.jpg', { type: blob.type }))
            : reject(Error('다시 캡처해 주세요.')),
        'image/jpeg',
        0.93
      )
    );
    return file;
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}

export default function StudioCapture({
  shot,
  setShot,
  items,
  active,
  choose,
  next,
  url,
}: {
  shot: Shot;
  setShot: React.Dispatch<React.SetStateAction<Shot>>;
  items: ScannerBrief[];
  active?: ScannerBrief;
  choose: (id: string) => void;
  next: () => void;
  url: string;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [rights, setRights] = useState(false),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [hint, setHint] = useState('');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const pins = Object.entries(shot.marks).filter(([id]) => items.some((row) => row.id === id));
  const pin = active && shot.marks[active.id];
  const targets = pinTargets(items).filter(t => shot.marks[t.id]?.origin !== 'manual');
  function clear() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setConsent(false);
    setShot(emptyShot);
    setHint('');
  }
  async function run(f?: File) {
    if (!rights || pending.current) return;
    const job = new AbortController();
    pending.current = job;
    setBusy(true);
    setHint('');
    try {
      const src = await compressImage(f ?? (await takeTab()));
      if (job.signal.aborted) return;
      setShot({ src, marks: {} });
      setConsent(false);
      setHint('선택한 작업의 위치를 화면에서 눌러 표시하세요.');
    } catch (e) {
      if (!job.signal.aborted)
        setHint(
          e instanceof DOMException
            ? '캡처를 완료하지 못했습니다. 파일을 선택하거나 다시 시도하세요.'
            : (e as Error).message
        );
    } finally {
      if (!job.signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  async function find() {
    if (!consent || !rights || !shot.src || !targets.length || pending.current) return;
    const job = new AbortController();
    pending.current = job;
    setBusy(true);
    setHint('');
    try {
      const { points } = await requestJson<{ points: Partial<Record<Surface, { x: number; y: number }>> }>(
        '/api/report-pins',
        {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: job.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ consent: true, image: shot.src }),
        },
        26000
      );
      if (job.signal.aborted) return;
      const merged = mergeMarks(items, shot.marks, points);
      const found = targets.filter((t) => merged[t.id]?.origin === 'ai');
      setShot({ ...shot, marks: merged });
      if (found.length) choose(found[0].id);
      setHint(
        found.length
          ? 'AI 추정 위치 ' + found.length + '곳입니다. 번호를 골라 위치를 확인하세요.'
          : '일치하는 새 위치를 찾지 못했습니다. 직접 표시해 주세요.'
      );
    } catch {
      if (!job.signal.aborted)
        setHint('자동 표시를 완료하지 못했습니다. 직접 표시하거나 잠시 후 다시 시도하세요.');
    } finally {
      if (!job.signal.aborted) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  function mark(x: number, y: number) {
    if (!active || busy) return;
    const clamp = (n: number) => Math.max(0, Math.min(100, n));
    setShot({ ...shot, marks: { ...shot.marks, [active.id]: { x: clamp(x), y: clamp(y), origin: 'manual' } } });
    setHint('');
  }
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  })();
  return (
    <div className="studio-capture">
      <div className="studio-consent">
        <label>
          <input
            type="checkbox"
            checked={rights}
            disabled={busy}
            onChange={(e) => {
              setRights(e.target.checked);
              if (!e.target.checked) clear();
            }}
          />
          사용 권한이 있고 개인정보가 없는 {host}의 공개 화면입니다.
        </label>
        <div className="msb-buttons">
          <button
            type="button"
            className="msb-btn is-primary"
            disabled={busy || !rights}
            onClick={() => file.current?.click()}
          >
            <ScannerIcon name="focus" />
            {shot.src ? '파일 교체' : '캡처 파일 선택'}
          </button>
          <input
            ref={file}
            type="file"
            hidden
            aria-label="홈페이지 캡처 파일"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy || !rights}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run(f);
            }}
          />
          <button type="button" className="msb-btn" disabled={busy || !rights} onClick={() => run()}>
            탭 한 장 캡처
          </button>
          {shot.src && (
            <button type="button" className="msb-btn" onClick={clear}>
              화면 지우기
            </button>
          )}
        </div>
        <p>
          JPG · PNG · WebP 8MB 이하. PC에서는 홈페이지를 별도 탭에서 열어 선택하세요. 캡처 직후 화면 공유가
          종료됩니다.
        </p>
      </div>
      {shot.src && (
        <>
          <div className="studio-pin-area">
            <button
              className="studio-canvas"
              type="button"
              disabled={busy || !active}
              aria-label="선택 작업 위치 표시. 방향키로 이동, Enter로 중앙에 표시"
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                if (e.detail === 0) mark(pin?.x ?? 50, pin?.y ?? 50);
                else mark(((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100);
              }}
              onKeyDown={(e) => {
                const n = e.shiftKey ? 5 : 1;
                const offsets: Record<string, number[]> = {
                  ArrowUp: [0, -n],
                  ArrowDown: [0, n],
                  ArrowLeft: [-n, 0],
                  ArrowRight: [n, 0],
                };
                if (!Object.hasOwn(offsets, e.key)) return;
                e.preventDefault();
                const [dx, dy] = offsets[e.key];
                mark((pin?.x ?? 50) + dx, (pin?.y ?? 50) + dy);
              }}
            >
              <img src={shot.src} alt="선택한 홈페이지 화면" draggable={false} />
              {pins.map(([id, p]) => (
                <i aria-hidden="true" key={'dot-' + id} className="studio-exact-point"
                  style={{left: p.x + '%', top: p.y + '%'}} />
              ))}
              {pins.map(([id, p], i) => (
                <span
                  key={id}
                  data-active={active?.id === id}
                  style={{
                    left: 'clamp(15px,' + p.x + '%,100% - 15px)',
                    top: 'clamp(15px,' + p.y + '%,100% - 15px)',
                  }}
                >
                  {i + 1}
                </span>
              ))}
            </button>
            <div className="studio-side">
              <strong>{active?.title}</strong>
              <p>{active?.action}</p>
              <p>화면을 누르거나 방향키로 위치를 지정하세요. 한 작업에 한 곳씩 표시됩니다.</p>
              {pins.map(([id, p], i) => (
                <button
                  type="button"
                  className="studio-choice"
                  aria-pressed={active?.id === id}
                  key={id}
                  onClick={() => choose(id)}
                >
                  {i + 1}. {items.find((it) => it.id === id)?.title} ·{' '}
                  {p.origin === 'ai' ? 'AI 추정' : '직접 표시'}
                </button>
              ))}
              {pin && active && (
                <button
                  type="button"
                  className="msb-btn"
                  disabled={busy}
                  onClick={() => {
                    const marks = { ...shot.marks };
                    delete marks[active.id];
                    setShot({ ...shot, marks });
                    setHint('');
                  }}
                >
                  선택 위치 삭제
                </button>
              )}
              {active && (
                <button type="button" className="msb-btn is-primary" onClick={next}>
                  작업 지시서로 이동 <ScannerIcon name="arrow" />
                </button>
              )}
            </div>
          </div>
          {!!targets.length && (
            <div className="studio-consent">
              <label>
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={busy}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                위치 추정을 위해 이 화면 한 장을 OpenAI API에 보내는 데 동의합니다.
              </label>
              <button type="button" className="msb-btn" disabled={busy || !consent} onClick={find}>
                <ScannerIcon name="spark" />
                AI로 위치 찾기
              </button>
              <p>제목·버튼·입력란·이미지 중 관련 작업이 있는 요소만 찾습니다. 다시 찾으면 AI 표시만 교체됩니다. 실제 문제 여부는 직접 확인하세요.</p>
            </div>
          )}
        </>
      )}
      <p role="status">{busy ? '화면을 확인하고 있습니다…' : hint}</p>
      <p className="msb-hint">
        직접 표시는 이 화면에서만 유지됩니다. 캡처는 보관함·PDF·공유 링크에 포함되지 않습니다.
      </p>
    </div>
  );
}
