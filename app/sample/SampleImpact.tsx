'use client';

import React, { useState } from 'react';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import type { Tool } from '@/lib/lab';
import type { Sample } from '@/lib/scannerSamples';
import type { PublicAnalysis } from '@/lib/sampleReport';
import { comparison, match, history } from '../lab/examples';
import IdeaDesk, { CopyText } from './IdeaDesk';
import FiveSecond from './FiveSecond';
import TrendDemo from './TrendDemo';

export const demoIntro: Record<Tool, [string, string]> = {
  compare: [
    '옆 치과에는 있고, 우리에게만 없는 건 뭘까요?',
    '세 곳의 예약 동선을 비교하고, 놓친 접점을 하나씩 채워 보세요.',
  ],
  recall: [
    '5초 만에, 어떤 혜택이 기억에 남을까요?',
    '직접 5초 동안 화면을 본 뒤, 문구를 바꿨을 때의 기억률을 비교해 보세요.',
  ],
  match: [
    '‘30% 할인’을 보고 왔는데, 최대 30%라면?',
    '광고와 상품 페이지를 나란히 놓고 구매 전에 생길 오해를 줄여 보세요.',
  ],
  health: [
    '총점은 올랐는데, 왜 카피 점수는 떨어졌을까요?',
    '네 번의 진단을 따라가며 개선된 부분과 다시 볼 부분을 찾아보세요.',
  ],
  bench: [
    '업종 평균과 가장 멀어진 곳은 어디일까요?',
    '같은 업종 124곳과 비교해 다음 수정에 시간을 쓸 곳을 정해 보세요.',
  ],
};

const sharedGaps = comparison.sites[0].axes
  .flatMap((axis, i) =>
    axis.facts.map((f, j) => ({
      label: f.label,
      values: comparison.sites.map((s) => s.axes[i].facts[j].value),
    })),
  )
  .filter((f) => !f.values[0] && f.values.slice(1).every(Boolean));
