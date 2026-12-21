'use client';

import React, { useEffect, useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { cohorts, rate, recallLabels } from '@/lib/lab';
import { memoryChange } from '@/lib/labGrowth';
import { recall } from '../lab/examples';
import './five-second.css';

const scenes = [
  { name: '수정 전', title: '매일 만나는 촉촉함', line: '온결 수분 크림 · 첫 구매 할인', button: '자세히 보기' },
  { name: '수정 후', title: '온결 수분 크림', line: '첫 구매 할인 · 최대 30%', button: '할인받고 구매하기' },
];

const quizzes = [
  {
    label: '브랜드', note: '제목 맨 앞에 브랜드명을 두었어요.',
    edit: ['설명 속 ‘온결’', '제목 첫 단어 ‘온결’'],
    next: '제품명은 그대로 두고 브랜드 위치만 바꿔 보세요.',
    question: '어떤 브랜드였나요?', answer: '온결', choices: ['온빛', '온결', '고운결'],
  },
  {
    label: '상품', note: '‘촉촉함’ 대신 제품 종류를 제목에 적었어요.',
    edit: ['매일 만나는 촉촉함', '온결 수분 크림'],
    next: '상품 사진을 고정하고 감성적인 제목과 제품명이 담긴 제목을 비교해 보세요.',
    question: '어떤 상품을 보셨나요?', answer: '수분 크림', choices: ['수분 크림', '수분 세럼', '보습 로션'],
  },
  {
    label: '혜택', note: '할인 대상과 할인 폭을 한 줄에 담았어요.',
    edit: ['첫 구매 할인', '첫 구매 할인 · 최대 30%'],
    next: '제목과 버튼을 고정하고 ‘최대 30%’를 넣은 경우와 뺀 경우를 비교해 보세요.',
    question: '누구에게 주는 할인인가요?', answer: '첫 구매 고객', choices: ['정기 구매 고객', '재구매 고객', '첫 구매 고객'],
  },
  {
    label: '행동', note: '버튼에 혜택과 구매 행동을 함께 담았어요.',
    edit: scenes.map((scene) => scene.button),
    next: '혜택 문구는 고정하고 ‘구매하기’와 ‘할인받고 구매하기’를 비교해 보세요.',
    question: '버튼에 어떤 문구가 적혀 있었나요?', answer: '', choices: ['할인받고 구매하기', '쿠폰 받기', '자세히 보기'],
  },
];

const correct = (index: number, version: number) => quizzes[index].answer || scenes[version].button;
const delta = (gap: number) => (gap > 0 ? '+' : '') + gap + '%p';

function Creative({ version, metric, flip }: { version: number; metric?: number; flip?: () => void }) {
  const scene = scenes[version];
  const keyword = metric === undefined ? '' : metric === 3 ? scene.button : recall.keys[metric];
  function mark(text: string) {
    if (!keyword || !text.includes(keyword)) return text;
    const [prefix, suffix] = text.split(keyword);
    return <>{prefix}<mark key={metric}>{keyword}</mark>{suffix}</>;
  }
  return (
    <div className="sv-five-ad" data-version={version}>
      {flip ? (
        <button className="mss-photo sv-five-photo" data-site="beauty" type="button" onClick={flip}
          aria-label={scenes[1 - version].name + ' 시안으로 전환'} title={scenes[1 - version].name + ' 시안 보기'}>
          <ScannerIcon name="compare" size={17} />
        </button>
      ) : <span className="mss-photo sv-five-photo" data-site="beauty" role="img" aria-label="흰색 크림 용기" />}
      <div key={version} className="sv-five-copy">
        <strong>{mark(scene.title)}</strong>
        <span>{mark(scene.line)}</span>
        <b>{mark(scene.button)}</b>
      </div>
    </div>
  );
}

function Dial({ fraction, children }: { fraction: number; children: React.ReactNode }) {
  return (
    <div className="sv-five-dial">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r="36" />
        <circle cx="42" cy="42" r="36" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - fraction * 100} />
      </svg>
      <strong>{children}</strong>
    </div>
  );
}

