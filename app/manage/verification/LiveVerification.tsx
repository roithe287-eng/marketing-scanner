'use client';

import RecordHistory,{ResultDetail} from './RecordHistory';
import type {AdminRecord} from '@/lib/verificationRecord';
import React, { useRef, useState, useEffect } from 'react';
import {
  readPack,
  readPoints,
  reportResult,
  scorePins,
  stats,
  outcomeName,
  targetName,
  type VerificationPack,
} from '@/lib/scanVerification';
import { RequestError, requestJson } from '@/lib/client/request';
import { sparseBody } from '@/lib/captureQuality';
import { inlineRaster } from '@/lib/pastedImage';
import { surfaces } from '@/lib/studio';

type Mode = 'page' | 'pin' | 'shot';
type Row = {
  revision: string;
  key: string;
  mode: Mode;
  index: number;
  started: string;
  ms?: number;
  code?: number;
  status: 'unconfirmed' | 'complete' | 'limited' | 'measured' | 'error' | 'captured' | 'partial' | 'unavailable';
  scores?: ReturnType<typeof scorePins>;
  score?: number;
  method?: string;
  draft?: boolean;
  warnings?: number;
  industry?: string;
  label?: string;
  pageTitle?: string;
  evidence?: string;
  finalHost?: string;
  capturedAt?: string;
  record?: AdminRecord;
  saved?: boolean;
};
const empty: VerificationPack = { urls: [], images: [] };
const names = {
  unconfirmed: '결과 미확인',
  complete: '진단 완료',
  limited: '수집 제한',
  measured: '위치 측정',
  captured: '캡처 생성',
  partial: '화면 확인 필요',
  unavailable: '자동 캡처 불가',
  error: '실패',
};
const ratio = (n: number | null) => (n === null ? '—' : (100 * n).toFixed(1) + '%');
const errorText = (e: unknown) => (e instanceof Error ? e.message : '처리하지 못했습니다.');
const noCache = { cache: 'no-store', credentials: 'same-origin' } as const;
const memoryId = (hash: string) => 'scanner:verification:v1:' + hash;
function readRows(id: string): Row[] {
  return JSON.parse(sessionStorage.getItem(memoryId(id)) || '[]');
}
async function fingerprint(content: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
}

