'use client';
import React, { useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { compressImage, message } from '@/lib/labClient';
import type { Task } from '@/lib/lab';

export function Track({ value, color = 0 }: { value: number; color?: number }) {
  return (
    <span aria-hidden="true" className="ml-track">
      <i data-color={color} style={{ width: Math.max(0, Math.min(100, value)) + '%' }} />
    </span>
  );
}
export function Steps({ steps }: { steps: string[] }) {
  return (
    <ol className="ml-steps">
      {steps.map((s, i) => (
        <li key={s}>
          <span>0{i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}
export function Empty({ title, description }: { title: string; description: string }) {
  return (
    <div className="ml-blank">
      <ScannerIcon name="storage" size={32} />
      <h3>{title}</h3>
      <p>{description}</p>
      <a className="sf-btn" href="/#scanner-start">
        새 진단 시작 <ScannerIcon name="arrow" size={16} />
      </a>
    </div>
  );
}
export function Copy({ text, label = '복사' }: { text: string; label?: string }) {
  const [status, set] = useState('');
  return (
    <>
      <button
        type="button"
        className="sf-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set('복사 완료');
            setTimeout(() => set(''), 2000);
          } catch {
            set('직접 복사');
          }
        }}
      >
        <ScannerIcon name="copy" size={16} />
        <span aria-live="polite">{status || label}</span>
      </button>
      {status === '직접 복사' && (
        <textarea aria-label="직접 복사" readOnly onFocus={(e) => e.currentTarget.select()} value={text} />
      )}
    </>
  );
}
export function Locked({ title }: { title: string }) {
  return (
    <section className="ml-lock">
      <div>
        <span className="ml-kicker">TO-BE</span>
        <h3>{title}</h3>
        <p>담당자별 요청 문구와 적용 후 검수 기준</p>
      </div>
      <div className="ml-shade">
        <span aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <a href="/pricing#pricing-plans" className="sf-btn sf-primary">
          <ScannerIcon name="lock" size={17} />
          유료 플랜에서 확인
        </a>
      </div>
    </section>
  );
}
export function Tasks({ items }: { items: (Task & { title: string })[] }) {
  if (!items.length)
    return (
      <div className="ml-tip">모든 항목에서 단서를 확인했습니다. 실제 기기에서도 동작을 확인하세요.</div>
    );
  const copy = items
    .map((r, i) => [i + 1 + '. ' + r.title + ' · ' + r.owner, r.edit, '검수 기준 · ' + r.check].join('\n'))
    .join('\n\n');
  return (
    <section className="ml-card sf-panel">
      <div className="ml-between">
        <h3>TO-BE · 담당자별 요청서</h3>
        <Copy text={copy} label="요청서 복사" />
      </div>
      {items.map((r, i) => (
        <details className="ml-task" key={i} open={i === 0}>
          <summary>
            <span className="ml-chip">{r.owner}</span>
            <b>{r.title}</b>
            <ScannerIcon name="chevron" size={16} />
          </summary>
          <p>{r.edit}</p>
          <small>검수 기준 · {r.check}</small>
        </details>
      ))}
    </section>
  );
}
export function Picture({
  value,
  onImage,
  disabled = false,
  name = '화면',
  allowCrop = false,
}: {
  value: string;
  onImage: (s: string) => void;
  disabled?: boolean;
  name?: string;
  allowCrop?: boolean;
}) {
  const [error, setError] = useState('');
  const run = useRef(0);
  const modal = useRef<HTMLDialogElement>(null);
  const original = useRef<File | null>(null);
  const [tall, setTall] = useState(false),
    [cropped, crop] = useState(false);
  const [loading, wait] = useState(false),
    [over, hover] = useState(false);
  async function take(f?: File, cut = false) {
    if (!f || disabled) return;
    const n = ++run.current;
    setError('');
    wait(true);
    try {
      const src = await compressImage(f, cut);
      if (run.current === n) {
        original.current = f;
        crop(cut);
        onImage(src);
      }
    } catch (err) {
      if (run.current === n) setError(message(err));
    } finally {
      if (run.current === n) wait(false);
    }
  }
  return (
    <div className="ml-image" data-over={over} aria-busy={loading}>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) hover(true);
        }}
        onDragLeave={() => hover(false)}
        onDrop={(e) => {
          e.preventDefault();
          hover(false);
          void take(e.dataTransfer.files[0]);
        }}
      >
        {value ? (
          <img
            src={value}
            alt={name + ' 미리보기'}
            onLoad={(e) => setTall(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth > 2.4)}
          />
        ) : (
          <span>
            <ScannerIcon name="scan" size={31} />
            <span>JPG · PNG · WebP</span>
            <small>최대 8MB</small>
          </span>
        )}
        <b aria-live="polite">
          {loading ? '이미지 준비 중…' : over ? '여기에 놓으세요' : value ? '이미지 바꾸기' : '이미지 선택'}
        </b>
        <input
          type="file"
          aria-label={name + ' 이미지 선택'}
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            await take(f);
          }}
        />
      </label>
      {value && (
        <div className="ml-preview-controls">
          <button
            type="button"
            className="ml-link"
            aria-label={name + ' 크게 보기'}
            onClick={() => modal.current?.showModal()}
          >
            크게 보기
          </button>
          <button
            disabled={disabled}
            type="button"
            className="ml-link"
            aria-label={name + ' 이미지 지우기'}
            onClick={() => {
              run.current++;
              original.current = null;
              crop(false);
              onImage('');
              wait(false);
              setError('');
            }}
          >
            지우기
          </button>
          {allowCrop && (tall || cropped) && original.current && (
            <button
              type="button"
              className="ml-link"
              disabled={loading || disabled}
              onClick={() => void take(original.current!, !cropped)}
            >
              {cropped ? '원본으로 복원' : '상단 9:16만 사용'}
            </button>
          )}
          <dialog ref={modal} className="ml-preview" aria-label={name + ' 크게 보기'}>
            <div className="ml-between">
              <h4>{name} 미리보기</h4>
              <button type="button" className="sf-btn" onClick={() => modal.current?.close()}>
                닫기
              </button>
            </div>
            <img src={value} alt={name + ' 확대 이미지'} />
          </dialog>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