const fixes: Record<string, [string, string]> = {
  '행동 버튼': ['예약 가능한 날짜 보기', '처음 방문한 환자가 예약 일정을 바로 열 수 있는 버튼을 추가하세요.'],
  '문의·예약 경로': ['날짜 선택 화면', '버튼을 눌렀을 때 예약 달력이 열리는지 휴대폰에서 확인하세요.'],
  '메타 설명': [
    '초진 예약과 진료 시간 안내',
    '검색 결과에 표시될 설명에 초진 안내와 진료 시간을 넣어 보세요.',
  ],
  '소제목 H2': [
    '처음 오시는 분의 예약 순서',
    '초진 절차를 소제목으로 묶어 필요한 정보를 찾기 쉽게 만드세요.',
  ],
};
function CompareDemo() {
  const [index, select] = useState(sharedGaps.findIndex((f) => f.label === '행동 버튼'));
  const [added, apply] = useState<string[]>([]);
  const item = sharedGaps[index];
  const fixed = added.includes(item.label);
  const score = (i: number) =>
    comparison.sites[i].axes.flatMap((a) => a.facts).filter((f) => f.found).length +
    (i === 0 ? added.length : 0);
  return (
    <div className="sv-split">
      <div>
        <div className="sv-kicker">다른 두 곳에서 모두 찾은 단서</div>
        <div className="sv-stat" aria-live="polite">
          우리만 빠진 항목 <em>{sharedGaps.length - added.length}개</em>
        </div>
        <div className="sv-tabs" role="group" aria-label="경쟁사 공통 단서">
          {sharedGaps.map((g, i) => (
            <button type="button" key={g.label} aria-pressed={index === i} onClick={() => select(i)}>
              {added.includes(g.label) ? '✓ ' : ''}
              {g.label}
            </button>
          ))}
        </div>
        <p className="sv-text">{fixes[item.label][1]}</p>
        <button
          type="button"
          className="sv-primary"
          aria-pressed={fixed}
          onClick={() => apply(fixed ? added.filter((s) => s !== item.label) : [...added, item.label])}
        >
          {fixed ? '이 항목 되돌리기' : '예시에 추가하기'}
        </button>
      </div>
      <div className="sv-paper sv-compare">
        <div className="sv-between">
          <b>{item.label}</b>
          <span>전체 확인 수 · 18개 기준</span>
        </div>
        {comparison.sites.map((site, i) => (
          <div key={site.name} className="sv-site">
            <div className="sv-between">
              <b>{site.name}</b>
              <strong>{score(i)}개</strong>
            </div>
            <div className="sv-track">
              <i style={{ width: (100 * score(i)) / 18 + '%' }} />
            </div>
            <span>
              {item.values[i] || (fixed ? '예시 적용 · ' + fixes[item.label][0] : '원본에서 확인되지 않음')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const replacements = ['첫 구매 시 최대 30% 할인 쿠폰', '5만 원 이상 결제 시 무료배송', ''];
function MatchDemo() {
  const [applied, set] = useState<number[]>([]);
  const remaining = match.rows.filter((r, i) => r.status !== 'found' && !applied.includes(i)).length;
  const lines = match.rows
    .map((row, i) => (applied.includes(i) ? replacements[i] : row.claim))
    .filter(Boolean);
  return (
    <div className="sv-split">
      <div>
        <div className="sv-kicker">광고 원문 4개 중 1개만 조건 일치</div>
        <div className="sv-stat" aria-live="polite">
          남은 검토 문구 <em>{remaining}개</em>
        </div>
        <p className="sv-text">할인 한도와 배송비 조건을 밝히고, 발송일은 근거를 확인할 때까지 빼 두세요.</p>
        <div className="sv-rewrite" role="group" aria-label="광고 수정 선택">
          {['할인 한도 표시', '무료배송 조건 추가', '당일 발송 제외'].map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={applied.includes(i)}
              onClick={() => set(applied.includes(i) ? applied.filter((n) => n !== i) : [...applied, i])}
            >
              <span aria-hidden="true">{applied.includes(i) ? '✓' : '+'}</span>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="sv-paper sv-ad">
        <div className="sv-between">
          <b>{applied.length ? '수정 시안' : '광고 원문'}</b>
          <span>온결 스토어</span>
        </div>
        <div className="sv-poster">
          <span className="mss-photo" data-site="beauty" aria-hidden="true" />
          <div aria-live="polite">
            {lines.map((s, i) => (
              <p key={s} data-corrected={replacements.includes(s)}>
                {s}
              </p>
            ))}
          </div>
        </div>
        {remaining ? (
          <p className="sv-note">
            {match.rows.find((r, i) => !applied.includes(i) && r.status !== 'found')!.evidence}
          </p>
        ) : (
          <CopyText value={lines.join('\n')} label="수정한 문구 복사" />
        )}
      </div>
    </div>
  );
}

const metrics = history.at(-1)!.bench!.metrics!;
function BenchDemo() {
  const [against, change] = useState<'average' | 'topTen'>('average');
  const ranked = [...metrics].sort((a, b) => a.ours - a[against] - (b.ours - b[against]));
  const [id, pick] = useState(ranked[0].key);
  const selected = metrics.find((m) => m.key === id)!;
  const delta = selected.ours - selected[against];
  const axis = diagnosisAxes.find((a) => a.key === id)!;
  return (
    <div className="sv-split">
      <div>
        <div className="sv-tabs" role="group" aria-label="벤치마크 비교 기준">
          {(['average', 'topTen'] as const).map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={k === against}
              onClick={() => {
                change(k);
                pick([...metrics].sort((a, b) => a.ours - a[k] - (b.ours - b[k]))[0].key);
              }}
            >
              {k === 'average' ? '업종 평균' : '상위 10% 기준'}
            </button>
          ))}
        </div>
        <div className="sv-stat" aria-live="polite">
          {selected.label}{' '}
          <em>
            {delta > 0 ? '+' : ''}
            {delta}점
          </em>
        </div>
        <div className="sv-kicker">
          내 점수 {selected.ours}점 · {against === 'average' ? '평균' : '상위 10% 진입선'} {selected[against]}
          점
        </div>
        <p className="sv-text">{axis.action}</p>
      </div>
      <div className="sv-paper sv-bench">
        <div className="sv-between">
          <b>8개 영역별 격차</b>
          <span>영역을 눌러 확인하세요</span>
        </div>
        {ranked.map((m) => {
          const diff = m.ours - m[against];
          return (
            <button type="button" key={m.key} aria-pressed={id === m.key} onClick={() => pick(m.key)}>
              <span>{m.label}</span>
              <span className="sv-diff" aria-hidden="true">
                <i data-gain={diff >= 0} style={{ width: Math.abs(diff) * 1.4 + '%' }} />
              </span>
              <b>
                {diff > 0 ? '+' : ''}
                {diff}점
              </b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ReportDemo({
  sample,
  analysis,
  step,
  mask,
  select,
  update,
  start,
  go,
}: {
  sample: Sample;
  analysis: PublicAnalysis;
  step: number;
  mask: number;
  select: (i: number) => void;
  update: (mask: number) => void;
  start: number;
  go: (id: string) => void;
}) {
  const [label, before, after, why, check] = sample.edits[step];
  const fixed = !!(mask & (1 << step));
  const original = analysis.versions[0].totals;
  const now = analysis.versions[mask || 7].totals;
  return (
    <div className="sv-block">
      <div className="sv-hero">
        <div className="sv-split">
          <div>
            <div className="sv-kicker">
              {sample.sector} · {sample.goal} · 가상 사례
            </div>
            <div className="sv-stat">
              보완 후보 {original.check}개 <em>→ {now.check}개</em>
            </div>
            <div className="sv-note">
              {mask ? '선택한 수정안 적용 결과' : '수정안 3개를 모두 적용한 경우'}
            </div>
            <div className="sv-tabs" role="group" aria-label="바로 고쳐 볼 위치">
              {sample.edits.map(([key], i) => (
                <button key={key} type="button" aria-pressed={i === step} onClick={() => select(i)}>
                  {mask & (1 << i) ? '✓ ' : ''}
                  {key}
                </button>
              ))}
            </div>
            <p className="sv-text">{fixed ? check : why}</p>
          </div>
          <div className="sv-paper sv-preview">
            <div className="sv-between">
              <b>{label}</b>
              <span>{fixed ? '예시 적용 완료' : '수정 전후 비교'}</span>
            </div>
            <div className="sv-poster">
              <span className="mss-photo" aria-hidden="true" />
              <div aria-live="polite">
                <del>{before}</del>
                <strong>{after}</strong>
              </div>
            </div>
            <div className="sv-between">
              <button
                type="button"
                className="sv-apply"
                aria-pressed={fixed}
                onClick={() => update(mask ^ (1 << step))}
              >
                {fixed ? '이 수정 되돌리기' : '예시에 적용하기'}
              </button>
              <button type="button" onClick={() => go('mss-checks')}>
                점검 결과 보기 →
              </button>
            </div>
          </div>
        </div>
      </div>
      <IdeaDesk tool="report" start={start} />
    </div>
  );
}

const scenes = {
  compare: CompareDemo,
  match: MatchDemo,
  health: TrendDemo,
  bench: BenchDemo,
  recall: FiveSecond,
};
export default function SampleImpact({ tool }: { tool: Tool }) {
  const Scene = scenes[tool];
  return (
    <div className="sv-block">
      <div className="sv-hero">
        <Scene />
      </div>
      <IdeaDesk tool={tool} />
    </div>
  );
}