export default function LiveVerification({ revision }: { revision: string }) {
  const [pack, setPack] = useState(empty),
    [rows, setRows] = useState<Row[]>([]),
    [id, setId] = useState('');
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [checked, setChecked] = useState(false),
    [rights, setRights] = useState(false);
  const [addresses, changeAddresses] = useState('');
  const [parallel, setParallel] = useState(false);
  const [previews,show]=useState<Record<string,string>>({});
  const running = useRef(false),
    stop = useRef(false);
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (running.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', leave);
    return () => {
      stop.current = true;
      window.removeEventListener('beforeunload', leave);
    };
  }, []);
  const list = (mode: Mode) => (mode !== 'pin' ? pack.urls : pack.images.map((x) => x.name));
  function pending(mode: Mode, existing: Row[]) {
    return list(mode)
      .map((_, index) => ({ index, key: mode + '-' + index }))
      .filter((a) => !existing.some((r) => r.key === a.key));
  }
  async function load(f: File) {
    if (running.current) return;
    setBusy(true);
    setChecked(false);
    setRights(false);
    show({});
    setPack(empty);
    setRows([]);
    setId('');
    try {
      if (f.size > 48_000_000) throw Error('파일은 48MB 이하로 준비하세요.');
      const input = readPack(await f.text());
      const hash = await fingerprint(revision+JSON.stringify(input));
      const prev = readRows(hash);
      setPack(input);
      setId(hash);
      setRows(prev);
      setNotice(
        prev.length
          ? '이 탭의 이전 시도는 다시 보내지 않습니다.'
          : '입력 목록과 기준 화면을 확인하세요. 아직 분석을 시작하지 않았습니다.',
      );
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function fromAddresses() {
    const urls=addresses.trim().split(/\s+/).filter(Boolean).map(s=>s.includes('://')?s:'https://'+s);
    void load(new File([JSON.stringify({version:1,urls,images:[]})],'sites.json'));
  }
  async function run(mode: Mode) {
    if (!id || busy || running.current || !(mode !== 'pin' ? checked : rights)) return;
    running.current = true;
    stop.current = false;
    setBusy(true);
    const worker = async () => {
      const latest = readRows(id);
      if (latest.some((r) => r.revision !== revision))
        throw Error('이전 버전에서 시작된 기록입니다. 결과를 먼저 내려받고 다른 탭에서 새로 검증하세요.');
      const queue = pending(mode, latest);
      // Limit each batch of images to the default owner allowance. The API enforces remaining limits.
      const batch = mode !== 'pin' ? queue : queue.slice(0, 3);
      if (!batch.length) return;
      const access = await requestJson<{ admin?: boolean; kind: string }>('/api/access', noCache);
      if (access.kind !== 'account' || !access.admin)
        throw Error('관리자 로그인을 확인하세요. 요청을 중단했습니다.');
      const save = () => {
        sessionStorage.setItem(memoryId(id), JSON.stringify(latest));
        setRows(latest.map((x) => ({ ...x })));
      };
      let successiveFailures = 0;
      let blocked=false;
      let next=0, nextShot=0;
      const lane=async()=>{
        while(next<batch.length&&!blocked) {
          const {key,index}=batch[next++];
          if(mode==='shot'){
            const slot=Math.max(nextShot,Date.now());
            nextShot=slot+5400;
            await new Promise<void>(done=>setTimeout(done,Math.max(0,slot-Date.now())));
          }
          if (stop.current||blocked) break;
          const name = list(mode)[index];
          setNotice(index + 1 + ' / ' + list(mode).length + ' · ' + name + ' 확인 중');
          const started = Date.now();
          const row: Row = {
            revision,
            key,
            mode,
            index,
            started: new Date(started).toISOString(),
            status: 'unconfirmed',
          };
          latest.push(row);
          save();
          try {
            const body = mode !== 'pin' ? { url: name } : { consent: true, image: pack.images[index].image };
            const result = await requestJson<any>(
              mode === 'page' ? '/api/analyze' : mode==='shot'?'/api/site-capture':'/api/report-pins',
              {
                ...noCache,
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-scanner-verification': revision },
                body: JSON.stringify(body),
              },
              mode === 'page' ? 125000 : mode==='shot'?42000:32000,
            );
            if (mode === 'page') {
              Object.assign(row, reportResult(result, name));
              if(result._adminRecord)row.record=result._adminRecord;
              row.saved=result._historySaved;
              const d=result.industryDecision, e=result.pageEvidence;
              row.label=String(d?.label || d?.reason || '미확인').slice(0,120);
              row.pageTitle=String(e?.title || '').slice(0,90);
              row.evidence=String(d?.evidence?.[0]?.text || '').slice(0,115);
              row.capturedAt=e?.capturedAt;
              try{row.finalHost=new URL(e?.finalUrl || name).hostname;}catch{}
            }
            else if(mode==='shot'){
              const file=typeof result.image==='string'&&inlineRaster(result.image);
              if(!file)throw Error('이미지 형식 확인 필요');
              const img=await createImageBitmap(file);
              try{
                if(img.width!==1280||img.height!==800)throw Error('화면 크기 확인 필요');
                const thumb=document.createElement('canvas');
                thumb.width=480;thumb.height=300;
                const ctx=thumb.getContext('2d',{willReadFrequently:true});
                if(!ctx)throw Error('미리보기 생성 실패');
                ctx.drawImage(img,0,0,480,300);
                const bytes=ctx.getImageData(0,0,480,300).data;
                row.status=result.partial||sparseBody(bytes,480,300)?'partial':'captured';
                const jpeg=thumb.toDataURL('image/jpeg',0.83);
                show(old=>({...old,[key]:jpeg}));
                row.label=img.width+' × '+img.height;
              }finally{img.close()}
            }
            else {
              row.scores = scorePins(pack.images[index].boxes, readPoints(result.points));
              row.status = 'measured';
            }
            successiveFailures = 0;
          } catch (e) {
            const code = e instanceof RequestError ? e.status : 0;
            if ([401, 403, 409, 429].includes(code)) {
              blocked=true;
              latest.splice(latest.indexOf(row),1);
              save();
              setNotice(errorText(e) + ' · 해당 항목은 다음 실행에 남겼습니다.');
              return;
            }
            row.status = mode==='shot'&&code===422?'unavailable':!code || code === 504 ? 'unconfirmed' : 'error';
            row.code = code;
            if(row.status==='unavailable')successiveFailures=0;else successiveFailures++;
          } finally {
            row.ms = Date.now() - started;
            save();
          }
          if (successiveFailures >= 3) {
            blocked=true;
            setNotice('연속 3건의 결과를 확인할 수 없어 중단했습니다.');
            return;
          }
          if (mode!=='shot' && !stop.current && !blocked && next<batch.length)
            await new Promise((r) =>
              setTimeout(r, Math.max(0, (mode === 'page' ? width*2200 : 10500) - (Date.now() - started))),
            );
        }
      };
      const width=mode==='shot'?Math.min(2,batch.length):mode==='page'&&parallel?Math.min(4,batch.length):1;
      const results=await Promise.allSettled(Array.from({length:width},async(_,index)=>{
        await new Promise<void>(done=>setTimeout(done,index*2200));
        try{await lane();}catch(error){blocked=true;throw error;}
      }));
      for(const result of results)if(result.status==='rejected')throw result.reason;
      if(blocked)return;
      setNotice(
        stop.current
          ? '다음 요청부터 중지했습니다.'
          : '이번 실행을 마쳤습니다. 아래 결과에서 제한·실패 건을 확인하세요.',
      );
    };
    try {
      if (!navigator.locks) throw Error('여러 탭의 중복 실행을 방지하려면 최신 브라우저를 사용하세요.');
      await navigator.locks.request('scanner:verification', { ifAvailable: true }, async (lock) => {
        if (!lock) throw Error('다른 탭에서 운영 검증이 진행 중입니다.');
        await worker();
      });
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      running.current = false;
      setBusy(false);
      if (mode === 'pin') setRights(false);
      else setChecked(false);
    }
  }
  function download() {
    const data = {
      packHash: id,
      revision: rows[0]?.revision ?? revision,
      exportedAt: new Date().toISOString(),
      siteCount: pack.urls.length,
      imageCount: pack.images.length,
      rows: rows.map((r) => ({ ...r, name: list(r.mode)[r.index] })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scanner-verification-' + id.slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const screens = rows.filter((r) => r.status === 'measured'),
    sites = rows.filter((r) => r.status === 'complete');
  const snapshots=rows.filter(r=>r.mode==='shot');
  const scores = screens.flatMap((r) => r.scores || []),
    overall = stats(scores);
  const count = (mode: Mode) => pending(mode, rows).length;
  return (
    <main className="qa-live">
      <a href="/manage#admin-lab">← 관리자 진단 도구</a>
      <header>
        <span>마케팅스캐너 · 관리자 전용</span>
        <h1>운영 진단과 AI 위치 검증</h1>
        <a href="#diagnosis-history">13개 항목 진단 이력 보기</a>
        <p>버전 {revision.slice(0, 10)} · 실제 분석 API를 사용합니다. 외부 API 비용이 발생할 수 있습니다.</p>
      </header>
      <section>
        <h2>홈페이지 진단</h2>
        <label>공개 홈페이지 주소 · 한 줄에 하나씩 최대 100곳
          <textarea disabled={busy} className="qa-address" value={addresses} onChange={e=>{changeAddresses(e.target.value);setChecked(false);setId('');setRows([]);setPack(empty);show({});}} maxLength={33000} rows={4} placeholder="www.example.com" />
        </label>
        <button type="button" disabled={busy||!addresses.trim()} onClick={fromAddresses}>목록 확인</button>
        <details><summary>검증 파일 불러오기</summary>
        <p>
          공개 홈페이지 주소와 정답 영역을 담은 JSON 파일을 선택하세요. 파일 선택만으로는 외부로 전송되지
          않습니다.
        </p>
        <input
          type="file"
          aria-label="검증 JSON 파일"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void load(f);
          }}
        />
        </details>
        {id && (
          <>
            <p>
              표본 {id.slice(0, 12)} · 이 탭에서 같은 파일을 다시 선택하면 시도한 항목은 건너뜁니다. 다른
              탭이나 기기에서는 기록이 이어지지 않습니다.
            </p>
            <div className="qa-columns" data-sites-only={!pack.images.length}>
              <article>
                <h3>홈페이지 {pack.urls.length}곳</h3>
                <details>
                  <summary>대상 URL 확인</summary>
                  <ol>
                    {pack.urls.map((url) => (
                      <li key={url}>{url}</li>
                    ))}
                  </ol>
                </details>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={busy}
                    onChange={(e) => setChecked(e.target.checked)}
                  />
                  공개 주소와 실행 건수를 확인했습니다.
                </label>
                <label><input type="checkbox" disabled={busy} checked={parallel} onChange={e=>setParallel(e.target.checked)}/>최대 4곳씩 동시 진단</label>
                <button disabled={busy || !checked || !count('page')} onClick={() => void run('page')}>
                  남은 {count('page')}곳 {parallel?'동시':'순차'} 진단
                </button>
                <button className="qa-capture" disabled={busy||!checked||!count('shot')} onClick={()=>void run('shot')}>
                  첫 화면만 캡처 · 남은 {count('shot')}곳
                </button>
              </article>
              {!!pack.images.length&&<article>
                <h3>기준 화면 {pack.images.length}장</h3>
                <details>
                  <summary>화면과 정답 영역 검토</summary>
                  {pack.images.map((x) => (
                    <figure key={x.name}>
                      <figcaption>{x.name}</figcaption>
                      <div>
                        <img src={x.image} alt={x.name} />
                        {surfaces.map((t) => {
                          const b = x.boxes[t];
                          return b ? (
                            <i
                              key={t}
                              title={targetName[t]}
                              style={{
                                left: b[0] + '%',
                                top: b[1] + '%',
                                width: b[2] - b[0] + '%',
                                height: b[3] - b[1] + '%',
                              }}
                            />
                          ) : null;
                        })}
                      </div>
                    </figure>
                  ))}
                </details>
                <label>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={rights}
                    onChange={(e) => setRights(e.target.checked)}
                  />
                  사용 권한이 있고 개인정보가 없는 화면입니다. 위치 추정을 위해 이미지 전송에 동의합니다. 정답
                  좌표는 OpenAI에 보내지 않습니다.
                </label>
                <button disabled={busy || !rights || !count('pin')} onClick={() => void run('pin')}>
                  다음 {Math.min(3, count('pin'))}장 위치 측정
                </button>
                <p>관리자 기본 한도는 24시간에 3장입니다. 한도에 도달하면 중단합니다.</p>
              </article>}
            </div>
          </>
        )}
        <p role="status">{notice}</p>
        {busy && (
          <button
            onClick={() => {
              stop.current = true;
              setNotice('진행 중인 요청 후 중단합니다.');
            }}
          >
            다음 요청부터 중지
          </button>
        )}
      </section>
      <section>
        <h2>검증 결과</h2>
        {!!snapshots.length&&<p className="qa-shots">캡처 생성 {snapshots.filter(x=>x.status==='captured').length} · 화면 확인 필요 {snapshots.filter(x=>x.status==='partial').length} · 캡처 불가 {snapshots.filter(x=>x.status==='unavailable').length}</p>}
        {(sites.length>0||screens.length>0||!snapshots.length)&&<div className="qa-metrics">
          {[
            ['종합 진단 완료', sites.length + ' / ' + pack.urls.length],
            ['시안 생성', sites.filter((x) => x.draft).length + ' / ' + sites.length],
            ['AI 응답 확인', screens.length + ' / ' + pack.images.length],
            ['위치 적중', overall.hit + ' / ' + overall.visible],
          ].map(([k, v]) => (
            <p key={k}>
              {k}
              <strong>{v}</strong>
            </p>
          ))}
        </div>}
        {!!pack.images.length&&<>
        <p>
          영역 안에 표시한 건을 실제 요소 수로 나누면 재현율, AI가 표시한 건수로 나누면 정밀도입니다. 영역 밖
          표시는 두 지표 모두에서 오답입니다. 통신 오류는 위치 채점에서 제외합니다.
        </p>
        <div className="qa-table">
          <table>
            <thead>
              <tr>
                {['대상', '정밀도', '재현율', '적중', '미검출', '영역 밖', '오탐', '없음 일치', '제외'].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {[...surfaces, 'all' as const].map((t) => {
                const s = t === 'all' ? overall : stats(scores.filter((x) => x.target === t));
                return (
                  <tr key={t}>
                    <th>{t === 'all' ? '전체' : targetName[t]}</th>
                    {[
                      ratio(s.precision),
                      ratio(s.recall),
                      s.hit,
                      s.miss,
                      s.outside,
                      s.extra,
                      s.absent,
                      s.ignored,
                    ].map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div></>}
        <p>
          수집 제한 {rows.filter((x) => x.status === 'limited').length}건 · 실패{' '}
          {rows.filter((x) => x.status === 'error').length}건 · 진행 또는 미확인{' '}
          {rows.filter((x) => x.status === 'unconfirmed').length}건
        </p>
        <button disabled={!rows.length} onClick={download}>
          검증 기록 저장
        </button>
        <p>
          내려받는 파일에는 주소·페이지 제목·판정 근거가 들어갑니다. 원본 보고서와 이미지, 로그인 정보는 포함하지
          않습니다.
        </p>
        <ol className="qa-log">
          {rows.map((r) => (
            <li key={r.key}>
              {list(r.mode)[r.index]} · {names[r.status]} {r.code || ''}{' '}
              {r.ms !== undefined && ' · ' + (r.ms / 1000).toFixed(1) + '초'}{' '}
              {r.score !== undefined && ' · ' + r.score + '점 · 경고 ' + r.warnings + '건'}
              {r.label&&<div><strong>{r.label}</strong>{r.pageTitle&&' · '+r.pageTitle}{r.evidence&&<small>{r.evidence}</small>}</div>}
               {r.saved===false&&<p role="alert">이력 저장 미확인 · 검증 기록을 따로 저장해 주세요.</p>}
              {r.record&&<details className="vh-summary"><summary>점수와 추가 분석 결과</summary><ResultDetail entry={r.record}/></details>}
              {r.mode==='shot'&&previews[r.key]&&<details><summary>캡처 보기</summary><img src={previews[r.key]} alt={list(r.mode)[r.index]+' 첫 화면'} width="480" height="300" /></details>}
              {r.scores?.map((s) => (
                <span key={s.target}>
                  {' '}
                  · {targetName[s.target]} {outcomeName[s.result]}
                </span>
              ))}
            </li>
          ))}
        </ol>
      </section>
      <RecordHistory busy={busy}/>
    </main>
  );
}
