'use client';

import React, { useEffect, useRef, useState } from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import { rate, recallLabels } from '@/lib/lab';
import { memoryChange } from '@/lib/labGrowth';
import { recall } from '../lab/examples';
import './five-second.css';

const scenes = [
  { name: '수정 전', title: '매일 만나는 촉촉함', line: '온결 수분 크림 · 첫 구매 할인', button: '자세히 보기' },
  { name: '수정 후', title: '온결 수분 크림', line: '첫 구매 할인 · 최대 30%', button: '할인받고 구매하기' },
];

const quizzes = [
  {
    note: '작은 설명에 있던 브랜드명 ‘온결’을 제목 맨 앞에 놓았어요.',
    question: '어떤 브랜드였나요?',
    choices: ['온빛', '온결', '고운결'],
  },
  {
    note: '‘촉촉함’이라는 표현 대신 어떤 제품인지 제목에 바로 적었어요.',
    question: '어떤 상품을 보셨나요?',
    choices: ['수분 크림', '수분 세럼', '보습 로션'],
  },
  {
    note: '‘첫 구매 할인’ 옆에 할인 폭을 ‘최대 30%’로 구체화했어요.',
    question: '누구에게 주는 할인인가요?',
    choices: ['정기 구매 고객', '재구매 고객', '첫 구매 고객'],
  },
  {
    note: '‘자세히 보기’를 ‘할인받고 구매하기’로 바꿔 버튼에 혜택과 행동을 함께 담았어요.',
    question: '버튼에 어떤 문구가 적혀 있었나요?',
    choices: ['할인받고 구매하기', '쿠폰 받기', '자세히 보기'],
  },
];

function Creative({ version }: { version: number }) {
  const scene = scenes[version];
  return (
    <div className="sv-five-ad">
      <span className="mss-photo" data-site="beauty" aria-hidden="true" />
      <div>
        <strong>{scene.title}</strong>
        <span>{scene.line}</span>
        <b>{scene.button}</b>
      </div>
    </div>
  );
}

function Trial({ version, metric }: { version: number; metric: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [phase, setPhase] = useState<'idle' | 'view' | 'quiz' | 'result'>('idle');
  const [seconds, setSeconds] = useState(5);
  const [choice, setChoice] = useState('');
  const quiz = quizzes[metric];
  const expected = metric === 3 ? scenes[version].button : metric === 2 ? '첫 구매 고객' : recall.keys[metric];

  function start() {
    setSeconds(5);
    setChoice('');
    setPhase('view');
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  useEffect(() => {
    if (phase === 'idle') return;
    title.current?.focus({ preventScroll: true });
    if (phase !== 'view') return;
    const end = performance.now() + 5000;
    const timer = window.setInterval(() => {
      const left = Math.ceil((end - performance.now()) / 1000);
      if (left <= 0) setPhase('quiz');
      else setSeconds(left);
    }, 100);
    // Don't score an interrupted view when the participant switches tabs.
    const interrupt = () => {
      if (document.hidden) dialog.current?.close();
    };
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, [phase]);

  return (
    <>
      <button type="button" className="sv-primary sv-five-start" onClick={start}>
        <ScannerIcon name="clock" size={18} />
        5초 테스트 체험하기
      </button>
      <dialog ref={dialog} className="sv-five-dialog" aria-label="5초 기억 테스트 체험" onClose={() => setPhase('idle')}>
        <div className="sv-five-top">
          <b>{scenes[version].name} · {recallLabels[metric]}</b>
          <button type="button" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        <h3 tabIndex={-1} ref={title}>
          {phase === 'view' && '5초 동안 이 화면을 봐주세요.'}
          {phase === 'quiz' && quiz.question}
          {phase === 'result' && (choice === expected ? '정확히 기억하셨어요.' : '화면을 다시 확인해 보세요.')}
        </h3>
        {phase === 'view' && (
          <>
            <Creative version={version} />
            <div className="sv-five-timer" role="timer"><span />{seconds}초</div>
          </>
        )}
        {phase === 'quiz' && (
          <div className="sv-five-choices">
            {[...quiz.choices, '기억나지 않아요'].map((value) => (
              <button key={value} type="button" onClick={() => { setChoice(value); setPhase('result'); }}>
                {value}
              </button>
            ))}
          </div>
        )}
        {phase === 'result' && (
          <>
            <p>내 답변은 ‘{choice}’</p>
            <p>화면에 나온 답은 <b>‘{expected}’</b>예요.</p>
            <Creative version={version} />
            <button type="button" className="sv-primary sv-five-start" onClick={start}>다시 체험하기</button>
          </>
        )}
        <p className="sv-five-privacy">체험 답변은 저장하거나 통계에 반영하지 않아요.</p>
      </dialog>
    </>
  );
}

export default function FiveSecond() {
  const [metric, setMetric] = useState(2);
  const [version, setVersion] = useState(1);
  if (!recall.versions) return null;
  const rows = recall.versions.map((group) => group[0]);
  const { gap } = memoryChange(rows[0], rows[1], metric);

  return (
    <div className="sv-split sv-five">
      <div>
        <div className="sv-tabs sv-five-tabs" role="group" aria-label="기억률 비교 항목">
          {recallLabels.map((label, i) => (
            <button type="button" key={label} aria-pressed={metric === i} onClick={() => setMetric(i)}>{label}</button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div className="sv-stat sv-five-stat">
            <span>‘{recall.keys[metric]}’ 기억률</span>
            <em>{gap === null ? '–' : (gap > 0 ? '+' : '') + gap + '%p'}</em>
          </div>
          {rows.map(({ hits, n }, i) => (
            <div className="sv-five-row" key={i}>
              <span>{scenes[i].name}</span>
              <div aria-hidden="true">
                {Array.from({ length: n }, (_, j) => (
                  <svg viewBox="0 0 18 24" key={j} data-hit={j < hits[metric]}>
                    <circle cx="9" cy="5" r="4" />
                    <path d="M2 21v-4.5a7 6 0 0 1 14 0V21a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 2 21Z" />
                  </svg>
                ))}
              </div>
              <strong>{hits[metric]}/{n}명</strong>
            </div>
          ))}
          <p className="sv-text sv-five-note">{quizzes[metric].note}</p>
        </div>
        <div className="sv-five-total">시작 {recall.started}건 · 완료율 {rate(recall.groups[0].n, recall.started)}%</div>
      </div>
      <div className="sv-five-preview">
        <div className="sv-five-top">
          <span className="sv-kicker">첫 화면 미리보기</span>
          <div className="sv-tabs" role="group" aria-label="체험할 화면">
            {scenes.map(({ name }, i) => (
              <button type="button" key={name} aria-pressed={i === version} onClick={() => setVersion(i)}>{name}</button>
            ))}
          </div>
        </div>
        <div className="sv-paper"><Creative version={version} /></div>
        <Trial version={version} metric={metric} />
      </div>
    </div>
  );
}
