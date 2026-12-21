'use client';
import React, { useRef, useState, useEffect } from 'react';
import { recallLabels, cohorts, stamp, rate, questions, type TestKey, type TestStats } from '@/lib/lab';
import type { MarketingReport } from '@/lib/reportSchema';
import { canonicalPage } from '@/lib/geoComparison';
import { metadataCoverage } from '@/lib/metadataCoverage';
import { postLab, message } from '@/lib/labClient';
import { RequestError } from '@/lib/client/request';
import ScannerIcon from '@/components/report/ScannerIcon';
import { Track, Picture, Copy, Steps } from './Parts';
import { memoryChange } from '@/lib/labGrowth';
import { ShareCard } from './Share';
import { CreativePair } from './SampleScenes';
import { recall } from './examples';
import { Dial, FirstScreenPreview, RecallView } from '../sample/FiveSecond';
import ResultStage from './ResultStage';

export function RecallResult({
  data,
  loadImages,
  suspended,
}: {
  data: TestStats;
  loadImages?: () => Promise<string[]>;
  suspended?: boolean;
}) {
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
  return demos ? (
    original
  ) : (
    <ResultStage tool="recall" original={original}>
      <RecallView data={data} group={idx} onGroup={select} loadImages={loadImages} suspended={suspended} />
    </ResultStage>
  );
}

const cache = 'ms:lab:recall';
function readTests(): TestKey[] {
  try {
    return (JSON.parse(localStorage.getItem(cache) || '[]') as TestKey[]).filter(
      (t) => t.expires > Date.now() && /^[\w-]{43}$/.test(t.id) && /^[\w-]{43}$/.test(t.owner),
    );
  } catch {
    return [];
  }
}
type RecallProps = { demo: boolean; report?: MarketingReport; disabled?: boolean };

// A crawl contains text, not a screenshot. Only show a source that can be traced to this report.
function reportCues(report: MarketingReport) {
  const page = report.pageEvidence,
    url = canonicalPage(report.url);
  if (!url || (page && canonicalPage(page.requestedUrl) !== url)) return [];
  const parts = /[\n|·]|[.!?]\s/;
  const clean = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^가-힣a-z0-9%]/g, '');
  function phrase(...texts: (string | undefined)[]) {
    for (const text of texts) {
      const candidate = text?.split(parts)[0].trim().replace(/\s+/g, ' ');
      if (!candidate || candidate.length > 80 || /[,，@]|https?:\/\/|미감지|미확인/.test(candidate)) continue;
      if (clean(candidate).length >= 2) return candidate;
    }
    return '';
  }
  const brand = phrase(report.meta?.siteName);
  const distinctTitle = (texts: string[]) => texts.flatMap((text) => text.split(parts))
    .map((part) => phrase(part))
    .find((text) => text && clean(text) !== clean(brand) && !/^(home|메인|공식홈페이지|공식몰)$/.test(clean(text)));
  const headline = distinctTitle(page?.h1 ?? []);
  const clipped = metadataCoverage(page?.title, page?.description, page?.metadataTruncated);
  const product = headline || (!clipped.title && page?.title && distinctTitle([page.title])) || '';
  const benefit = (text: string) => {
    const value = clean(text);
    if (/문의|고객(?:상담|지원|센터)|쿠폰(?:함|등록|조회|내역)|^(?:쿠폰|할인|적립금)$/.test(value)) return false;
    return /무료|당일(?:배송|출고|발송)|쿠폰|할인|증정|무상|(?:포인트|원|%|배)적립|\d+%off/.test(value);
  };
  const details = [...(page?.h2 ?? []), clipped.description ? '' : page?.description ?? '']
    .map((text) => phrase(text))
    .find(benefit);
  return [
    { source: '사이트 이름', text: brand },
    { source: headline ? '대표 제목' : '페이지 제목', text: product },
    { source: '부제목·설명', text: details || '' },
    { source: '버튼', text: phrase(...(page?.ctaButtons ?? [])) },
  ];
}

