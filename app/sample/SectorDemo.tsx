'use client';

import React, {useEffect, useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import {profiles, type SampleId} from '@/lib/sampleProfiles';
import type {Sample} from '@/lib/scannerSamples';
import type {PublicAnalysis, SampleTotals} from '@/lib/sampleReport';
import './sector-demo.css';

type Props = {
  sample: Sample;
  analysis: PublicAnalysis;
  step: number;
  mask: number;
  select: (i: number) => void;
  update: (mask: number) => void;
  start: number;
  go: (id: string) => void;
};

// A closed, local preview. Neither a submission nor an upload takes place here.
type Trial = {
  action: string;
  prompt: string;
  options: [string, string][];
  result: string;
  note: string;
};

const trials: Record<SampleId, Trial> = {
  clinic: {
    action: '예약', prompt: '초진 날짜를 골라 보세요.',
    options: [['6일 월요일', '오전 10시'], ['7일 화요일', '오후 2시']],
    result: '예약 확정 전 일정', note: '평일 접수는 오후 5시 30분에 마감합니다.',
  },
  food: {
    action: '주문', prompt: '몇 명이 드시나요?',
    options: [['2인분 · 1팩', '21,900원'], ['4인분 · 2팩', '40,800원']],
    result: '결제 예정 금액', note: '냉장 배송비 3,000원을 포함한 금액입니다.',
  },
  beauty: {
    action: '제품 선택', prompt: '보습 크림 용량을 골라 보세요.',
    options: [['휴대용 20mL', '12,000원'], ['기본 50mL', '24,000원']],
    result: '선택한 크림 1개', note: '세안 후 물기를 닦고 적당량을 펴 바릅니다.',
  },
  property: {
    action: '방문 신청', prompt: '방문 희망일을 골라 보세요.',
    options: [['11일 토요일', '오후 1시'], ['12일 일요일', '오전 11시']],
    result: '신청 전 희망 일정', note: '방문 장소는 공사 현장과 다른 모델하우스입니다.',
  },
  education: {
    action: '수강 문의', prompt: '어느 입문반이 궁금하세요?',
    options: [['평일 저녁', '오후 7시'], ['주말 오전', '오전 10시']],
    result: '문의할 수업 일정', note: '2시간 실습에 노트북과 광고 계정이 필요합니다.',
  },
  b2b: {
    action: '견적 문의', prompt: '시제품 1개를 만들 도면을 고르세요.',
    options: [['case.step', '8MB'], ['cover.stl', '5MB']],
    result: '견적 요청 전 도면', note: '20MB 이내의 STEP·STL 파일을 첨부할 수 있습니다.',
  },
};

function TryNext({site}: {site: SampleId}) {
  const [choice, choose] = useState<number | null>(null);
  const trial = trials[site];
  const item = choice === null ? null : trial.options[choice];
  return (
    <div className="sd-trial">
      <div className="sd-path" aria-label="수정한 버튼 다음 화면">
        <span>{profiles[site].next}</span>
        <ScannerIcon name="arrow" size={15} />
        <span data-ready={!!item}>{trial.result}</span>
      </div>
      <strong className="sd-prompt">{trial.prompt}</strong>
      <div className="sd-choices" role="group" aria-label={trial.prompt}>
        {trial.options.map(([label, detail], i) => (
          <button type="button" key={label} aria-pressed={choice === i} onClick={() => choose(i)}>
            <b>{label}</b><span>{detail}</span>
          </button>
        ))}
      </div>
      <div className="sd-receipt" data-ready={!!item} role="status">
        <strong key={choice ?? 'initial'}>{item ? item.join(' · ') : trial.note}</strong>
        <span>{item ? trial.note : '실제 접수나 결제 없이 체험할 수 있어요.'}</span>
      </div>
    </div>
  );
}

function PagePreview({sample, mask, step, select}: Pick<Props, 'sample' | 'mask' | 'step' | 'select'>) {
  const profile = profiles[sample.id];
  const [preview, show] = useState(false);
  const trial = trials[sample.id];
  useEffect(() => { show(false); }, [step, mask]);
  function pin(i: number) {
    const [label, original, revision] = sample.edits[i];
    const done = !!(mask & (1 << i));
    const value = done ? revision : original;
    return (
      <button
        type="button"
        key={label}
        className="sd-target"
        data-field={i}
        data-edited={done}
        aria-pressed={step === i}
        aria-label={label + ' 수정 위치 보기 · ' + value}
        onClick={() => select(i)}
      >
        <span className="sd-mark" aria-hidden="true">
          {done ? <ScannerIcon name="check" size={14} /> : i + 1}
        </span>
        <span className="sd-value" key={value}>{value}</span>
        {i === 2 && <ScannerIcon name="arrow" size={17} />}
      </button>
    );
  }
  return (
    <div className="sd-device">
      <div className="sd-switch" role="group" aria-label="고객 화면 보기 방식">
        <button type="button" aria-pressed={!preview} onClick={() => show(false)}>
          <ScannerIcon name="edit" size={15} />수정 위치
        </button>
        <button type="button" aria-pressed={preview} onClick={() => show(true)}>
          수정 후 {trial.action} 체험<ScannerIcon name="arrow" size={15} />
        </button>
      </div>
      <div className="sd-mobile">
        <div className="sd-brand">
          <b><ScannerIcon name={sample.id} size={18} />{profile.name}</b>
          <span data-applied={preview || !!mask}>{preview ? '체험용' : mask ? '수정본' : '원본'}</span>
        </div>
        {preview ? <TryNext site={sample.id} /> : (
          <div className="sd-site">
            <div className="sd-cover">
              <span className="mss-photo sd-picture" role="img" aria-label={profile.alt} />
              <div className="sd-title">
                <small>{profile.hero}</small>
                {pin(0)}
              </div>
            </div>
            {pin(1)}
            {pin(2)}
          </div>
        )}
      </div>
    </div>
  );
}

const types = [
  ['check', '보완 후보'], ['seen', '단서 확인'], ['manual', '직접 확인'],
] as const;

function ScanMeter({now, original, full}: {now: SampleTotals; original: SampleTotals; full: SampleTotals}) {
  const [metric, set] = useState<keyof SampleTotals>('check');
  const total = now.seen + now.check + now.manual;
  const cells = types.flatMap(([key]) => Array<keyof SampleTotals>(now[key]).fill(key));
  const title = types.find(([key]) => key === metric)![1];
  return (
    <div className="sd-scan">
      <div className="sd-wheel" role="img" aria-label={'전체 ' + total + '개 중 ' + title + ' ' + now[metric] + '개'}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {cells.map((type, i) => (
            <path
              key={i} d="M60 5v10" transform={'rotate(' + (i * 360 / total) + ' 60 60)'}
              data-type={type} data-lit={metric === type}
              style={{animationDelay: (i * 14) + 'ms'}}
            />
          ))}
        </svg>
        <div className="sd-counter">
          <strong key={metric + now[metric]}>{now[metric]}<small>개</small></strong>
          <span>{title}</span>
        </div>
      </div>
      <div className="sd-summary">
        <h3><ScannerIcon name="scan" size={18} />{total}개 항목 재점검</h3>
        <div className="sd-legend" role="group" aria-label="비교할 진단 기준">
          {types.map(([key, label]) => (
            <button key={key} type="button" data-type={key} aria-pressed={metric === key} onClick={() => set(key)}>
              <i aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <div className="sd-values" aria-live="polite" aria-atomic="true">
          <span className="sd-sr">{title}</span>
          <div>원본<b>{original[metric]}개</b></div>
          <div>현재<b key={metric + now[metric]}>{now[metric]}개</b></div>
          <div>전체 적용 시<b>{full[metric]}개</b></div>
        </div>
      </div>
    </div>
  );
}

export default function SectorDemo({sample, analysis, step, mask, select, update, go}: Props) {
  const [label, before, after, why, check] = sample.edits[step];
  const total = sample.edits.length;
  const all = (1 << total) - 1;
  const count = sample.edits.filter((_, i) => mask & (1 << i)).length;
  const applied = !!(mask & (1 << step));
  const next = sample.edits.map((_, i) => (step + i + 1) % total)
    .find(i => i !== step && !(mask & (1 << i))) ?? (step + 1) % total;
  const active = analysis.versions[mask].totals;
  return (
    <>
      <div className="sv-hero sd-hero" data-site={sample.id}>
        <div className="sd-layout">
          <div className="sd-editor">
            <div className="sv-kicker sd-kicker">
              <ScannerIcon name="scan" size={18} />{sample.sector} · {sample.goal}
              <span>가상 사례</span>
            </div>
            <div className="sd-tabs" role="group" aria-label="수정할 위치">
              {sample.edits.map(([name], i) => {
                const done = !!(mask & (1 << i));
                return (
                  <button key={name} type="button" aria-pressed={step === i} data-done={done}
                    aria-label={name + (done ? ' · 적용됨' : ' · 미적용')} onClick={() => select(i)}>
                    <span>{done ? <ScannerIcon name="check" size={14} /> : i + 1}</span>{name}
                  </button>
                );
              })}
            </div>
            <div className="sd-diff" key={sample.id + step}>
              <div className="sd-old"><span>수정 전</span><del>{before}</del></div>
              <div className="sd-new"><ScannerIcon name="arrow" size={23} /><strong>{after}</strong></div>
            </div>
            <p className="sd-reason" aria-live="polite">
              <span key={sample.id + '-' + step + applied}>{applied ? check : why}</span>
            </p>
            <div className="sd-actions">
              <button type="button" className="sv-primary sd-apply" aria-pressed={applied}
                aria-label={label + (applied ? ' 수정 되돌리기' : ' 수정안 적용하기')}
                onClick={() => update(mask ^ (1 << step))}>
                <ScannerIcon name={applied ? 'reset' : 'edit'} size={17} />
                {applied ? '이 수정 되돌리기' : '이 수정안 적용하기'}
              </button>
              <button type="button" className="sd-next" onClick={() => select(next)}>
                다음 위치<ScannerIcon name="arrow" size={17} />
              </button>
            </div>
          </div>
          <PagePreview key={sample.id} {...{sample, step, mask, select}} />
        </div>
      </div>
      <div className="sd-review">
        <ScanMeter key={sample.id} now={active} original={analysis.versions[0].totals} full={analysis.versions[all].totals} />
        <div className="sd-settings">
          <h3>
            <span>문구와 함께 바뀌는 설정</span>
            <small>{count}/{total}개 적용</small>
          </h3>
          <p key={sample.id + step}>{analysis.steps[step]}</p>
          <div className="sd-links">
            <button type="button" className="sd-all" onClick={() => update(mask === all ? 0 : all)}>
              <ScannerIcon name={mask === all ? 'reset' : 'check'} size={16} />
              {mask === all ? '원본으로 복원' : '수정안 전체 적용'}
            </button>
            <button type="button" className="sd-more" onClick={() => go('mss-checks')}>
              점검 결과 보기<ScannerIcon name="down" size={15} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
