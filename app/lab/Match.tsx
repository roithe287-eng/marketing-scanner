'use client';
import React, { useRef, useState } from 'react';
import type { Match as MatchData } from '@/lib/lab';
import type { MarketingReport } from '@/lib/reportSchema';
import { canonicalPage, matchesReportPage } from '@/lib/geoComparison';
import { message, postLab } from '@/lib/labClient';
import { CreativePair } from './SampleScenes';
import { ShareCard } from './Share';
import { match } from './examples';
import { Copy, Locked, Picture, Tasks } from './Parts';
import ScannerIcon from '@/components/report/ScannerIcon';
import { AdView } from '../sample/AdDemo';
import ResultStage from './ResultStage';

const labels = { found: '표현 일치', review: '조건 검토', missing: '미확인' };
function Results({ data, demo }: { data: MatchData; demo: boolean }) {
  const [filter, set] = useState(false);
  const [status, statusSet] = useState('');
  const count = (s: string) => data.rows.filter((r) => r.status === s).length;
  return (
    <div className="ml-stack">
      <div className="sf-night ml-match">
        <div className="ml-ring" style={{ '--p': data.score + '%' } as React.CSSProperties}>
          <div>
            <strong>{data.score}%</strong>표현 일치율
          </div>
        </div>
        <div>
          <div className="ml-kicker">{data.name}</div>
          <h3>
            {data.rows.length}개 문구 중 <em>{count('found')}개 일치</em>
          </h3>
          <p>
            {data.headline || '대표 제목 미확인'} · {data.cta || '버튼 미확인'}
          </p>
          <div className="ml-split" role="group" aria-label="판정별 필터">
            {Object.entries(labels).map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-pressed={status === key}
                onClick={() => {
                  set(false);
                  statusSet(status === key ? '' : key);
                }}
              >
                {label} <b>{count(key)}</b>
              </button>
            ))}
          </div>
        </div>
      </div>
      {demo && <CreativePair />}
      <section className="sf-panel ml-card ml-claims">
        <div className="ml-between">
          <h3>광고에서 약속한 내용</h3>
          <button
            type="button"
            className="ml-chip"
            aria-pressed={filter}
            onClick={() => {
              set(!status && !filter);
              statusSet('');
            }}
          >
            {filter || status ? '전체 보기' : '검토할 문구만'}
          </button>
        </div>
        {data.url && <p className="ml-mute">{data.url}</p>}
        <div className="ml-pair-head">
          <b>광고 문구</b>
          <b>랜딩페이지에서 확인한 내용</b>
          <b>판정</b>
        </div>
        {status && !count(status) && (
          <p className="ml-tip" role="status">
            선택한 판정에 해당하는 문구가 없습니다.
          </p>
        )}
        <span className="sr-only" role="status">
          {data.rows.filter((r) => (status ? r.status === status : !filter || r.status !== 'found')).length}개
          문구 표시 중
        </span>
        {data.rows
          .filter((r) => (status ? r.status === status : !filter || r.status !== 'found'))
          .map((r, i) => (
            <div className="ml-pair" key={i}>
              <div>
                <small>광고 문구</small>
                <b>{r.claim}</b>
              </div>
              <div className="ml-proof">
                <small>{r.where}</small>
                <p>{r.evidence}</p>
              </div>
              <b className="ml-chip" data-state={r.status}>
                {labels[r.status]}
              </b>
            </div>
          ))}
        {filter && count('found') === data.rows.length && <p>모든 문구가 일치합니다.</p>}
        <p className="ml-mute">
          중복을 뺀 문구 중 원문 표현이 일치한 비율입니다. 숫자·제한 조건이 다르거나 일부 단어만 보이면 검토로
          분류합니다. 동적 화면과 배너 속 글자, 실제 노출 위치는 따로 확인하세요.
        </p>
      </section>
      <ShareCard
        data={{
          title: '광고 일치도',
          metric: data.score + '%',
          caption: '광고 문구 ' + data.rows.length + '개 · 표현 일치율',
          lines: Object.entries(labels).map(([k, v]) => [v, count(k)]),
          demo,
          unit: '건',
        }}
      />
      {demo ? (
        <Locked title="첫 제목과 버튼 수정안 · 광고 전환 검수" />
      ) : (
        <>
          {!!data.proposals?.length && (
            <section className="sf-panel ml-card">
              <div className="ml-between">
                <h3>랜딩페이지 수정안</h3>
                <Copy text={data.proposals?.join('\n') || ''} />
              </div>
              <ol className="ml-proposals">
                {data.proposals?.map((p, i) => (
                  <li key={i}>
                    <b>0{i + 1}</b>
                    {p}
                  </li>
                ))}
              </ol>
            </section>
          )}
          <Tasks items={data.rows.flatMap((r) => (r.task ? [{ ...r.task, title: r.claim }] : []))} />
        </>
      )}
    </div>
  );
}
type MatchProps = { demo: boolean; ocr: boolean; initialUrl?: string; report?: MarketingReport };

