'use client';
import React, { useState, useEffect } from 'react';
import { recallLabels, cohorts, stamp, rate, questions, type TestKey, type TestStats } from '@/lib/lab';
import { postLab, message } from '@/lib/labClient';
import ScannerIcon from '@/components/report/ScannerIcon';
import { Track, Picture, Copy, Steps } from './Parts';
import { memoryChange } from '@/lib/labGrowth';
import { ShareCard } from './Share';
import { CreativePair } from './SampleScenes';
import { recall } from './examples';
import { Dial, RecallView } from '../sample/FiveSecond';
import ResultStage from './ResultStage';

export function RecallResult({ data, loadImages }: { data: TestStats; loadImages?: () => Promise<string[]> }) {
  const [idx, select] = useState(0);
  const group = data.groups[idx],
    versions = data.versions;
  const demos = data === recall;
  const before = versions?.[0][idx],
    after = versions?.[1][idx];
  const change =
    before && after ? recallLabels.map((label, i) => ({ label, ...memoryChange(before, after, i) })) : null;
  const original = (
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
      {demos && <CreativePair recall />}
      <div className="sf-panel ml-card">
        <div className="ml-between">
          <h3>{versions ? '수정 전후 기억률' : '무엇을 기억했나요?'}</h3>
          <div className="ml-switch ml-cohorts" role="group" aria-label="응답 그룹">
            {cohorts.map((s, i) => (
              <button key={i} aria-pressed={idx === i} onClick={() => select(i)}>
                {s} {data.groups[i].n}
              </button>
            ))}
          </div>
        </div>
        {change && before && after && (
          <div className="ml-change" aria-live="polite">
            <div className="ml-legend">
              <span>수정 전 {before.n}명</span>
              <span>수정 후 {after.n}명</span>
            </div>
            {change.map(({ label, before: a, after: b, gap }, i) => (
              <div key={label} className="ml-metric">
                <b>{label}</b>
                <div>
                  <Track value={a ?? 0} />
                  <Track color={1} value={b ?? 0} />
                </div>
                <span>
                  {a === null ? '–' : a + '%'} → {b === null ? '–' : b + '%'}
                </span>
                <strong data-loss={gap !== null && gap < 0}>
                  {gap === null ? '대기' : (gap > 0 ? '+' : '') + gap + '%p'}
                </strong>
              </div>
            ))}
            <p className="ml-mute">
              {!before.n || !after.n
                ? '두 화면에 모두 응답이 들어오면 차이를 표시합니다.'
                : '서로 다른 참여자에게 한 화면씩 보여줬습니다. 반올림한 비율의 차이이며 적은 응답으로 효과를 단정하기 어렵습니다.'}
            </p>
          </div>
        )}
        {versions && (
          <h4 className="ml-combined">
            두 화면 합산 · {cohorts[idx]} {group.n}건
          </h4>
        )}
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
          참여자가 선택한 그룹별로 응답에 등록 키워드가 포함된 비율을 표시합니다. 띄어쓰기와 대소문자는
          구분하지 않습니다. 빈칸도 전체 응답에 포함합니다.
        </p>
      </div>
      {group.n > 0 && (
        <ShareCard
          data={{
            demo: demos,
            title: '5초 첫인상 테스트',
            metric: group.n + '건',
            caption: cohorts[idx] + ' 응답 · ' + (versions ? '두 화면 합산 기억률' : '기억률'),
            lines: recallLabels.map((label, i) => [label, rate(group.hits[i], group.n)]),
            unit: '%',
            note: '등록한 키워드가 응답에 포함된 비율입니다.',
          }}
        />
      )}
    </>
  );
  return demos ? original : (
    <ResultStage tool="recall" original={original}>
      <RecallView data={data} group={idx} onGroup={select} loadImages={loadImages} />
    </ResultStage>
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
  const [paired, pair] = useState(false),
    [after, second] = useState('');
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
                  {stamp(t.expires - 7 * 86400000)} · {t.paired ? '전후 비교' : '한 화면'} ·{' '}
                  {t.id.slice(0, 5)}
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
          {active.paired && (
            <p className="ml-mute">같은 링크로 참여하면 수정 전과 수정 후 중 한 화면만 보입니다.</p>
          )}
          <div className="ml-submit">
            <input aria-label="참여 링크" readOnly value={link} onFocus={(e) => e.target.select()} />
            <Copy text={link} label="링크 복사" />
          </div>
          <p className="ml-mute">
            7일 후 자동 삭제합니다. 결과 확인과 삭제는 이 브라우저에서만 가능합니다. 브라우저 저장 공간을
            지우면 관리할 수 없습니다.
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
            if (e.currentTarget.querySelector('[aria-busy="true"]')) {
              fail('이미지를 준비하고 있습니다. 잠시 후 다시 눌러 주세요.');
              return;
            }
            if (!src || (paired && !after)) {
              fail(
                paired ? '수정 전과 수정 후 이미지를 모두 선택하세요.' : '첫 화면 이미지를 선택해 주세요.'
              );
              return;
            }
            if (paired && src === after) {
              fail('수정 전과 다른 이미지를 올려 주세요.');
              return;
            }
            if (
              keys.some((v) =>
                String(v)
                  .split(',')
                  .some((a) => a.replace(/[^가-힣a-zA-Z0-9%]/g, '').length < 2)
              )
            ) {
              fail('각 키워드를 두 글자 이상 입력하고 마지막 쉼표는 지워 주세요.');
              return;
            }
            run(true);
            fail('');
            try {
              const key = await postLab<TestKey>(
                { action: 'create', keys, consent: true, image: src, ...(paired ? { after } : {}) },
                true
              );
              save([key, ...list]);
              show('');
              second('');
              pair(false);
              await results(key);
            } catch (e) {
              fail(message(e));
            } finally {
              run(false);
            }
          }}
        >
          <div className="ml-between ml-mode">
            <h3>어떤 화면을 테스트할까요?</h3>
            <div className="ml-switch" aria-label="테스트 방식" role="group">
              {['한 화면', '수정 전후 비교'].map((title, i) => (
                <button
                  type="button"
                  disabled={busy}
                  key={title}
                  aria-pressed={paired === !!i}
                  onClick={() => {
                    pair(!!i);
                    fail('');
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-two ml-compose" data-paired={paired}>
            <div className="ml-uploads">
              <div className="ml-uploader">
                <h4>{paired ? '수정 전' : '첫 화면 이미지'}</h4>
                <Picture
                  allowCrop
                  disabled={busy}
                  name={paired ? '수정 전' : '첫 화면'}
                  value={src}
                  onImage={show}
                />
              </div>
              {paired && (
                <div className="ml-uploader">
                  <h4>수정 후</h4>
                  <Picture allowCrop disabled={busy} name="수정 후" value={after} onImage={second} />
                </div>
              )}
            </div>
            <div className="ml-words">
              <h4>기억했으면 하는 단어</h4>
              <small>같은 뜻의 표현은 쉼표로 구분하세요. 참여자에게는 보이지 않습니다.</small>
              <div className="ml-keygrid">
                {recallLabels.map((s, i) => (
                  <label key={i}>
                    {s}
                    <input
                      name="key"
                      disabled={busy}
                      required
                      maxLength={80}
                      placeholder={
                        ['예시 · 온결', '수분 크림, 보습 크림', '첫 구매, 30% 할인', '구매, 주문'][i]
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
          <p className="ml-instruction">
            <ScannerIcon name="scan" size={18} />
            {paired
              ? '같은 크기의 화면 두 장을 올리세요. 같은 링크로 참여해도 한 사람에게는 한 장만 보입니다.'
              : '휴대폰에서 스크롤 없이 보이는 첫 화면을 위 이미지 영역에 끌어 놓거나 선택하세요.'}
          </p>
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
      {stats && active && (
        <RecallResult
          key={active.id}
          data={stats}
          loadImages={async () =>
            (await postLab<{ images: string[] }>({ action: 'preview', id: active.id, owner: active.owner }, true))
              .images
          }
        />
      )}
    </div>
  );
}

function Countdown() {
  const [remaining, setRemaining] = useState(5000);
  useEffect(() => {
    const end = performance.now() + 5000;
    const interval = window.setInterval(() => setRemaining(Math.max(0, end - performance.now())), 50);
    return () => window.clearInterval(interval);
  }, []);
  const seconds = Math.ceil(remaining / 1000);
  return (
    <div className="sv-five-clock" role="timer">
      <Dial fraction={remaining / 5000}>
        <span key={seconds}>{seconds}초</span>
      </Dial>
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
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.ml-participant h2')?.focus());
      window.scrollTo(0, 0);
    }, 5000);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [phase]);
  return (
    <div className="ml ml-participant">
      {phase === 'view' ? (
        <div className="ml-view sv-five-participant">
          <img src={image} alt="테스트용 첫 화면" />
          <Countdown />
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
                {
                  action: 'answer',
                  ...entry,
                  answers: data.getAll('answer'),
                  cohort: Number(data.get('cohort')),
                },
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
          <h2 tabIndex={-1}>기억나는 만큼 적어 주세요</h2>
          <p className="ml-mute">
            모르는 항목은 비워 두세요. 개인정보는 적지 마세요. 답변은 키워드와 대조한 뒤 일치 여부만
            집계합니다.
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
