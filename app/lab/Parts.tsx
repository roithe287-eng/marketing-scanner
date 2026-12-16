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
        {status || label}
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
    return <div className="ml-tip">모든 항목에서 단서를 확인했습니다. 실제 기기에서도 동작을 확인하세요.</div>;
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
}: {
  value: string;
  onImage: (s: string) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');
  const run = useRef(0);
  return (
    <div className="ml-image">
      <label>
        {value ? (
          <img src={value} alt="업로드한 화면 미리보기" />
        ) : (
          <span>
            <ScannerIcon name="scan" size={31} />
            JPG · PNG · WebP
            <br />
            최대 8MB
          </span>
        )}
        <b>{value ? '다른 이미지 선택' : '이미지 선택'}</b>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const n = ++run.current;
            setError('');
            onImage('');
            try {
              const src = await compressImage(f);
              if (run.current === n) onImage(src);
            } catch (err) {
              if (run.current === n) setError(message(err));
            }
          }}
        />
      </label>
      {value && (
        <button disabled={disabled} type="button" className="ml-link" onClick={() => onImage('')}>
          이미지 지우기
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