function Trial({ version, change }: { version: number; change: (index: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [phase, setPhase] = useState<'idle' | 'view' | 'quiz' | 'result' | 'paused'>('idle');
  const [remaining, setRemaining] = useState(5000);
  const [answers, setAnswers] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const score = answers.filter((answer, i) => answer === correct(i, version)).length;
  const seconds = Math.ceil(remaining / 1000);
  const quiz = quizzes[index];

  function start(which: number) {
    change(which);
    setRemaining(5000);
    setAnswers([]);
    setIndex(0);
    setPhase('view');
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  function choose(value: string) {
    const next = answers.slice();
    next[index] = value;
    setAnswers(next);
    if (index === quizzes.length - 1) setPhase('result');
    else setIndex(index + 1);
  }

  useEffect(() => {
    if (phase === 'idle') return;
    dialog.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
    if (phase !== 'view') return;
    const end = performance.now() + 5000;
    const timer = window.setInterval(() => {
      const left = end - performance.now();
      if (left <= 0) setPhase('quiz');
      else setRemaining(left);
    }, 50);
    const interrupt = () => {
      if (document.hidden) setPhase('paused');
    };
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, [phase, index]);

  return (
    <>
      <button type="button" className="sv-primary sv-five-start" onClick={() => start(version)}>
        <ScannerIcon name="clock" size={19} />5초 테스트 체험하기<ScannerIcon name="arrow" size={18} />
      </button>
      <dialog ref={dialog} className="sv-five-dialog" aria-label="5초 기억 테스트 체험" onClose={() => setPhase('idle')}
        onKeyDown={(event) => {
          if (phase === 'quiz' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && /^[1-4]$/.test(event.key)) {
            event.preventDefault();
            choose(quiz.choices[Number(event.key) - 1] ?? '기억나지 않아요');
          }
        }}>
        <div className="sv-five-top">
          <b>{scenes[version].name} 시안 · 5초 테스트</b>
          <button type="button" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        <h3 tabIndex={-1} ref={title} aria-live="polite">
          {phase === 'view' && '5초 뒤에 화면이 사라져요.'}
          {phase === 'quiz' && quiz.question}
          {phase === 'result' && (score === quizzes.length ? '네 가지 모두 기억하셨어요.' : '어떤 내용이 기억에 남았나요?')}
          {phase === 'paused' && '화면을 벗어나 체험을 멈췄어요.'}
        </h3>
        {phase === 'paused' && <button type="button" className="sv-primary sv-five-start" onClick={() => start(version)}>처음부터 다시 보기</button>}
        {phase === 'view' && (
          <>
            <Creative version={version} />
            <div className="sv-five-timer" role="timer" data-last={seconds === 1}>
              <Dial fraction={remaining / 5000}><span key={seconds}>{seconds}초</span></Dial>
              <div><b>화면을 기억해 보세요.</b><p>잠시 후 네 가지를 물어볼게요.</p></div>
            </div>
          </>
        )}
        {phase === 'quiz' && (
          <div key={index} className="sv-five-question">
            <div className="sv-five-progress">
              <strong>{index + 1} / {quizzes.length}</strong>
              {quizzes.map((q, i) => <i key={q.label} data-state={i === index ? 'here' : i < index ? 'past' : 'next'} />)}
            </div>
            <div className="sv-five-choices">
              {[...quiz.choices, '기억나지 않아요'].map((value, i) => (
                <button key={value} type="button" aria-pressed={answers[index] === value} onClick={() => choose(value)}>
                  <span>{i + 1}</span>{value}
                  {answers[index] === value && <ScannerIcon name="check" />}
                </button>
              ))}
            </div>
            {index > 0 && <button type="button" className="sv-five-back" onClick={() => setIndex(index - 1)}>← 이전 질문</button>}
          </div>
        )}
        {phase === 'result' && (
          <div className="sv-five-result">
            <div className="sv-five-score">
              <Dial fraction={score / quizzes.length}>{score}/{quizzes.length}</Dial>
              <div><b>내가 맞힌 항목 {score}개</b><p>보기에서 고른 체험 결과예요.</p></div>
            </div>
            <div className="sv-five-answers">
              {answers.map((answer, i) => {
                const target = correct(i, version);
                const hit = answer === target;
                return (
                  <div key={i} data-hit={hit}>
                    <b>{quizzes[i].label}</b>
                    <span>{!hit && <small>내 답변 · {answer}</small>}{hit ? target : '정답 · ' + target}</span>
                    <strong>{hit ? '정답' : '오답'}</strong>
                  </div>
                );
              })}
            </div>
            <Creative version={version} />
            <div className="sv-five-retry">
              <button type="button" onClick={() => start(version)}>다시 체험하기</button>
              <button type="button" onClick={() => start(1 - version)}>{scenes[1 - version].name} 시안 체험</button>
            </div>
          </div>
        )}
        <p className="sv-five-privacy">답변은 저장하거나 예시 통계에 반영하지 않아요.</p>
      </dialog>
    </>
  );
}

function Preview({ metric, version, change }: { metric: number; version: number; change: (index: number) => void }) {
  const touch = useRef<[number, number] | null>(null);
  return (
    <div className="sv-five-preview">
      <div className="sv-five-top">
        <span className="sv-kicker">첫 화면 비교</span>
        <div className="sv-tabs sv-five-switch" role="group" aria-label="체험할 화면" data-version={version}>
          {scenes.map(({ name }, i) => (
            <button type="button" key={name} aria-pressed={i === version} onClick={() => change(i)}>{name}</button>
          ))}
        </div>
      </div>
      <div className="sv-paper sv-five-paper" aria-live="polite"
        onTouchStart={(event) => {
          const point = event.touches[0];
          touch.current = event.touches.length === 1 ? [point.clientX, point.clientY] : null;
        }}
        onTouchEnd={(event) => {
          if (!touch.current) return;
          const dx = event.changedTouches[0].clientX - touch.current[0];
          const dy = event.changedTouches[0].clientY - touch.current[1];
          if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) change(dx < 0 ? 1 : 0);
          touch.current = null;
        }}
      >
        <Creative version={version} metric={metric} flip={() => change(1 - version)} />
        <div className="sv-five-insight" key={metric}>
          <ScannerIcon name="edit" size={16} />{quizzes[metric].note}
        </div>
      </div>
      <Trial version={version} change={change} />
    </div>
  );
}

const pairs = recall.versions;

export default function FiveSecond() {
  const [metric, setMetric] = useState(2);
  const [version, setVersion] = useState(1);
  const [group, setGroup] = useState(0);
  const [sort, setSort] = useState(false);
  if (!pairs) return null;
  const rows = pairs.map((sample) => sample[group]);
  const changes = recallLabels.map((label, i) => {
    const { before, after, gap } = memoryChange(rows[0], rows[1], i);
    return { label, i, before: before ?? 0, after: after ?? 0, gap: gap ?? 0 };
  });
  const { before, after, gap } = changes[metric];
  const cards = sort ? [...changes].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)) : changes;
  const key = group + '-' + metric;
  const max = Math.max(...changes.map((change) => change.after));
  return (
    <>
      <div className="sv-hero sv-five">
        <div className="sv-split">
          <div>
            <div className="sv-five-top">
              <span className="sv-kicker">‘{recall.keys[metric]}’ 기억률</span>
              <label className="sv-five-group">
                <select aria-label="응답자 그룹" value={group} onChange={(event) => setGroup(Number(event.target.value))}>
                  {cohorts.map((name, i) => <option value={i} key={name}>{name} {recall.groups[i].n}명</option>)}
                </select>
                <ScannerIcon name="chevron" size={16} />
              </label>
            </div>
            <div className="sv-five-readout" aria-live="polite" aria-atomic="true">
              <div className="sv-stat sv-five-stat" key={key}>
                <span>{before}%</span><ScannerIcon name="arrow" size={32} /><em>{after}%</em>
                <b data-sign={Math.sign(gap)}>{delta(gap)}</b>
              </div>
              {rows.map(({ hits, n }, i) => (
                <button type="button" className="sv-five-row" key={i} aria-pressed={i === version} onClick={() => setVersion(i)}
                  aria-label={scenes[i].name + ' 시안 보기, ' + n + '명 중 ' + hits[metric] + '명 기억'}>
                  <span>{scenes[i].name}</span>
                  <span className="sv-five-people" aria-hidden="true" key={key}>
                    {Array.from({ length: n }, (_, j) => (
                      <svg viewBox="0 0 18 26" key={j} data-hit={j < hits[metric]} style={{ animationDelay: (i * 100 + j * 45) + 'ms' }}>
                        <circle cx="9" cy="5" r="4" />
                        <path d="M2 18v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3a1.5 1.5 0 0 1-3 0v-2h-.5v7.5a1.5 1.5 0 0 1-3 0V19h-1v4.5a1.5 1.5 0 0 1-3 0V16H5v2a1.5 1.5 0 0 1-3 0" />
                      </svg>
                    ))}
                  </span>
                  <strong>{hits[metric]}/{n}명</strong>
                </button>
              ))}
            </div>
            <div className="sv-tabs sv-five-tabs" role="group" aria-label="기억률 비교 항목">
              {quizzes.map(({ label }, i) => (
                <button type="button" key={label} aria-pressed={metric === i} onClick={() => setMetric(i)}>{label}</button>
              ))}
            </div>
            <div className="sv-five-total">
              <span>전체 시작 {recall.started}건 · 완료율 {rate(recall.groups[0].n, recall.started)}%</span>
              <span>{group === 3 ? '각 1명 · 해석 주의' : '시안별 서로 다른 응답자'}</span>
            </div>
          </div>
          <Preview metric={metric} version={version} change={setVersion} />
        </div>
      </div>
      <section className="sv-five-panel">
        <div className="sv-five-top">
          <h3>{cohorts[group]} {recall.groups[group].n}명 · 무엇을 기억했나요?</h3>
          <button type="button" className="sv-five-sort" aria-pressed={sort} onClick={() => setSort(!sort)}>
            <ScannerIcon name="compare" size={16} />{sort ? '기본 순서로' : '변화가 큰 순'}
          </button>
        </div>
        <div className="sv-five-grid" role="group" aria-label="항목별 수정 전후 기억률">
          {cards.map(({ label, i, before: a, after: b, gap: diff }) => (
            <button key={i} type="button" className="sv-five-card" aria-pressed={metric === i} onClick={() => setMetric(i)}>
              <span className="sv-five-caption"><b>{label}</b>{b === max && <small>수정 후 최고</small>}</span>
              <span className="sv-five-line">
                <strong>{a}% → {b}%</strong><em data-sign={Math.sign(diff)}>{delta(diff)}</em>
              </span>
              <span className="sv-five-track" aria-hidden="true">
                <i style={{ left: Math.min(a, b) + '%', width: Math.abs(diff) + '%' }} />
                <span style={{ left: a + '%' }} /><b style={{ left: b + '%' }} />
              </span>
            </button>
          ))}
        </div>
        <div key={key} className="sv-five-detail">
          <div className="sv-five-rewrite">
            <span><small>수정 전</small>{quizzes[metric].edit[0]}</span>
            <ScannerIcon name="arrow" size={19} />
            <span><small>수정 후</small>{quizzes[metric].edit[1]}</span>
          </div>
          <div className="sv-five-next">
            <b><ScannerIcon name="focus" size={17} />다음 테스트</b>
            <p>{quizzes[metric].next}</p>
          </div>
        </div>
        <p className="sv-five-caution">시안마다 {rows[0].n}명씩 응답했어요. 여러 문구가 함께 바뀌어 한 가지 수정의 효과로 단정할 수 없어요.</p>
      </section>
    </>
  );
}
