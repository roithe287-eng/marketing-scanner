'use client';
import React, { useEffect, useState } from 'react';
import { labIds, tools, rate, cohorts, type LabStats, type LabSettings } from '@/lib/lab';
import { postLab, message } from '@/lib/labClient';
import { requestJson } from '@/lib/client/request';
import ScannerIcon from '@/components/report/ScannerIcon';

const num = (n: number) => (n || 0).toLocaleString('ko-KR');
export default function LabAdmin({ revision }: { revision: number }) {
  const [data, load] = useState<LabStats | null>(null),
    [draft, set] = useState<LabSettings | null>(null),
    [days, period] = useState(7),
    [rev, refresh] = useState(0);
  const [error, fail] = useState(''),
    [busy, run] = useState(false),
    [saved, notify] = useState(false);
  useEffect(() => {
    let live = true;
    run(true);
    fail('');
    requestJson<LabStats>('/api/lab?admin=1', { cache: 'no-store' })
      .then((v) => {
        if (live) {
          load(v);
          set(v.settings);
        }
      })
      .catch((e) => {
        if (live) fail(message(e));
      })
      .finally(() => {
        if (live) run(false);
      });
    return () => {
      live = false;
    };
  }, [revision, rev]);
  const rows = data?.days.slice(0, days) || [];
  const total = (key: string) => rows.reduce((n, d) => n + Number(d.counts[key] || 0), 0);
  const sum = (suffix: string) => labIds.reduce((n, id) => n + total(id + ':' + suffix), 0);
  const daily = rows
    .map((d) => ({ day: d.day, n: labIds.reduce((n, id) => n + Number(d.counts[id + ':run'] || 0), 0) }))
    .reverse();
  const sectors = Array.from(
    new Set(rows.flatMap((d) => Object.keys(d.counts).filter((k) => k.startsWith('compare:sector:'))))
  ).sort((a, b) => total(b) - total(a));
  const changed = JSON.stringify(data?.settings) !== JSON.stringify(draft);
  const ratio = (n: number, d: number) => (d ? rate(n, d) + '%' : '–');
  return (
    <section id="admin-lab" tabIndex={-1} className="ml-admin">
      <div className="mla-head">
        <h2>진단 도구 운영</h2>
        <div>
          {[1, 7, 30].map((n) => (
            <button key={n} aria-pressed={n === days} onClick={() => period(n)}>
              {n === 1 ? '오늘' : n + '일'}
            </button>
          ))}
          <button aria-label="도구 현황 새로고침" disabled={busy || changed} onClick={() => refresh(rev + 1)}>
            <ScannerIcon name="reset" />
          </button>
        </div>
      </div>
      {busy && <p role="status">처리 중입니다.</p>}
      {error && (
        <p className="access-error" role="alert">
          {error}
        </p>
      )}
      {data && draft && (
        <>
          <section className="sf-night mla-numbers">
            {(
              [
                ['도구 열람', sum('view')],
                ['실행·기록 조회', sum('run')],
                ['이용 문의', sum('lead')],
                ['유료 승인', sum('paid')],
              ] as const
            ).map(([s, n]) => (
              <div key={s}>
                <span>{s}</span>
                <b>
                  {num(n)}
                  <small>건</small>
                </b>
              </div>
            ))}
          </section>
          <section className="sf-panel">
            <h3>도구별 이용 내역</h3>
            <div className="mla-row mla-title">
              {['도구', '열람', '실행', '문의', '승인', '유료 승인'].map((t) => (
                <b key={t}>{t}</b>
              ))}
            </div>
            {labIds.map((id) => (
              <div key={id} className="mla-row">
                <a href={'/lab#' + id}>{tools[id].name} ↗</a>
                {['view', 'run', 'lead', 'approved', 'paid'].map((s, i) => (
                  <span key={s}>
                    <small>{['열람', '실행', '문의', '승인', '유료 승인'][i]}</small>
                    {num(total(id + ':' + s))}
                  </span>
                ))}
              </div>
            ))}
            <p>
              한국 시간 기준입니다. 실행에는 테스트 생성과 기록이 있는 조회가 포함됩니다. 문의는 30분 내 마지막으로
              열어 본 도구에 연결합니다. 승인일 기준으로 집계하며 유료 승인은 승인 당시의 유료 표시입니다. 실제
              입금 내역과 다를 수 있습니다.
            </p>
            <h3>일별 실행 추이</h3>
            {sum('run') ? (
              <>
                <div className="mla-chart">
                  {daily.map((d) => (
                    <span key={d.day} title={d.day + ' · ' + num(d.n) + '건'}>
                      <i style={{ height: (100 * d.n) / Math.max(1, ...daily.map((v) => v.n)) + '%' }} />
                      <span className="sr-only">
                        {d.day} {d.n}건
                      </span>
                    </span>
                  ))}
                </div>
                <div className="mla-head">
                  <small>{daily[0].day}</small>
                  <small>최대 {num(Math.max(...daily.map((v) => v.n)))}건</small>
                  <small>{daily[daily.length - 1].day}</small>
                </div>
              </>
            ) : (
              <p>이 기간에는 실행 기록이 없습니다.</p>
            )}
          </section>
          <div className="mla-grid">
            <section className="sf-panel">
              <h3>5초 테스트</h3>
              {[
                ['참여 시작', total('recall:start')],
                ['응답 완료', total('recall:answer')],
                ['공유 후 도구 열람', sum('referred')],
                ...cohorts.slice(1).map((s, i) => [s + ' 응답', total('recall:group:' + (i + 1))]),
              ].map(([s, v]) => (
                <div className="mla-head" key={s}>
                  <span>{s}</span>
                  <b>{num(Number(v))}건</b>
                </div>
              ))}
            </section>
            <section className="sf-panel">
              <h3>재진단과 비교</h3>
              {[7, 30].map((n) => (
                <div className="mla-head" key={n}>
                  <span>{n}일 내 재진단</span>
                  <b>
                    {num(total('repeat' + n))}건 · {ratio(total('repeat' + n), total('diagnosis'))}
                  </b>
                </div>
              ))}
              <p>
                기간 중 고객 종합 진단 {num(total('diagnosis'))}건 가운데 같은 계정의 직전 진단이 해당 일수 내에
                있었던 비율입니다.
              </p>
              <div className="mla-head">
                <span>광고 이미지 문구 인식</span>
                <b>{num(total('match:ocr'))}건</b>
              </div>
              <div className="mla-head">
                <span>비교 표본 확보 조회</span>
                <b>{num(total('bench:ready'))}건</b>
              </div>
              <details>
                <summary>경쟁사 비교 업종별 건수</summary>
                {sectors.length ? (
                  sectors.map((s) => (
                    <div className="mla-head" key={s}>
                      <span>{s.slice(15)}</span>
                      <b>{num(total(s))}건</b>
                    </div>
                  ))
                ) : (
                  <p>비교 기록이 없습니다.</p>
                )}
              </details>
            </section>
          </div>
          <form
            className="sf-panel"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!changed || busy) return;
              run(true);
              fail('');
              notify(false);
              try {
                await postLab({ action: 'settings', settings: draft, before: data.settings });
                load({ ...data, settings: draft });
                notify(true);
              } catch (e) {
                fail(message(e));
              } finally {
                run(false);
              }
            }}
          >
            <h3>도구별 일일 한도</h3>
            <p>
              0을 저장하면 해당 도구를 중지합니다. 5초 테스트는 전체 생성 한도이며 중지해도 기존 결과 열람과 삭제는
              가능합니다. 다른 항목은 계정 또는 허용 네트워크 IP별 요청 한도입니다. 기존 이용권 한도도 함께
              적용합니다.
            </p>
            <div className="mla-caps">
              {labIds.map((id) => (
                <label key={id}>
                  {tools[id].name}
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    step="1"
                    required
                    disabled={busy}
                    value={Number.isNaN(draft[id]) ? '' : draft[id]}
                    onChange={(e) => {
                      set({ ...draft, [id]: e.target.valueAsNumber });
                      notify(false);
                    }}
                  />
                  <small>{draft[id] === 0 ? '중지' : '하루 최대 건수'}</small>
                </label>
              ))}
            </div>
            <div className="mla-head">
              <span role="status">
                {saved ? '운영 설정을 적용했습니다.' : changed ? '변경사항을 저장해 주세요.' : ''}
              </span>
              <div>
                <button
                  type="button"
                  disabled={!changed || busy}
                  onClick={() => {
                    set(data.settings);
                    notify(false);
                  }}
                >
                  취소
                </button>
                <button className="sf-btn sf-primary" disabled={!changed || busy}>
                  한도 저장
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
