'use client';

import React, { useEffect, useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { cohorts, rate, recallLabels, questions, type Count, type TestStats } from '@/lib/lab';
import { memoryChange } from '@/lib/labGrowth';
import { recall } from '../lab/examples';
import type { CaseId } from '@/lib/resultCases';
import { caseRecall, caseExercise } from './cases/recall';

import './five-second.css';

type Exercise = ReturnType<typeof caseExercise>;

const scenes = [
  {
    name: '수정 전',
    title: '매일 만나는 촉촉함',
    line: '온결 수분 크림 · 첫 구매 할인',
    button: '자세히 보기',
  },
  { name: '수정 후', title: '온결 수분 크림', line: '첫 구매 할인 · 최대 30%', button: '할인받고 구매하기' },
];

const quizzes = [
  {
    label: '브랜드',
    note: '제목 맨 앞에 브랜드명을 두었어요.',
    edit: ['설명 속 ‘온결’', '제목 첫 단어 ‘온결’'],
    next: '제품명은 그대로 두고 브랜드 위치만 바꿔 보세요.',
    question: '어떤 브랜드였나요?',
    answer: '온결',
    choices: ['온빛', '온결', '고운결'],
  },
  {
    label: '상품',
    note: '‘촉촉함’ 대신 제품 종류를 제목에 적었어요.',
    edit: ['매일 만나는 촉촉함', '온결 수분 크림'],
    next: '상품 사진을 고정하고 감성적인 제목과 제품명이 담긴 제목을 비교해 보세요.',
    question: '어떤 상품을 보셨나요?',
    answer: '수분 크림',
    choices: ['수분 크림', '수분 세럼', '보습 로션'],
  },
  {
    label: '혜택',
    note: '할인 대상과 할인 폭을 한 줄에 담았어요.',
    edit: ['첫 구매 할인', '첫 구매 할인 · 최대 30%'],
    next: '제목과 버튼을 고정하고 ‘최대 30%’를 넣은 경우와 뺀 경우를 비교해 보세요.',
    question: '누구에게 주는 할인인가요?',
    answer: '첫 구매 고객',
    choices: ['정기 구매 고객', '재구매 고객', '첫 구매 고객'],
  },
  {
    label: '행동',
    note: '버튼에 혜택과 구매 행동을 함께 담았어요.',
    edit: scenes.map((scene) => scene.button),
    next: '혜택 문구는 고정하고 ‘구매하기’와 ‘할인받고 구매하기’를 비교해 보세요.',
    question: '버튼에 어떤 문구가 적혀 있었나요?',
    answer: '',
    choices: ['할인받고 구매하기', '쿠폰 받기', '자세히 보기'],
  },
];

const correct = (index: number, version: number, study?: Exercise) =>
  study?.quiz[index].answer || quizzes[index].answer || scenes[version].button;
const delta = (gap: number) => (gap > 0 ? '+' : '') + gap + '%p';

function Creative({
  version,
  metric,
  flip,
  study,
}: {
  version: number;
  metric?: number;
  flip?: () => void;
  study?: Exercise;
}) {
  const scene = study ?? scenes[version];
  const keyword =
    metric === undefined
      ? ''
      : study
        ? study.quiz[metric].answer
        : metric === 3
          ? scene.button
          : recall.keys[metric];
  function mark(text: string) {
    if (!keyword || !text.includes(keyword)) return text;
    const [prefix, suffix] = text.split(keyword);
    return (
      <>
        {prefix}
        <mark key={metric}>{keyword}</mark>
        {suffix}
      </>
    );
  }
  return (
    <div className="sv-five-ad" data-version={version}>
      {study ? (
        flip ? (
          <button
            type="button"
            className="sv-five-photo"
            onClick={flip}
            aria-label={scenes[1 - version].name + ' 시안으로 전환'}
          >
            <span className="case-photo" data-case={study.id} aria-hidden="true" />
            <ScannerIcon name="compare" size={17} />
          </button>
        ) : (
          <span className="sv-five-photo" aria-hidden="true">
            <span className="case-photo" data-case={study.id} />
          </span>
        )
      ) : flip ? (
        <button
          className="mss-photo sv-five-photo"
          data-site="beauty"
          type="button"
          onClick={flip}
          aria-label={scenes[1 - version].name + ' 시안으로 전환'}
          title={scenes[1 - version].name + ' 시안 보기'}
        >
          <ScannerIcon name="compare" size={17} />
        </button>
      ) : (
        <span className="mss-photo sv-five-photo" data-site="beauty" role="img" aria-label="흰색 크림 용기" />
      )}
      <div key={version} className="sv-five-copy">
        {study && <small className="sv-five-brand">{mark(study.brand)}</small>}
        <strong>{mark(scene.title)}</strong>
        <span>{mark(scene.line)}</span>
        <b>{mark(scene.button)}</b>
      </div>
    </div>
  );
}

export function Dial({ fraction, children }: { fraction: number; children: React.ReactNode }) {
  return (
    <div className="sv-five-dial">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r="36" />
        <circle
          cx="42"
          cy="42"
          r="36"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - fraction * 100}
        />
      </svg>
      <strong>{children}</strong>
    </div>
  );
}