// Keep the capture scoped to this exact product URL, including its variant query.
// A merchant's catalogue, an AI suggestion or schema-only value isn't visible ad copy.
export function landingCues(report: MarketingReport | undefined, url: string) {
  const cues: { label: string; text: string }[] = [];
  const page = report?.pageEvidence;
  const final = page && canonicalPage(page.finalUrl);
  if (
    !report ||
    !page ||
    !final ||
    !matchesReportPage(report, url) ||
    canonicalPage(page.requestedUrl) !== canonicalPage(report.url) ||
    report.siteDiagnostics?.limited
  )
    return cues;
  function add(label: string, value?: string) {
    const text = value?.replace(/\s+/g, ' ').trim();
    if (!text || text.length < 2 || text.length > 110 || cues.some((c) => c.text === text)) return false;
    cues.push({ label, text });
    return true;
  }
  if (!page.h1.some((text) => add('대표 제목', text)) && !page.metadataTruncated?.title)
    add('검색 제목', page.title);
  const audit = report.siteDiagnostics;
  const offer =
    audit && canonicalPage(audit.targetUrl) === final
      ? audit.pages.find((p) => !p.noindex && canonicalPage(p.url) === final)?.productOffer
      : undefined;
  if (offer) {
    const field = (id: string) => offer.fields.find((f) => f.id === id)?.page;
    const price = field('price');
    if (price && field('currency') === 'KRW') {
      const printed = page.bodyText
        .match(/(?<![\d,.])\d[\d,]*\s*원/g)
        ?.find((v) => v.replace(/[,\s원]/g, '') === price);
      add('판매가', printed);
    }
    const stock = field('inventory');
    if (stock && page.bodyText.split('\n').some((line) => line.trim() === stock)) add('재고 표시', stock);
  }
  page.ctaButtons.some((text) => add('행동 버튼', text));
  return cues;
}

export default function Match({ demo, ocr, initialUrl, report }: MatchProps) {
  const source = initialUrl ?? report?.url ?? '';
  return demo ? (
    <Results demo data={match} />
  ) : (
    <MatchForm
      key={source + '/' + report?.pageEvidence?.capturedAt}
      ocr={ocr}
      initialUrl={source}
      report={report}
    />
  );
}

