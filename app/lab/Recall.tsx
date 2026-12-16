'use client';
import React, { useState, useEffect } from 'react';
import { recallLabels, cohorts, stamp, rate, questions, type TestKey, type TestStats } from '@/lib/lab';
import { postLab, message } from '@/lib/labClient';
import ScannerIcon from '@/components/report/ScannerIcon';
import { Track, Picture, Copy, Steps } from './Parts';
import { recall } from './examples';

export function RecallResult({ data }: { data: TestStats }) {
  const [idx, select] = useState(0);
  const group = data.groups[idx];
  return (
    <>
      <section className="sf-night ml-bench">
        <div>
          <span className="ml-kicker">5초 첫인상 테스트</span>
          <h3>
            전체 응답 <em>{data.groups[0].n}건</em>
          </h3>
          <p>링크별 최대 200회 시작</p>
        </div>
        <div>
          <small>테스트 시작</small>
          <strong>{data.started}건</strong>
        </div>
        <div>
          <small>응답 완료율</small>
          <strong>{data.started ? rate(data.groups[0].n, data.started) + '%' : '–'}</strong>
        </div>
      </section>
      <div className="sf-panel ml-card">
        <div className="ml-between">
          <h3>무엇을 기억했나요?</h3>
          <div className="ml-switch">
            {cohorts.map((s, i) => (
              <button key={i} aria-pressed={idx === i} onClick={() => select(i)}>
                {s} {data.groups[i].n}
              </button>
            ))}
          </div>
        </div>
        {group.n ? (
          group.hits.map((v, i) => (
            <div key={i} className="ml-metric">
              <b>
                {recallLabels[i]}
                <small>{data.keys[i]}</small>
              </b>
              <Track value={rate(v, group.n)} color={i === 1 ? 1 : 0} />
              <span>
                {v} / {group.n}건
              </span>
              <strong>{rate(v, group.n)}%</strong>
            </div>
          ))
        ) : (
          <div className="ml-tip">아직 이 그룹의 응답이 없습니다.</div>
        )}
        <p className="ml-mute">
          참여자가 선택한 그룹별로 응답에 등록 키워드가 포함된 비율을 표시합니다. 띄어쓰기와 대소문자는 구분하지
          않습니다. 빈칸도 전체 응답에 포함합니다.
        </p>
      </div>
    </>
  );
}