function DraftPreview({
  report,
  images,
  paired,
  busy,
  fields,
  apply,
}: {
  report?: MarketingReport;
  images: string[];
  paired: boolean;
  busy: boolean;
  fields: string[];
  apply: (index: number, text: string) => void;
}) {
  const cues = report ? reportCues(report) : [];
  const noted = cues.some((cue) => cue.text);
  const uploaded = images.some(Boolean);
  if (!noted && !uploaded) return null;
  return (
    <section className="sv-block sv-five-draft" aria-label="공유 전 미리보기">
      <div className="sv-hero sv-five sv-five-prep">
        <div>
          <span className="sv-kicker">{noted ? '내 진단에서 찾은 문구' : '공유 전 미리보기'}</span>
          <h3>5초 뒤에도 떠오를 말은?</h3>
          <p>
            {noted
              ? '이미지에도 보이는 문구만 골라 키워드로 넣으세요. 길면 핵심 단어만 남겨 주세요.'
              : '선택한 이미지를 직접 확인한 뒤 링크를 만드세요.'}
          </p>
          {uploaded ? (
            images.map(
              (image, i) =>
                image && (
                  <FirstScreenPreview key={i} label={paired ? (i ? '수정 후' : '수정 전') : '첫 화면'}>
                    <img className="sv-five-real-image" src={image} alt="선택한 첫 화면" />
                  </FirstScreenPreview>
                ),
            )
          ) : (
            <FirstScreenPreview label="진단 문구">
              <div className="sv-five-transcript">
                {cues[0].text && <span>{cues[0].text}</span>}
                {cues[1].text && <strong>{cues[1].text}</strong>}
                {cues[2].text && <p>{cues[2].text}</p>}
                {cues[3].text && <b>{cues[3].text}</b>}
              </div>
            </FirstScreenPreview>
          )}
          <small>
            {uploaded
              ? '선택한 이미지로 이 기기에서만 재생해요.'
              : '수집한 문구를 재배치한 미리보기예요. 참여자에게 보여 줄 이미지는 아래에서 직접 선택하세요.'}
          </small>
        </div>
        {noted && (
          <div className="sv-five-cues">
            {cues.map(({ text, source }, i) => (
              <div key={i}>
                <span>
                  <small>
                    {recallLabels[i]}
                    {text && ' · ' + source}
                  </small>
                  <b>{text || '직접 입력'}</b>
                </span>
                {text && (
                  <button
                    type="button"
                    disabled={busy || fields[i] === text}
                    aria-label={
                      recallLabels[i] +
                      ' 키워드 ' +
                      (fields[i] === text ? '적용됨' : fields[i] ? '바꾸기' : '입력')
                    }
                    onClick={() => apply(i, text)}
                  >
                    {fields[i] === text ? '적용됨' : fields[i] ? '바꾸기' : '입력'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function Recall({ demo, report, disabled = false }: RecallProps) {
  if (demo)
    return (
      <div className="ml-stack">
        <RecallResult data={recall} />
      </div>
    );
  return (
    <RecallManager
      key={JSON.stringify([report?.url, report?.pageEvidence?.capturedAt])}
      report={report}
      disabled={disabled}
    />
  );
}

function RecallManager({ report, disabled }: Omit<RecallProps, 'demo'>) {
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
  const [fields, setFields] = useState(() => recallLabels.map(() => ''));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const edit = (index: number, value: string) =>
    setFields((old) => old.map((item, i) => (index === i ? value : item)));
  useEffect(() => {
    setList(readTests());
  }, []);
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
    // Keep the same owner's selected group, version and motion preference during refresh.
    const same = active?.id === t.id && !!stats;
    if (!same) set(null);
    try {
      set(await postLab<TestStats>({ action: 'results', id: t.id, owner: t.owner }, true));
    } catch (e) {
      const expired = e instanceof RequestError && e.status === 410;
      if (expired) {
        set(null);
        select(null);
        save(list.filter((item) => item.id !== t.id));
      }
      fail(same && !expired ? message(e) + ' 마지막으로 확인한 결과를 표시합니다.' : message(e));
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
  const link = active ? location.origin + '/lab/5s#' + active.id : '';
  return (
    <div className="ml-stack">
      {!disabled && <Steps steps={['첫 화면 등록', '참여 링크 공유', '응답 비교']} />}
      {disabled && (
        <p role="status" className="ml-tip">
          새 테스트 생성과 참여를 잠시 중단했어요. 기존 테스트의 결과 조회와 삭제는 계속 이용할 수 있어요.
        </p>
      )}
      {list.length > 0 && (
        <div className="ml-history">
          <label>
            이 브라우저에서 만든 테스트{report && ' · 다른 페이지 포함'}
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
              <option value="">{disabled ? '테스트 선택' : '새 테스트 만들기'}</option>
              {list.map((t, i) => (
                <option value={t.id} key={t.id}>
                  {stamp(t.expires - 7 * 86400000)} · {t.paired ? '전후 비교' : '한 화면'} ·{' '}
                  {t.id.slice(0, 5)}
                </option>
              ))}
            </select>
          </label>
          {active && !disabled && (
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
            <h3>{disabled ? '선택한 테스트' : '참여 링크를 공유하세요'}</h3>
            <span className="ml-chip">{stamp(active.expires)} 만료</span>
          </div>
          {!disabled && active.paired && (
            <p className="ml-mute">같은 링크로 참여하면 수정 전과 수정 후 중 한 화면만 보입니다.</p>
          )}
          {!disabled && (
            <div className="ml-submit">
              <input aria-label="참여 링크" readOnly value={link} onFocus={(e) => e.target.select()} />
              <Copy text={link} label="링크 복사" />
            </div>
          )}
          <p className="ml-mute">
            7일 후 자동 삭제합니다. 결과 확인과 삭제는 이 브라우저에서만 가능합니다. 브라우저 저장 공간을
            지우면 관리할 수 없습니다.
          </p>
          {temp && <p role="alert">브라우저에 관리 키를 저장하지 못했습니다. 이 창을 열어 두세요.</p>}
          <div className="ml-between">
            <button className="sf-btn" disabled={busy} onClick={() => results(active)}>
              {busy && !confirm ? '응답 확인 중…' : '응답 새로고침'}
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
        !disabled && (
          <>
            <DraftPreview
              report={report}
              images={paired ? [src, after] : [src]}
              paired={paired}
              busy={busy}
              fields={fields}
              apply={(i, text) => {
                edit(i, text);
                inputs.current[i]?.focus();
              }}
            />
            <form
              className="sf-panel ml-card"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || disabled) return;
                const form = new FormData(e.currentTarget);
                if (!form.has('consent')) {
                  fail('이미지 공유 권한과 보관 기간을 확인하고 동의해 주세요.');
                  return;
                }
                const keys = form.getAll('key');
                if (e.currentTarget.querySelector('[aria-busy="true"]')) {
                  fail('이미지를 준비하고 있습니다. 잠시 후 다시 눌러 주세요.');
                  return;
                }
                if (!src || (paired && !after)) {
                  fail(
                    paired
                      ? '수정 전과 수정 후 이미지를 모두 선택하세요.'
                      : '첫 화면 이미지를 선택해 주세요.',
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
                      .some((a) => a.normalize('NFKC').replace(/[^가-힣a-zA-Z0-9%]/g, '').length < 2),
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
                    true,
                  );
                  save([key, ...list]);
                  show('');
                  second('');
                  setFields(recallLabels.map(() => ''));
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
                          ref={(node) => {
                            inputs.current[i] = node;
                          }}
                          value={report ? fields[i] : undefined}
                          onChange={report ? (e) => edit(i, e.target.value) : undefined}
                          disabled={busy}
                          required
                          maxLength={80}
                          placeholder={
                            report
                              ? [
                                  '브랜드나 상호',
                                  '상품명이나 서비스명',
                                  '조건 또는 혜택',
                                  '화면 속 버튼 문구',
                                ][i]
                              : ['예시 · 온결', '수분 크림, 보습 크림', '첫 구매, 30% 할인', '구매, 주문'][i]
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
                <input required name="consent" disabled={busy} type="checkbox" />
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
          </>
        )
      )}
      {error && <p role="alert">{error}</p>}
      {stats && active && (
        <RecallResult
          key={active.id}
          data={stats}
          suspended={disabled}
          loadImages={async () =>
            (
              await postLab<{ images: string[] }>(
                { action: 'preview', id: active.id, owner: active.owner },
                true,
              )
            ).images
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
                true,
              );
              try {
                if (result.ticket)
                  sessionStorage.setItem(
                    'ms:lab:share',
                    JSON.stringify({ ticket: result.ticket, until: Date.now() + 1800000 }),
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
