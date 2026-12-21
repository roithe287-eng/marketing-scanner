'use client';
import React, { useState, useRef } from 'react';
import { dimensions, signed, type Comparison } from '@/lib/lab';
import { message, postLab } from '@/lib/labClient';
import { sameSite, siteIdentity } from '@/lib/siteIdentity';
import { ShareCard } from './Share';
import { comparison } from './examples';
import { Locked, Tasks, Track } from './Parts';
import ResultStage from './ResultStage';
import { RivalView } from '../sample/RivalDemo';
import ScannerIcon from '@/components/report/ScannerIcon';

const names = ['우리 사이트', '경쟁사 A', '경쟁사 B'];
const axisTitle = ['검색 기본', 'AI 문서', '모바일', '행동 유도', '신뢰 정보', '콘텐츠'];
function point(i: number, d: number) {
  const t = (Math.PI * i) / 3;
  return [178 + Math.sin(t) * d, 125 - Math.cos(t) * d];
}
const polygon = (scores: number[]) => scores.map((v, i) => point(i, v * 0.96).join(',')).join(' ');
function Chart({ sites }: { sites: Comparison['sites'] }) {
  return (
    <svg className="ml-radar" viewBox="0 0 356 248" aria-hidden="true">
      {[25, 50, 75, 100].map((v) => (
        <polygon fill="none" stroke="#ffffff38" key={v} points={polygon(dimensions.map(() => v))} />
      ))}
      {axisTitle.map((label, i) => {
        const [x, y] = point(i, 96);
        const [tx, ty] = point(i, 112);
        return (
          <g key={label}>
            <line x1={178} y1={125} x2={x} y2={y} stroke="#ffffff38" />
            <text
              x={tx}
              y={ty + 4}
              textAnchor={i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'}
              fontWeight="640"
              fontSize="13"
              fill="#ecf6ff"
            >
              {label}
            </text>
          </g>
        );
      })}
      {sites
        .map((s, j) => (
          <g key={s.name + j} data-color={j}>
            <polygon
              points={polygon(s.axes.map((a) => a.score))}
              fill="currentColor"
              fillOpacity={j === 0 ? 0.17 : 0.035}
              stroke="currentColor"
              strokeWidth={j === 0 ? 2.8 : 2}
              strokeLinejoin="round"
              strokeDasharray={j === 1 ? '5 3' : undefined}
            />
            {s.axes.map((a, i) => (
              <circle
                key={i}
                cx={point(i, a.score * 0.96)[0]}
                cy={point(i, a.score * 0.96)[1]}
                r={j === 0 ? 3.5 : 2.5}
                fill="currentColor"
              />
            ))}
          </g>
        ))
        .reverse()}
    </svg>
  );
}
export function ComparisonResults({ data, demo = false }: { data: Comparison; demo?: boolean }) {
  if (data.sites.length < 2 || !data.sites[0].axes.some((a) => a.facts.length))
    return <RivalView data={data} />;
  const original = <OriginalResults key={JSON.stringify(data.sites)} data={data} demo={demo} />;
  if (demo) return original;
  return (
    <ResultStage tool="compare" original={original}>
      <RivalView data={data} />
    </ResultStage>
  );
}

function OriginalResults({ data, demo }: { data: Comparison; demo: boolean }) {
  const { sites } = data;
  const axes = dimensions.map((_, i) => i).filter((i) => sites.every((s) => s.axes[i]?.facts.length));
  const count = sites[0].axes.reduce((n, a) => n + a.facts.length, 0);
  const gap = (i: number) => Math.max(...sites.slice(1).map((s) => s.axes[i].score)) - sites[0].axes[i].score;
  const weak = [...axes].sort((a, b) => gap(b) - gap(a))[0];
  const [axis, set] = useState(weak);
  if (!axes.length) return <p className="ml-tip">비교할 공통 영역이 없습니다.</p>;
  const rows = sites[0].axes[axis].facts;
  return (
    <div className="ml-stack">
      <section className="sf-night ml-viz">
        {axes.length === dimensions.length && <Chart sites={sites} />}
        <div>
          <div className="ml-kicker">공개 HTML · {count}개 항목 종합점수</div>
          <h3>
            {gap(weak) > 0 ? (
              <>
                {dimensions[weak]}에서 <em>{gap(weak)}점</em> 차이
              </>
            ) : (
              axes.length + '개 영역 모두 동점 이상입니다'
            )}
          </h3>
          <p>
            {gap(weak) > 0
              ? '이 영역의 최고점과 우리 사이트의 차이입니다.'
              : '개별 항목에서 추가 점검할 내용을 살펴보세요.'}
          </p>
          <div className="ml-leaders">
            {sites.map((s, i) => (
              <div key={i} data-color={i}>
                <b>{names[i]}</b>
                <Track color={i} value={s.total} />
                <strong>
                  {s.total}
                  <small>점</small>
                </strong>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="sf-panel ml-card">
        <div className="ml-between">
          <h3>어디에서 차이가 났나요?</h3>
          <span className="ml-chip">영역을 눌러 근거 확인</span>
        </div>
        <div className="ml-matrix" style={{ '--ml-sites': sites.length } as React.CSSProperties}>
          <div className="ml-mrow ml-names">
            <span>진단 영역</span>
            {sites.map((s, i) => (
              <span key={i}>
                <b>{names[i]}</b>
                <small>{s.name}</small>
              </span>
            ))}
          </div>
          {axes.map((i) => (
            <button
              key={i}
              type="button"
              className="ml-mrow"
              aria-pressed={i === axis}
              onClick={() => set(i)}
            >
              <b>{dimensions[i]}</b>
              {sites.map((s, j) => (
                <span key={j}>
                  <strong>{s.axes[i].score}</strong>
                  <Track color={j} value={s.axes[i].score} />
                </span>
              ))}
            </button>
          ))}
          <div className="ml-evidence" aria-live="polite">
            <h4>
              AS-IS · {dimensions[axis]} <small>경쟁사 최고점 대비 {signed(-gap(axis))}점</small>
            </h4>
            {rows.map((r) => (
              <div key={r.label} className="ml-mrow">
                <b>{r.label}</b>
                {sites.map((s, j) => {
                  const f = s.axes[axis].facts.find((f) => f.label === r.label);
                  return (
                    <span key={j} data-ok={f?.found}>
                      {!f ? '측정값 없음' : f.found ? f.value || '확인' : '미확인'}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <details className="ml-note">
          <summary>점수 계산과 비교 대상</summary>
          <p>
            각 영역의 확인 비율을 100점으로 환산합니다. 전체는 {count}개 항목 중 확인한 비율입니다. 차이는
            표시 점수 기준이며, 정적 HTML에서 미확인된 항목은 실제 화면에서 보일 수도 있습니다. AI 검색
            노출이나 실제 매출, 화면 속도는 측정하지 않습니다.
          </p>
          {sites.map((s, i) => (
            <p key={i}>
              {names[i]} · {s.industry} · {s.url || s.name}
            </p>
          ))}
        </details>
      </section>
      <ShareCard
        data={{
          title: '경쟁사 비교',
          metric: sites[0].total + '점',
          caption: '공개 페이지 ' + count + '개 항목 · 우리 사이트',
          lines: sites.map((s, i) => [names[i], s.total]),
          demo,
        }}
      />
      {demo ? (
        <Locked title="우선순위별 수정안과 개발 요청서" />
      ) : !data.tasks.length && sites[0].axes.some((axis) => axis.facts.some((f) => !f.found)) ? (
        <p className="ml-tip">미확인 항목의 수정안이 없습니다. 위 항목별 근거를 확인하세요.</p>
      ) : (
        <Tasks items={data.tasks.map((t) => ({ ...t, title: dimensions[t.axis] + ' · ' + t.label }))} />
      )}
    </div>
  );
}
type CompareInputs = { initialUrl?: string; suggestions?: string[] };
export default function Compare({ demo, ...inputs }: CompareInputs & { demo: boolean }) {
  return demo ? (
    <ComparisonResults data={comparison} demo />
  ) : (
    <CompareForm key={inputs.initialUrl} {...inputs} />
  );
}
function matchesSite(input: string, url: string) {
  const entered = input.trim();
  if (!entered) return false;
  const address = /^https?:\/\//i.test(entered) ? entered : 'https://' + entered;
  return address === url || sameSite(address, url) || sameSite(url, address);
}
function CompareForm({ initialUrl, suggestions = [] }: CompareInputs) {
  const [data, set] = useState<Comparison | null>(null),
    [busy, start] = useState(false),
    [error, fail] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const [fields, setFields] = useState([initialUrl ?? '', '', '']);
  const empty = fields.findIndex((field, i) => i > 0 && !field.trim());
  const candidates = suggestions
    .filter((url) => url.length <= 2048 && siteIdentity(url) && !matchesSite(fields[0], url))
    .filter((url, i, all) => !all.slice(0, i).some((other) => matchesSite(other, url)))
    .slice(0, 2);
  function update(index: number, value: string) {
    setFields((previous) => previous.map((field, i) => (i === index ? value : field)));
    if (data) set(null);
    if (error) fail('');
  }
  return (
    <div className="ml-stack">
      <form
        className="sf-panel ml-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const urls = new FormData(e.currentTarget)
            .getAll('site')
            .map((u) => String(u).trim())
            .filter(Boolean);
          start(true);
          fail('');
          set(null);
          try {
            set(await postLab<Comparison>({ action: 'compare', urls }));
            requestAnimationFrame(() => ref.current?.focus());
          } catch (e) {
            fail(message(e));
          } finally {
            start(false);
          }
        }}
      >
        <div className="ml-fields">
          {names.map((label, i) => (
            <label key={i}>
              {label}
              {i === 2 ? ' (선택)' : ''}
              <input
                type="text"
                inputMode="url"
                name="site"
                value={fields[i]}
                onChange={(event) => update(i, event.currentTarget.value)}
                autoCapitalize="off"
                spellCheck={false}
                maxLength={2048}
                required={i < 2}
                disabled={busy}
                placeholder={['example.com', 'a.example.org', 'b.example.net'][i]}
              />
            </label>
          ))}
        </div>
        {candidates.length > 0 && (
          <div className="rv-picks" role="group" aria-label="보고서에서 찾은 경쟁사 후보">
            <small aria-live="polite">
              {empty < 0
                ? '후보를 바꾸려면 경쟁사 주소를 먼저 지워 주세요.'
                : '후보를 누르면 ' + names[empty] + '에 주소가 입력됩니다.'}
            </small>
            {candidates.map((url) => {
              const existing = fields.findIndex((field) => matchesSite(field, url));
              const { host, pathname } = new URL(url);
              return (
                <button
                  key={url}
                  type="button"
                  className="ml-chip"
                  title={url}
                  disabled={busy || empty < 0 || existing >= 0}
                  onClick={() => update(empty, url)}
                >
                  <ScannerIcon name={existing >= 0 ? 'check' : 'link'} size={16} />
                  <span>{host + (pathname === '/' ? '' : pathname)}</span>
                  {existing >= 0 && <b>{names[existing]}</b>}
                </button>
              );
            })}
          </div>
        )}
        <div className="ml-submit">
          <p>성공 시 월 이용권의 경쟁사 분석 한도 1회를 사용합니다.</p>
          <button className="sf-btn sf-primary" disabled={busy}>
            {busy ? '공개 페이지 대조 중…' : '사이트 비교하기'}
            <ScannerIcon name="arrow" />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      <div ref={ref} tabIndex={-1}>
        {data && <ComparisonResults data={data} demo={false} />}
      </div>
    </div>
  );
}
