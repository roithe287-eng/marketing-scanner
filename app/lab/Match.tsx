'use client';
import React, { useRef, useState } from 'react';
import type { Match as MatchData } from '@/lib/lab';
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
          {!!data.proposals?.length && <section className="sf-panel ml-card">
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
          </section>}
          <Tasks items={data.rows.flatMap((r) => (r.task ? [{ ...r.task, title: r.claim }] : []))} />
        </>
      )}
    </div>
  );
}
export default function Match({ demo, ocr, initialUrl }: { demo: boolean; ocr: boolean; initialUrl?: string }) {
  const [image, setImage] = useState(''),
    [copy, setCopy] = useState(''),
    [consent, accept] = useState(false);
  const [busy, run] = useState(''),
    [error, fail] = useState(''),
    [data, set] = useState<MatchData | null>(null);
  const out = useRef<HTMLDivElement>(null);
  async function read() {
    run('ocr');
    fail('');
    set(null);
    try {
      const { lines } = await postLab<{ lines: string[] }>({ action: 'read', image, consent });
      setCopy(lines.join('\n'));
    } catch (e) {
      fail(message(e));
    } finally {
      run('');
    }
  }
  if (demo) return <Results demo data={match} />;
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
          const url = new FormData(e.currentTarget).get('url'),
            claims = copy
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
        <div className="ml-two ml-adform">
          {ocr && (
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
                광고 핵심 문구{' '}
                <span className="ml-limit">{copy.split(/\r?\n/).filter((v) => v.trim()).length} / 10줄</span>
              </span>
              <textarea
                required
                disabled={!!busy}
                rows={5}
                value={copy}
                maxLength={1200}
                onChange={(e) => setCopy(e.target.value)}
                placeholder={'첫 구매 30% 할인\n5만 원 이상 무료배송\n평일 오후 2시 전 주문 시 당일 발송'}
              />
            </label>
            <small>
              한 줄에 한 가지 혜택을 조건과 함께 입력하세요. 이미지에서 읽은 숫자와 문구는 제출 전 확인해
              주세요.
            </small>
            <label>
              광고 도착 URL
              <input
                autoCapitalize="off"
                spellCheck={false}
                inputMode="url"
                name="url"
                defaultValue={initialUrl}
                required
                maxLength={2048}
                disabled={!!busy}
                placeholder="example.com/product"
              />
            </label>
          </div>
        </div>
        <div className="ml-submit">
          <p>공개된 텍스트를 기준으로 대조합니다.</p>
          <button className="sf-btn sf-primary" disabled={!!busy}>
            {busy === 'match' ? '문구 대조 중…' : '일치도 분석하기'}
            <ScannerIcon name="arrow" />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      <div tabIndex={-1} ref={out}>
        {data && (
          <ResultStage tool="match" original={<Results data={data} demo={false} />}>
            <AdView data={data} image={ocr ? image : undefined} />
          </ResultStage>
        )}
      </div>
    </div>
  );
}