type TrialProps = {
  version: number;
  change: (index: number) => void;
  live?: { images: string[]; keys: string[] };
  study?: Exercise;
  rehearsal?: { label: string; screen: React.ReactNode };
};

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^가-힣a-z0-9%]/g, '');

function Trial({ version, change, live, study, rehearsal }: TrialProps) {
  const quizItems = study?.quiz ?? quizzes;
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const single = live?.images.length === 1;
  const matches = (answer: string, i: number) =>
    live
      ? live.keys[i]
          .split(',')
          .map(normalize)
          .some((keyword) => !!keyword && normalize(answer).includes(keyword))
      : answer === correct(i, version, study);
  const visual = rehearsal ? (
    rehearsal.screen
  ) : live ? (
    <img className="sv-five-real-image" alt="등록한 첫 화면" src={live.images[version]} />
  ) : (
    <Creative version={version} study={study} />
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [phase, setPhase] = useState<'idle' | 'view' | 'quiz' | 'result' | 'paused' | 'review'>('idle');
  const previewOnly = !!rehearsal;
  const [remaining, setRemaining] = useState(5000);
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const score = answers.filter(matches).length;
  const seconds = Math.ceil(remaining / 1000);
  const quiz = quizItems[index];

  function start(which: number) {
    change(which);
    setRemaining(5000);
    setAnswers([]);
    setDraft('');
    setIndex(0);
    setPhase('view');
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  function choose(value: string) {
    const next = answers.slice();
    next[index] = value;
    setAnswers(next);
    if (index === quizItems.length - 1) setPhase('result');
    else {
      setDraft(next[index + 1] || '');
      setIndex(index + 1);
    }
  }

  useEffect(() => {
    if (phase === 'idle') return;
    dialog.current?.scrollTo(0, 0);
    if (phase === 'quiz' && input.current) input.current.focus({ preventScroll: true });
    else title.current?.focus({ preventScroll: true });
    if (phase !== 'view') return;
    const end = performance.now() + 5000;
    const timer = window.setInterval(() => {
      const left = end - performance.now();
      if (left <= 0) setPhase(previewOnly ? 'review' : 'quiz');
      else setRemaining(left);
    }, 50);
    const interrupt = () => {
      if (document.hidden) setPhase('paused');
    };
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, [phase, index, previewOnly]);

  return (
    <>
      <button type="button" className="sv-primary sv-five-start" onClick={() => start(version)}>
        <ScannerIcon name="clock" size={19} />
        {rehearsal ? rehearsal.label + ' 5초 보기' : live ? '5초 미리 체험하기' : '5초 테스트 체험하기'}
        <ScannerIcon name="arrow" size={18} />
      </button>
      <dialog
        ref={dialog}
        className="sv-five-dialog"
        data-live={!!live || previewOnly}
        aria-label="5초 기억 테스트 체험"
        onClose={() => {
          setPhase('idle');
          setDraft('');
          setAnswers([]);
        }}
        onKeyDown={(event) => {
          if (
            !live &&
            phase === 'quiz' &&
            !event.repeat &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            /^[1-4]$/.test(event.key)
          ) {
            event.preventDefault();
            choose(quiz.choices[Number(event.key) - 1] ?? '기억나지 않아요');
          }
        }}
      >
        <div className="sv-five-top">
          <b>
            {rehearsal
              ? rehearsal.label + ' · 공유 전 미리보기'
              : (single ? '등록한 화면' : scenes[version].name + ' 시안') + ' · 5초 테스트'}
          </b>
          <button type="button" onClick={() => dialog.current?.close()}>
            닫기
          </button>
        </div>
        <h3 tabIndex={-1} ref={title} aria-live="polite">
          {phase === 'view' && '5초 뒤에 화면이 사라져요.'}
          {phase === 'quiz' && (live ? questions[index] : quiz.question)}
          {phase === 'result' &&
            (score === quizzes.length ? '네 가지 모두 기억하셨어요.' : '어떤 내용이 기억에 남았나요?')}
          {phase === 'paused' && '화면을 벗어나 체험을 멈췄어요.'}
          {phase === 'review' && '어떤 말이 가장 먼저 떠오르나요?'}
        </h3>
        {phase === 'review' && (
          <div className="sv-five-review">
            <p>브랜드와 상품, 혜택, 다음 행동 중 놓친 내용이 있는지 확인해 보세요.</p>
            <div className="sv-five-retry">
              <button type="button" onClick={() => start(version)}>
                다시 보기
              </button>
              <button type="button" onClick={() => dialog.current?.close()}>
                테스트 준비 계속하기
              </button>
            </div>
          </div>
        )}
        {phase === 'paused' && (
          <button type="button" className="sv-primary sv-five-start" onClick={() => start(version)}>
            처음부터 다시 보기
          </button>
        )}
        {phase === 'view' && (
          <>
            {visual}
            <div className="sv-five-timer" role="timer" data-last={seconds === 1}>
              <Dial fraction={remaining / 5000}>
                <span key={seconds}>{seconds}초</span>
              </Dial>
              <div>
                <b>화면을 기억해 보세요.</b>
                <p>
                  {previewOnly
                    ? '화면이 사라지면 보았던 문구를 떠올려 보세요.'
                    : '잠시 후 네 가지를 물어볼게요.'}
                </p>
              </div>
            </div>
          </>
        )}
        {phase === 'quiz' && (
          <div key={index} className="sv-five-question">
            <div className="sv-five-progress">
              <strong>
                {index + 1} / {quizzes.length}
              </strong>
              {quizItems.map((q, i) => (
                <i key={q.label} data-state={i === index ? 'here' : i < index ? 'past' : 'next'} />
              ))}
            </div>
            {live ? (
              <form
                className="sv-five-owner-answer"
                onSubmit={(event) => {
                  event.preventDefault();
                  choose(draft);
                }}
              >
                <input
                  ref={input}
                  maxLength={120}
                  autoComplete="off"
                  aria-label={questions[index]}
                  placeholder="기억나지 않으면 비워 두세요"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button className="sv-primary" type="submit">
                  {index === questions.length - 1 ? '내 결과 보기' : '다음 질문'}
                </button>
              </form>
            ) : (
              <div className="sv-five-choices">
                {[...quiz.choices, '기억나지 않아요'].map((value, i) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={answers[index] === value}
                    onClick={() => choose(value)}
                  >
                    <span>{i + 1}</span>
                    {value}
                    {answers[index] === value && <ScannerIcon name="check" />}
                  </button>
                ))}
              </div>
            )}
            {index > 0 && (
              <button
                type="button"
                className="sv-five-back"
                onClick={() => {
                  setDraft(answers[index - 1] || '');
                  setIndex(index - 1);
                }}
              >
                ← 이전 질문
              </button>
            )}
          </div>
        )}
        {phase === 'result' && (
          <div className="sv-five-result">
            <div className="sv-five-score">
              <Dial fraction={score / quizItems.length}>
                {score}/{quizItems.length}
              </Dial>
              <div>
                <b>내가 맞힌 항목 {score}개</b>
                <p>{live ? '등록한 키워드가 포함된 응답을 셌어요.' : '보기에서 고른 체험 결과예요.'}</p>
              </div>
            </div>
            <div className="sv-five-answers">
              {answers.map((answer, i) => {
                const target = live ? live.keys[i] : correct(i, version, study);
                const hit = matches(answer, i);
                return (
                  <div key={i} data-hit={hit}>
                    <b>{live ? recallLabels[i] : quizItems[i].label}</b>
                    <span>
                      {!hit && <small>내 답변 · {answer || '빈칸'}</small>}
                      {live ? '등록어 · ' + target : hit ? target : '정답 · ' + target}
                    </span>
                    <strong>{live ? (hit ? '포함' : '미포함') : hit ? '정답' : '오답'}</strong>
                  </div>
                );
              })}
            </div>
            {visual}
            <div className="sv-five-retry">
              <button type="button" onClick={() => start(version)}>
                다시 체험하기
              </button>
              {!single && (
                <button type="button" onClick={() => start(1 - version)}>
                  {scenes[1 - version].name} 시안 체험
                </button>
              )}
            </div>
          </div>
        )}
        <p className="sv-five-privacy">
          {previewOnly
            ? '이 기기에서만 재생해요. 참여 링크나 응답이 생성되지 않아요.'
            : live
              ? '미리보기 답변은 이 창에서만 확인하며 실제 통계에 반영하지 않습니다.'
              : '답변은 저장하거나 예시 통계에 반영하지 않아요.'}
        </p>
      </dialog>
    </>
  );
}

/** A local rehearsal before any link exists. It does not score the creator. */
export function FirstScreenPreview({ label, children }: { label: string; children: React.ReactNode }) {
  return <Trial version={0} change={() => {}} rehearsal={{ label, screen: children }} />;
}

type ViewProps = {
  data: TestStats;
  suspended?: boolean;
  loadImages?: () => Promise<string[]>;
  group?: number;
  onGroup?: (group: number) => void;
};
type PreviewProps = Pick<ViewProps, 'data' | 'loadImages'> & {
  metric: number;
  version: number;
  change: (index: number) => void;
  row: Count;
  sample: boolean;
  study?: Exercise;
};

function Preview({ data, metric, version, change, row, sample, loadImages, study }: PreviewProps) {
  const touch = useRef<[number, number] | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const paired = !!data.versions;
  const selected = paired ? scenes[version].name + ' 시안' : '등록한 화면';
  const remembered = row.hits[metric];
  async function preview() {
    if (!loadImages || loading) return;
    setLoading(true);
    setError(false);
    try {
      const files = await loadImages();
      if (files.length !== (paired ? 2 : 1)) throw Error();
      await Promise.all(
        files.map(async (src) => {
          if (!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(src)) throw Error();
          const image = new Image();
          image.src = src;
          await image.decode();
        }),
      );
      setImages(files);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="sv-five-preview">
      <div className="sv-five-top">
        <span className="sv-kicker">{paired ? '첫 화면 비교' : '등록한 첫 화면'}</span>
        {paired && (
          <div
            className="sv-tabs sv-five-switch"
            role="group"
            aria-label="체험할 화면"
            data-version={version}
          >
            {scenes.map(({ name }, i) => (
              <button type="button" key={name} aria-pressed={i === version} onClick={() => change(i)}>
                {name}
              </button>
            ))}
          </div>
        )}
        {images.length > 0 && (
          <button type="button" className="sv-five-hide" onClick={() => setImages([])}>
            시안 닫기
          </button>
        )}
      </div>
      <div
        className="sv-paper sv-five-paper"
        aria-live="polite"
        onTouchStart={(event) => {
          const point = event.touches[0];
          touch.current = paired && event.touches.length === 1 ? [point.clientX, point.clientY] : null;
        }}
        onTouchEnd={(event) => {
          if (!touch.current) return;
          const dx = event.changedTouches[0].clientX - touch.current[0];
          const dy = event.changedTouches[0].clientY - touch.current[1];
          if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) change(dx < 0 ? 1 : 0);
          touch.current = null;
        }}
      >
        {sample ? (
          <Creative version={version} metric={metric} study={study} flip={() => change(1 - version)} />
        ) : images.length ? (
          <img
            key={'version-' + version}
            className="sv-five-real-image"
            alt={selected}
            src={images[version]}
          />
        ) : (
          <div className="sv-five-summary" key={version + '-' + metric}>
            <div>
              <small>
                {selected} · {recallLabels[metric]}
              </small>
              <strong>{data.keys[metric]}</strong>
              <span>
                {row.n ? '응답 ' + row.n + '건 중 ' + remembered + '건에 포함' : '첫 응답을 기다리고 있어요.'}
              </span>
            </div>
            <Dial fraction={row.n ? remembered / row.n : 0}>
              {row.n ? rate(remembered, row.n) + '%' : '–'}
            </Dial>
          </div>
        )}
        <div className="sv-five-insight" key={metric}>
          <ScannerIcon name="edit" size={16} />
          {sample ? (study?.quiz ?? quizzes)[metric].note : questions[metric]}
        </div>
      </div>
      {sample || images.length ? (
        <Trial
          version={version}
          change={change}
          study={study}
          live={sample ? undefined : { images, keys: data.keys }}
        />
      ) : (
        loadImages && (
          <>
            <button type="button" className="sv-primary sv-five-start" onClick={preview} disabled={loading}>
              <ScannerIcon name="clock" size={19} />
              {loading ? '시안 준비 중…' : '시안 불러와 5초 체험하기'}
              <ScannerIcon name="arrow" size={18} />
            </button>
            <p className="sv-five-owner-note" role={error ? 'alert' : undefined}>
              {error
                ? '시안을 불러오지 못했어요. 다시 시도해 주세요.'
                : '체험용 답변은 실제 통계에 반영되지 않아요.'}
            </p>
          </>
        )
      )}
    </div>
  );
}

const empty: Count = { n: 0, hits: [0, 0, 0, 0] };
const percent = (n: number | null) => (n === null ? '–' : n + '%');
const suggestions = [
  '다른 문구는 유지하고 브랜드명을 제목 맨 앞으로 옮긴 시안과 비교해 보세요.',
  '첫 줄에 상품이나 서비스의 종류를 구체적으로 적은 시안과 비교해 보세요.',
  '누구에게 어떤 혜택이 있는지 한 줄로 정리한 시안과 비교해 보세요.',
  '버튼을 누른 뒤 할 일을 동사로 명확히 쓴 시안과 비교해 보세요.',
];
const person = (
  <>
    <circle cx="9" cy="5" r="4" />
    <path d="M2 18v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3a1.5 1.5 0 0 1-3 0v-2h-.5v7.5a1.5 1.5 0 0 1-3 0V19h-1v4.5a1.5 1.5 0 0 1-3 0V16H5v2a1.5 1.5 0 0 1-3 0" />
  </>
);
function People({ hits, n, version }: { hits: number; n: number; version: number }) {
  // Large cohorts use ten icons with a partial fill, keeping exact counts beside them.
  const count = Math.min(n, 10);
  const filled = n > 10 ? (hits * 10) / n : hits;
  return (
    <span className="sv-five-people" aria-hidden="true">
      {Array.from({ length: count }, (_, j) => {
        const part = filled - j;
        return (
          <svg
            viewBox="0 0 18 26"
            key={j}
            data-hit={part >= 1}
            style={{ animationDelay: version * 100 + j * 45 + 'ms' }}
          >
            {person}
            {part > 0 && part < 1 && (
              <g fill="currentColor" style={{ clipPath: 'inset(' + (1 - part) * 100 + '% 0 0)' }}>
                {person}
              </g>
            )}
          </svg>
        );
      })}
    </span>
  );
}

const shortLabels = ['브랜드', '상품', '혜택', '행동'];

/** The overall row is an aggregate, not a fourth independent audience. */
function AudienceComparison({
  data,
  group,
  metric,
  labels,
  onPick,
}: {
  data: TestStats;
  group: number;
  metric: number;
  labels: string[];
  onPick: (audience: number, field: number) => void;
}) {
  const [people, setPeople] = useState(false);
  if (!data.groups[0]?.n) return null;
  const paired = !!data.versions;
  const measures = data.versions ?? [data.groups];
  const line = (row: Count, field: number) =>
    !row.n ? '대기' : people ? row.hits[field] + '/' + row.n + '명' : rate(row.hits[field], row.n) + '%';
  return (
    <section className="sv-five-audience" aria-label="응답자 그룹별 기억률">
      <div className="sv-five-top">
        <h3>누가 무엇을 기억했나요?</h3>
        <div className="sv-five-unit" role="group" aria-label="그룹별 비교 단위">
          {['기억률', '응답 인원'].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={people === Boolean(i)}
              onClick={() => setPeople(Boolean(i))}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="sv-five-legend">
        {paired && <span>수정 전</span>}
        <span>{paired ? '수정 후' : '첫 화면'}</span>
        <p>칸을 누르면 해당 그룹의 시안과 결과로 이동해요.</p>
      </div>
      <div className="sv-five-map">
        <div aria-hidden="true" className="sv-five-map-head">
          <span>응답 그룹</span>
          {labels.map((name) => (
            <b key={name}>{name}</b>
          ))}
        </div>
        {cohorts.map((audience, i) => {
          const n = data.groups[i]?.n ?? 0;
          const rows = measures.map((set) => set[i] ?? empty);
          return (
            <div
              className="sv-five-audience-line"
              role="group"
              aria-label={audience + ' ' + n + '명'}
              key={audience}
            >
              <span>
                {audience}
                <small>{n}명</small>
              </span>
              {labels.map((label, field) => {
                const selected = group === i && metric === field;
                const details = rows
                  .map(
                    (row, v) =>
                      (paired ? scenes[v].name + ' ' : '') +
                      (row.n
                        ? row.hits[field] + '/' + row.n + '명, ' + rate(row.hits[field], row.n) + '%'
                        : '응답 대기'),
                  )
                  .join(', ');
                return (
                  <button
                    type="button"
                    key={field}
                    disabled={!n}
                    aria-pressed={selected}
                    aria-label={audience + ', ' + label + ', ' + details}
                    title={details}
                    className="sv-five-cell"
                    onClick={() => onPick(i, field)}
                  >
                    <span className="sv-five-cell-label">{label}</span>
                    {rows.map((row, version) => (
                      <span
                        className="sv-five-cell-value"
                        key={version}
                        data-pre={paired && version === 0}
                        data-empty={!row.n}
                      >
                        <span className="sv-five-bar" aria-hidden="true">
                          {!!row.n && (
                            <i
                              style={{
                                width: (row.hits[field] / row.n) * 100 + '%',
                                animationDelay: field * 40 + i * 45 + 'ms',
                              }}
                            />
                          )}
                        </span>
                        <b>{line(row, field)}</b>
                      </span>
                    ))}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="sv-five-caution">
        전체는 세 그룹을 합산한 수치예요.{' '}
        {people
          ? '기억한 인원과 응답 인원을 함께 표시해요. 막대 길이는 기억률을 나타내요.'
          : '응답이 적은 그룹은 한 사람의 차이로도 기억률이 크게 달라져요.'}
      </p>
    </section>
  );
}

export default function FiveSecond() {
  return <MemoryAnalysis data={recall} sample />;
}

export function RecallView(props: ViewProps) {
  return <MemoryAnalysis key={props.data.expires} {...props} sample={false} />;
}

export function CaseRecall({ id }: { id: CaseId }) {
  return <MemoryAnalysis key={id} data={caseRecall(id)} sample caseId={id} />;
}

function MemoryAnalysis({
  data,
  suspended,
  caseId,
  sample,
  group: controlledGroup,
  onGroup,
  loadImages,
}: ViewProps & { sample: boolean; caseId?: CaseId }) {
  const paired = !!data.versions;
  const [metric, setMetric] = useState(2);
  const [localGroup, setGroup] = useState(0);
  const group = controlledGroup ?? localGroup;
  const cohort = data.groups[group] ?? empty;
  const rows = data.versions?.map((v) => v[group] ?? empty) ?? [cohort];
  const [manual, selectArm] = useState<{ group: number; version: number }>();
  // Until an arm is explicitly selected, follow the arm with responses, including on refresh.
  const version = manual?.group === group ? manual.version : paired && (rows[1].n || !rows[0].n) ? 1 : 0;
  const setVersion = (version: number) => selectArm({ group, version });
  const study = caseId ? caseExercise(caseId, version) : undefined;
  const quizItems = study?.quiz ?? quizzes;
  const labels = study
    ? study.quiz.map((q) => q.label)
    : sample
      ? shortLabels
      : ['브랜드', '상품·서비스', '혜택', '행동'];
  const hero = useRef<HTMLDivElement>(null);
  const [sort, setSort] = useState(false);
  const changeGroup = (g: number) => {
    setGroup(g);
    onGroup?.(g);
  };
  function openMetric(g: number, field: number, preferred = version) {
    changeGroup(g);
    setMetric(field);
    if (data.versions) {
      selectArm({ group: g, version: data.versions[preferred][g]?.n ? preferred : 1 - preferred });
    }
    const target = hero.current;
    if (!target) return;
    target.querySelectorAll<HTMLButtonElement>('.sv-five-tabs button')[field]?.focus({ preventScroll: true });
    const still =
      target.closest('[data-motion="off"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'start' });
  }
  const changes = (study ? [study.quiz[0].label, '첫 문장', '안내 문구', '버튼 문구'] : recallLabels).map(
    (label, i) => ({
      label,
      i,
      ...memoryChange(paired ? rows[0] : empty, rows[rows.length - 1], i),
    }),
  );
  const { before, after, gap } = changes[metric];
  const ready = paired ? gap !== null : after !== null;
  const awaiting = suspended
    ? '현재 새 참여가 중단되어 있어요. 미리보기와 기존 응답은 확인할 수 있어요.'
    : !data.groups[0].n
      ? data.started
        ? `참여자 ${data.started}명이 시작했어요. 첫 응답이 제출되면 새로고침해 주세요.`
        : '참여 링크를 공유한 뒤 응답 새로고침을 눌러 주세요.'
      : !cohort.n
        ? '이 그룹에서 응답을 기다리고 있어요. 전체를 선택하면 다른 그룹의 응답도 볼 수 있어요.'
        : (rows[0].n ? '수정 후' : '수정 전') +
          ' 시안에 첫 응답이 들어오면 두 시안의 기억률을 비교할 수 있어요.';
  const cards =
    sort && ready
      ? [...changes].sort((a, b) => (paired ? Math.abs(b.gap!) - Math.abs(a.gap!) : b.after! - a.after!))
      : changes;
  const key = group + '-' + metric;
  const max = Math.max(...changes.map((change) => change.after ?? 0));
  const weakest = [...changes].sort((a, b) => (a.after ?? 0) - (b.after ?? 0))[0];
  const selected = rows[version];
  const hasScaledRows = rows.some((row) => row.n > 10);
  return (
    <>
      <div className="sv-hero sv-five" ref={hero}>
        <div className="sv-split">
          <div>
            <div className="sv-five-top">
              <span className="sv-kicker">‘{data.keys[metric]}’ 기억률</span>
              <label className="sv-five-group">
                <select
                  aria-label="응답자 그룹"
                  value={group}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    changeGroup(next);
                  }}
                >
                  {cohorts.map((name, i) => (
                    <option value={i} key={name}>
                      {name} {data.groups[i]?.n ?? 0}명
                    </option>
                  ))}
                </select>
                <ScannerIcon name="chevron" size={16} />
              </label>
            </div>
            <div className="sv-five-readout" aria-live="polite" aria-atomic="true">
              <div className="sv-stat sv-five-stat" key={key}>
                {paired && (
                  <>
                    <span>{percent(before)}</span>
                    <ScannerIcon name="arrow" size={32} />
                  </>
                )}
                <em>{percent(after)}</em>
                {gap !== null ? (
                  <b data-sign={Math.sign(gap)}>{delta(gap)}</b>
                ) : (
                  !ready && <b data-sign="0">응답 대기</b>
                )}
              </div>
              {rows.map(({ hits, n }, i) => {
                const name = paired ? scenes[i].name : '첫 화면';
                return (
                  <button
                    type="button"
                    className="sv-five-row"
                    key={i}
                    aria-pressed={i === version}
                    onClick={() => setVersion(i)}
                    disabled={!paired}
                    aria-label={name + (n ? ', ' + n + '명 중 ' + hits[metric] + '명 기억' : ', 응답 대기')}
                  >
                    <span>{name}</span>
                    <People key={key} hits={hits[metric]} n={n} version={i} />
                    <strong>{n ? hits[metric] + '/' + n + '명' : '대기'}</strong>
                  </button>
                );
              })}
              {hasScaledRows && (
                <p className="sv-five-owner-note">11명 이상인 줄은 아이콘 한 칸이 10%를 나타내요.</p>
              )}
            </div>
            <div className="sv-tabs sv-five-tabs" role="group" aria-label="기억률 비교 항목">
              {labels.map((label, i) => (
                <button type="button" key={label} aria-pressed={metric === i} onClick={() => setMetric(i)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="sv-five-total">
              <span>
                전체 시작 {data.started}건 · 완료율{' '}
                {data.started ? rate(data.groups[0].n, data.started) + '%' : '–'}
              </span>
              <span>{paired ? '시안별 서로 다른 응답자' : '전체 응답 ' + data.groups[0].n + '건'}</span>
            </div>
          </div>
          <Preview
            data={data}
            row={selected}
            sample={sample}
            study={study}
            metric={metric}
            version={version}
            change={setVersion}
            loadImages={loadImages}
          />
        </div>
      </div>
      <section className="sv-five-panel">
        <div className="sv-five-top">
          <h3>
            {cohorts[group]} {cohort.n}명 · 무엇을 기억했나요?
          </h3>
          <button
            type="button"
            className="sv-five-sort"
            aria-pressed={sort && ready}
            disabled={!ready}
            onClick={() => setSort(!sort)}
          >
            <ScannerIcon name="compare" size={16} />
            {sort && ready ? '기본 순서로' : paired ? '변화가 큰 순' : '기억률 높은 순'}
          </button>
        </div>
        <div
          className="sv-five-grid"
          role="group"
          aria-label={paired ? '항목별 수정 전후 기억률' : '항목별 기억률'}
        >
          {cards.map(({ label, i, before: a, after: b, gap: diff }) => (
            <button
              key={i}
              type="button"
              className="sv-five-card"
              aria-pressed={metric === i}
              onClick={() => setMetric(i)}
            >
              <span className="sv-five-caption">
                <b>{label}</b>
                {ready && b === max && max > 0 && <small>{paired ? '수정 후 최고' : '기억률 최고'}</small>}
              </span>
              <span className="sv-five-line">
                <strong>
                  {paired && percent(a) + ' → '}
                  {percent(b)}
                </strong>
                {diff !== null ? (
                  <em data-sign={Math.sign(diff)}>{delta(diff)}</em>
                ) : (
                  <em data-sign="0">{ready ? cohort.hits[i] + '/' + cohort.n + '명' : '대기'}</em>
                )}
              </span>
              <span className="sv-five-track" aria-hidden="true">
                {b !== null && (a !== null || !paired) && (
                  <i style={{ left: Math.min(a ?? 0, b) + '%', width: Math.abs(diff ?? b) + '%' }} />
                )}
                {a !== null && <span style={{ left: a + '%' }} />}
                {b !== null && <b style={{ left: b + '%' }} />}
              </span>
            </button>
          ))}
        </div>
        {ready && weakest.after !== null && weakest.after < max && (
          <div className="sv-five-peek" key={group}>
            <span data-low="">
              <ScannerIcon name="focus" size={17} />
              {paired ? '수정 후 최저' : '기억률 최저'} · {weakest.label} <b>{percent(weakest.after)}</b>
            </span>
            <button type="button" onClick={() => openMetric(group, weakest.i, paired ? 1 : 0)}>
              {weakest.i === metric ? '시안에서 보기' : '이 항목 확인하기'}
              <ScannerIcon name="arrow" size={15} />
            </button>
          </div>
        )}
        <div key={key} className="sv-five-detail">
          <div className="sv-five-rewrite">
            {sample ? (
              <>
                <span>
                  <small>수정 전</small>
                  {quizItems[metric].edit[0]}
                </span>
                <ScannerIcon name="arrow" size={19} />
                <span>
                  <small>수정 후</small>
                  {quizItems[metric].edit[1]}
                </span>
              </>
            ) : (
              <>
                <span>
                  <small>{recallLabels[metric]} 등록 키워드</small>
                  {data.keys[metric]}
                </span>
                <ScannerIcon name="arrow" size={19} />
                <span>
                  <small>{paired ? '두 시안 합산' : cohorts[group]} 기억률</small>
                  {cohort.n
                    ? cohort.hits[metric] +
                      '/' +
                      cohort.n +
                      '명 · ' +
                      rate(cohort.hits[metric], cohort.n) +
                      '%'
                    : '응답 대기'}
                </span>
              </>
            )}
          </div>
          <div className="sv-five-next">
            <b>
              <ScannerIcon name="focus" size={17} />
              {ready ? '다음 테스트' : suspended ? '참여 일시 중지' : '응답 수집 중'}
            </b>
            <p>{!ready ? awaiting : sample ? quizItems[metric].next : suggestions[metric]}</p>
          </div>
        </div>
        {!data.groups[0].n && (
          <ol className="sv-five-wait" aria-label="참여 현황">
            <li>
              <ScannerIcon name="link" size={17} />
              링크 생성 완료
            </li>
            <li aria-current={!data.started ? 'step' : undefined}>
              테스트 시작 <b>{data.started}건</b>
            </li>
            <li aria-current={data.started ? 'step' : undefined}>
              완료한 응답 <b>0건</b>
            </li>
          </ol>
        )}
        <p className="sv-five-caution">
          {!cohort.n
            ? '아직 응답이 없는 항목은 대시(–)로 표시해요. 미리보기는 참여 인원에 포함되지 않아요.'
            : paired && !ready
              ? '시안별로 실제 응답이 있는 쪽의 기억률만 표시해요.'
              : sample
                ? '시안마다 ' +
                  rows[0].n +
                  '명씩 응답했어요. 여러 문구가 함께 바뀌어 한 가지 수정의 효과로 단정할 수 없어요.'
                : (paired ? '수정 전 ' + rows[0].n + '명, 수정 후 ' + rows[1].n + '명입니다. ' : '') +
                  '등록한 키워드가 포함된 응답의 비율입니다. 응답 수가 적으면 해석에 주의해 주세요.'}
        </p>
      </section>
      <AudienceComparison data={data} group={group} metric={metric} labels={labels} onPick={openMetric} />
    </>
  );
}