const cache = 'ms:lab:recall';
function readTests(): TestKey[] {
  try {
    return (JSON.parse(localStorage.getItem(cache) || '[]') as TestKey[]).filter(
      (t) => t.expires > Date.now() && /^[\w-]{43}$/.test(t.id) && /^[\w-]{43}$/.test(t.owner)
    );
  } catch {
    return [];
  }
}
export function Recall({ demo }: { demo: boolean }) {
  const [list, setList] = useState<TestKey[]>([]),
    [active, select] = useState<TestKey | null>(null);
  const [src, show] = useState(''),
    [busy, run] = useState(false),
    [error, fail] = useState(''),
    [confirm, ask] = useState(false);
  const [stats, set] = useState<TestStats | null>(null),
    [temp, warn] = useState(false);
  useEffect(() => {
    if (!demo) save(readTests());
  }, [demo]);
  function save(next: TestKey[]) {
    setList(next);
    try {
      localStorage.setItem(cache, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  async function results(t: TestKey) {
    run(true);
    fail('');
    ask(false);
    select(t);
    set(null);
    try {
      set(await postLab<TestStats>({ action: 'results', id: t.id, owner: t.owner }, true));
    } catch (e) {
      fail(message(e));
    } finally {
      run(false);
    }
  }
  async function remove(t: TestKey) {
    run(true);
    fail('');
    try {
      await postLab({ action: 'delete', id: t.id, owner: t.owner }, true);
      save(list.filter((item) => item.id !== t.id));
      select(null);
      set(null);
    } catch (e) {
      fail(message(e));
    } finally {
      run(false);
      ask(false);
    }
  }
  if (demo)
    return (
      <div className="ml-stack">
        <RecallResult data={recall} />
      </div>
    );
  const link = active ? location.origin + '/lab/5s#' + active.id : '';
  return (
    <div className="ml-stack">
      <Steps steps={['첫 화면 등록', '참여 링크 공유', '응답 비교']} />
      {list.length > 0 && (
        <div className="ml-history">
          <label>
            이 브라우저에서 만든 테스트
            <select
              disabled={busy}
              value={active?.id || ''}
              onChange={(e) => {
                const t = list.find((t) => t.id === e.target.value);
                if (t) void results(t);
                else {
                  select(null);
                  set(null);
                  fail('');
                }
              }}
            >
              <option value="">새 테스트 만들기</option>
              {list.map((t, i) => (
                <option value={t.id} key={t.id}>
                  {stamp(t.expires - 7 * 86400000)} 생성 · {t.id.slice(0, 5)}
                </option>
              ))}
            </select>
          </label>
          {active && (
            <button
              type="button"
              className="sf-btn"
              disabled={busy}
              onClick={() => {
                select(null);
                set(null);
                fail('');
              }}
            >
              새 테스트
            </button>
          )}
        </div>
      )}
      {active ? (
        <div className="sf-panel ml-card">
          <div className="ml-between">
            <h3>참여 링크를 공유하세요</h3>
            <span className="ml-chip">{stamp(active.expires)} 만료</span>
          </div>
          <div className="ml-submit">
            <input aria-label="참여 링크" readOnly value={link} onFocus={(e) => e.target.select()} />
            <Copy text={link} label="링크 복사" />
          </div>
          <p className="ml-mute">
            7일 후 자동 삭제합니다. 결과 확인과 삭제는 이 브라우저에서만 가능합니다. 브라우저 저장 공간을 지우면
            관리할 수 없습니다.
          </p>
          {temp && <p role="alert">브라우저에 관리 키를 저장하지 못했습니다. 이 창을 열어 두세요.</p>}
          <div className="ml-between">
            <button className="sf-btn" disabled={busy} onClick={() => results(active)}>
              응답 새로고침
            </button>
            {confirm ? (
              <div>
                <button className="sf-btn" disabled={busy} onClick={() => ask(false)}>
                  취소
                </button>
                <button disabled={busy} className="ml-danger" onClick={() => remove(active)}>
                  링크와 응답 영구 삭제
                </button>
              </div>
            ) : (
              <button className="ml-danger" disabled={busy} onClick={() => ask(true)}>
                테스트 삭제
              </button>
            )}
          </div>
        </div>
      ) : (
        <form
          className="sf-panel ml-card"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const keys = new FormData(e.currentTarget).getAll('key');
            if (!src) {
              fail('첫 화면 이미지를 선택해 주세요.');
              return;
            }
            if (
              keys.some((v) =>
                String(v)
                  .split(',')
                  .some((a) => a.replace(/[^가-힣a-zA-Z0-9%]/g, '').length < 2)
              )
            ) {
              fail('항목마다 두 글자 이상의 키워드를 입력하세요.');
              return;
            }
            run(true);
            fail('');
            try {
              const key = await postLab<TestKey>({ action: 'create', keys, consent: true, image: src }, true);
              save([key, ...list]);
              show('');
              await results(key);
            } catch (e) {
              fail(message(e));
            } finally {
              run(false);
            }
          }}
        >
          <div className="ml-two">
            <div>
              <Picture disabled={busy} value={src} onImage={show} />
              <small>휴대폰에서 한눈에 보이는 첫 화면만 올리세요.</small>
            </div>
            <div>
              <h3>기억했으면 하는 단어</h3>
              <small>정답으로 인정할 단어를 쉼표로 구분하세요. 참여자에게는 보이지 않습니다.</small>
              {recallLabels.map((s, i) => (
                <label key={i}>
                  {s}
                  <input
                    name="key"
                    disabled={busy}
                    required
                    maxLength={80}
                    placeholder={['예시 · 온결', '수분 크림, 보습 크림', '첫 구매, 30% 할인', '구매, 주문'][i]}
                  />
                </label>
              ))}
            </div>
          </div>
          <label className="ml-agree">
            <input required type="checkbox" />
            공유 권한이 있고 개인정보가 없는 이미지입니다. 링크를 가진 누구나 이미지를 볼 수 있으며,
            이미지·키워드·집계 결과를 최대 7일간 보관하는 데 동의합니다.
          </label>
          <div className="ml-submit">
            <p>무료 · 로그인 없이 24시간에 최대 3개 생성</p>
            <button className="sf-btn sf-primary" disabled={busy}>
              {busy ? '만드는 중…' : '참여 링크 만들기'}
              <ScannerIcon name="link" />
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {stats && <RecallResult key={active?.id} data={stats} />}
    </div>
  );
}

export function Participant() {
  const [phase, go] = useState<'welcome' | 'view' | 'answer' | 'done'>('welcome');
  const [error, fail] = useState(''),
    [image, show] = useState(''),
    [busy, run] = useState(false);
  const [entry, setEntry] = useState({ id: '', visitor: '' });
  async function start() {
    run(true);
    fail('');
    try {
      const id = location.hash.slice(1);
      if (!/^[\w-]{43}$/.test(id)) throw Error('참여 링크를 처음부터 끝까지 복사했는지 확인하세요.');
      const key = 'ms:lab:vote:' + id;
      let visitor = crypto.randomUUID().replaceAll('-', '');
      try {
        visitor = localStorage.getItem(key) || visitor;
        localStorage.setItem(key, visitor);
      } catch {}
      const { image } = await postLab<{ image: string }>({ action: 'start', id, visitor }, true);
      const img = new Image();
      img.src = image;
      await img.decode();
      if (document.hidden) throw Error('화면이 보일 때 다시 시작해 주세요.');
      setEntry({ id, visitor });
      show(image);
      go('view');
    } catch (e) {
      fail(message(e));
    } finally {
      run(false);
    }
  }
  useEffect(() => {
    if (phase !== 'view') return;
    const stop = () => {
      if (document.hidden) {
        show('');
        go('welcome');
        fail('화면을 벗어났습니다. 다시 시작해 주세요.');
      }
    };
    document.addEventListener('visibilitychange', stop);
    const timer = window.setTimeout(() => {
      show('');
      go('answer');
      window.scrollTo(0, 0);
    }, 5000);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [phase]);
  return (
    <div className="ml ml-participant">
      {phase === 'view' ? (
        <div className="ml-view">
          <img src={image} alt="테스트용 첫 화면" />
          <i />
        </div>
      ) : phase === 'done' ? (
        <div className="sf-night ml-join">
          <span className="ml-kicker">응답 완료</span>
          <h1>참여해 주셔서 감사합니다</h1>
          <p>내 사이트도 방문자의 기억에 남을까요?</p>
          <a className="sf-btn" href="/lab?from=share#recall">
            나도 무료로 테스트하기 <ScannerIcon name="arrow" />
          </a>
        </div>
      ) : phase === 'welcome' ? (
        <div className="sf-night ml-join">
          <span className="ml-kicker">5초 첫인상 테스트</span>
          <h1>
            잠깐 본 화면에서
            <br />
            <em>무엇이 기억에 남나요?</em>
          </h1>
          <p>
            시작하면 등록자가 공유한 이미지가 5초간 보입니다.
            <br />
            이후 기억나는 내용만 적어 주세요.
          </p>
          <button className="sf-btn" disabled={busy} onClick={start}>
            {busy ? '이미지 준비 중…' : '5초 테스트 시작'} <ScannerIcon name="arrow" />
          </button>
          <small>브라우저별 중복 응답을 줄이기 위해 임의값을 사용합니다.</small>
        </div>
      ) : (
        <form
          className="sf-panel ml-card"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const data = new FormData(e.currentTarget);
            run(true);
            fail('');
            try {
              const result = await postLab<{ ticket?: string }>(
                { action: 'answer', ...entry, answers: data.getAll('answer'), cohort: Number(data.get('cohort')) },
                true
              );
              try {
                if (result.ticket)
                  sessionStorage.setItem(
                    'ms:lab:share',
                    JSON.stringify({ ticket: result.ticket, until: Date.now() + 1800000 })
                  );
              } catch {}
              go('done');
            } catch (e) {
              fail(message(e));
            } finally {
              run(false);
            }
          }}
        >
          <h2>기억나는 만큼 적어 주세요</h2>
          <p className="ml-mute">
            모르는 항목은 비워 두세요. 개인정보는 적지 마세요. 답변은 키워드와 대조한 뒤 일치 여부만 집계합니다.
          </p>
          {questions.map((q) => (
            <label key={q}>
              {q}
              <input autoComplete="off" maxLength={120} name="answer" />
            </label>
          ))}
          <label>
            어떤 입장으로 보셨나요?
            <select required name="cohort" defaultValue="">
              <option value="" disabled>
                선택하세요
              </option>
              {cohorts.slice(1).map((v, i) => (
                <option value={i + 1} key={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button className="sf-btn sf-primary" disabled={busy}>
            {busy ? '저장 중…' : '응답 제출'}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