function MatchForm({ ocr, initialUrl = '', report }: Omit<MatchProps, 'demo'>) {
  const [url, setUrl] = useState(initialUrl);
  const cues = landingCues(report, url);
  const [trialCopy, setTrialCopy] = useState<string | null>(null);
  const trial = trialCopy !== null;
  const [image, setImage] = useState(''),
    [ad, setAd] = useState(''),
    [consent, accept] = useState(false);
  const copy = trialCopy ?? ad;
  const [busy, run] = useState(''),
    [error, fail] = useState(''),
    [data, set] = useState<MatchData | null>(null);
  const out = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  function switchMode() {
    setTrialCopy(trial ? null : cues.map((c) => c.text).join('\n'));
    set(null);
    fail('');
    requestAnimationFrame(() => textarea.current?.focus());
  }
  async function read() {
    run('ocr');
    fail('');
    set(null);
    try {
      const { lines } = await postLab<{ lines: string[] }>({ action: 'read', image, consent });
      setAd(lines.join('\n'));
    } catch (e) {
      fail(message(e));
    } finally {
      run('');
    }
  }
  return (
    <div className="ml-stack">
      <form
        className="sf-panel ml-card"
        onChange={() => {
          if (data) set(null);
          if (error) fail('');
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const claims = copy
            .split(/\r?\n/)
            .map((v) => v.trim())
            .filter(Boolean);
          if (!claims.length || claims.length > 10 || claims.some((v) => v.length < 2 || v.length > 110)) {
            fail('한 줄에 2~110자씩, 최대 10줄을 입력하세요.');
            return;
          }
          run('match');
          fail('');
          set(null);
          try {
            set(await postLab<MatchData>({ action: 'match', url, claims }));
            requestAnimationFrame(() => out.current?.focus());
          } catch (e) {
            fail(message(e));
          } finally {
            run('');
          }
        }}
      >
        {!!cues.length && (
          <section className="adx-capture" aria-label="진단 페이지에서 확인한 문구">
            <header>
              <h3>
                <ScannerIcon name="scan" size={19} />
                진단 때 수집한 페이지 문구
              </h3>
              <button type="button" disabled={!!busy} aria-pressed={trial} onClick={switchMode}>
                {trial ? '실제 광고 입력으로 돌아가기' : '페이지 문구로 테스트'}
                <ScannerIcon name={trial ? 'reset' : 'arrow'} size={16} />
              </button>
            </header>
            <dl>
              {cues.map(({ label, text }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <p role="status">
              {trial
                ? '테스트 모드입니다. 아래 문구를 바꿔 현재 페이지와 대조해 보세요. 입력한 실제 광고는 따로 유지됩니다.'
                : '광고가 준비되지 않았다면 수집한 문구로 먼저 테스트해 보세요. 실제 일치도는 아래에 광고 원문을 입력해 확인하세요.'}
              {cues.some((c) => c.label === '검색 제목') && ' 검색 제목은 본문에서도 확인되는지 대조합니다.'}
            </p>
          </section>
        )}
        <div className="ml-two ml-adform">
          {ocr && !trial && (
            <div className="ml-uploader">
              <h4>
                광고 이미지 <small>선택</small>
              </h4>
              <Picture
                value={image}
                disabled={!!busy}
                onImage={(v) => {
                  setImage(v);
                  set(null);
                  accept(false);
                }}
              />
              {image ? (
                <>
                  <label className="ml-agree">
                    <input type="checkbox" checked={consent} onChange={(e) => accept(e.target.checked)} />
                    개인정보 없는 광고 이미지를 문구 인식용으로 OpenAI에 보내는 데 동의합니다.
                  </label>
                  <button type="button" className="sf-btn" disabled={!consent || !!busy} onClick={read}>
                    {busy === 'ocr' ? '문구 확인 중…' : copy ? '이미지 문구로 교체' : '이미지 문구 읽기'}
                  </button>
                  <small>성공 시 상세 분석 1회 사용</small>
                </>
              ) : (
                <small>이미지가 없다면 문구만 입력하세요.</small>
              )}
            </div>
          )}
          <div>
            <label>
              <span>
                {trial ? '테스트 문구' : '실제 광고 핵심 문구'}{' '}
                <span className="ml-limit">{copy.split(/\r?\n/).filter((v) => v.trim()).length} / 10줄</span>
              </span>
              <textarea
                ref={textarea}
                required
                disabled={!!busy}
                rows={5}
                value={copy}
                maxLength={1200}
                onChange={(e) => (trial ? setTrialCopy : setAd)(e.target.value)}
                placeholder={
                  trial
                    ? '테스트할 문구를 한 줄씩 입력하세요.'
                    : '광고에 표시된 혜택과 적용 조건을 한 줄씩 입력하세요.'
                }
              />
            </label>
            <small>
              한 줄에 한 가지 혜택을 조건과 함께 입력하세요.
              {!trial && image && ' 이미지에서 읽은 숫자와 문구는 제출 전 확인해 주세요.'}
            </small>
            <label>
              {trial ? '진단한 도착 URL · 테스트 중에는 고정' : '광고 도착 URL'}
              <input
                autoCapitalize="off"
                spellCheck={false}
                inputMode="url"
                name="url"
                value={url}
                readOnly={trial}
                onChange={(e) => setUrl(e.target.value)}
                required
                maxLength={2048}
                disabled={!!busy}
                placeholder="example.com/product"
              />
            </label>
          </div>
        </div>
        <div className="ml-submit">
          <p>
            {trial
              ? '페이지 문구 테스트는 실제 광고 일치도와 구분됩니다.'
              : '공개된 텍스트를 기준으로 대조합니다.'}
          </p>
          <button className="sf-btn sf-primary" disabled={!!busy}>
            {busy === 'match' ? '문구 대조 중…' : trial ? '테스트 문구 대조하기' : '일치도 분석하기'}
            <ScannerIcon name="arrow" />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      <div tabIndex={-1} ref={out}>
        {data && (
          <ResultStage
            tool="match"
            example={trial}
            original={trial ? undefined : <Results data={data} demo={false} />}
          >
            {trial && (
              <div className="adx-trial-result" role="status">
                <span>
                  <b>페이지 문구 테스트</b>진단 때 수집한 문구를 바탕으로 테스트한 결과입니다. 실제 광고의
                  일치율은 광고 원문으로 확인하세요.
                </span>
                <button type="button" onClick={switchMode}>
                  실제 광고 입력하기 <ScannerIcon name="arrow" size={16} />
                </button>
              </div>
            )}
            <AdView data={data} trial={trial} image={!trial && ocr ? image : undefined} />
          </ResultStage>
        )}
      </div>
    </div>
  );
}
