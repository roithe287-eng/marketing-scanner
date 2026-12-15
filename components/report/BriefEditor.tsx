'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { briefMessage, briefRoles, shareText, type BriefRole, type ScannerBrief } from '@/lib/scannerBrief';
import { renderScannerCard } from '@/lib/scannerCard';

type Card = { item: ScannerBrief; url: string; file: File; shareable: boolean; shortened: boolean };
type Draft = { action?: string; role?: BriefRole };
export type BriefDrafts = Record<string,Draft>;

function CardPreview({item}: {item: ScannerBrief}) {
  const [ready, setReady] = useState<Card>();
  const [failed, setFailed] = useState<ScannerBrief>();
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<{item: ScannerBrief; text: string; manual?: boolean}>();
  const card = ready?.item === item ? ready : undefined;
  const note = status?.item === item ? status : undefined;
  const invalid = !item.action;
  useEffect(() => {
    if (!item.action) return;
    let live = true;
    let url: string | undefined;
    const timer = setTimeout(async () => {
      try {
        const {blob, shortened} = await renderScannerCard(item);
        if (!live) return;
        const file = new File([blob], 'marketing-scanner.png', {type: 'image/png'});
        url = URL.createObjectURL(blob);
        let shareable = false;
        try { shareable = !!navigator.share && !!navigator.canShare?.({files:[file]}); } catch { /* Download remains available. */ }
        setReady({item, url, file, shortened, shareable});
      } catch { if (live) setFailed(item); }
    }, 160);
    return () => { live = false; clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [item, retry]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(briefMessage(item));
      setStatus({item, text:'요청 문구 전체를 복사했습니다.'});
    } catch { setStatus({item, text:'아래 문구를 직접 선택해 복사해 주세요.', manual:true}); }
  }
  async function share() {
    if (!card?.shareable) return;
    try {
      await navigator.share({files: [card.file]});
      setStatus({item, text:'카드 공유를 마쳤습니다.'});
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') setStatus({item, text:'카드를 저장한 다음 직접 첨부해 주세요.'});
    }
  }
  return <div className="msb-preview">
    <div className="msb-image">
      {card ? <img src={card.url} width="1080" height="1350" alt={item.title + ' 카드. 아래에서 전체 문구를 확인할 수 있습니다.'}/> :
        invalid ? <span>제안 문구를 입력해 주세요.</span> :
        failed === item ? <div><p>카드를 준비하지 못했습니다.</p>
          <button type="button" className="msb-btn" onClick={() => {setFailed(undefined);setRetry(n => n + 1);}}>다시 만들기</button>
        </div> : <span>미리보기 준비 중</span>}
    </div>
    {card?.shortened && <p className="msb-hint">긴 문장은 카드에서 줄였습니다. 문구 복사 시 전체 내용이 포함됩니다.</p>}
    <div className="msb-buttons">
      <button type="button" className="msb-btn is-primary" disabled={invalid} onClick={copy}>문구 복사</button>
      {card ? <a className="msb-btn" download={card.file.name} href={card.url}>카드 저장</a> :
        <button type="button" className="msb-btn" disabled>카드 저장</button>}
      {card?.shareable && <button type="button" className="msb-btn" onClick={share}>카드 공유</button>}
    </div>
    <div role="status" className="msb-status">{note?.text}</div>
    {note?.manual ? <textarea readOnly rows={7} aria-label="직접 복사할 요청 문구" onFocus={e=>e.target.select()} value={briefMessage(item)}/> :
      <details className="msb-details"><summary>전달 문구 전체 확인</summary><p className="msb-full">{briefMessage(item)}</p></details>}
  </div>;
}

function short(value:string, limit = 48) {
  const chars = Array.from(value);
  return chars.length > limit ? chars.slice(0,limit-1).join('') + '…' : value;
}

export default function BriefEditor({items, selected, onSelect, drafts, setDrafts}: {
  items: ScannerBrief[]; selected: string; onSelect: (id: string) => void;
  drafts: BriefDrafts; setDrafts: React.Dispatch<React.SetStateAction<BriefDrafts>>;
}) {
  const base = items.find(i => i.id === selected) || items[0];
  const draft = drafts[base?.id];
  const action = draft?.action ?? base?.action ?? '';
  const role = draft?.role ?? base?.role;
  const item = useMemo(() => ({...base, role, action:shareText(action)}), [base, action, role]);
  if (!base) return <p className="msb-hint">전달할 작업이 없습니다.</p>;
  function edit(value: Draft) {
    setDrafts(rows => ({...rows, [base.id]: {...rows[base.id], ...value}}));
  }
  return <div className="msb-editor">
    <div className="msb-fields">
      <div className="msb-field-row">
        <label>전달할 작업
          <select value={base.id} onChange={e=>onSelect(e.target.value)}>
            {Array.from(new Set(items.map(row => row.group))).map(group =>
              <optgroup key={group} label={group}>{items.filter(i=>i.group === group).map((row,i) =>
                <option key={row.id} value={row.id}>{i+1}. {short(row.title)}</option>)}</optgroup>)}
          </select>
        </label>
        <label>담당자
          <select value={role} onChange={e=>edit({role:e.target.value as BriefRole})}>
            {Object.keys(briefRoles).map(value=><option key={value}>{value}</option>)}
          </select>
        </label>
      </div>
      <p className="msb-role">{briefRoles[role]}</p>
      {!base.sample && <div className="msb-source">
        <strong>{base.title}</strong><p>{base.location}</p>
        <details className="msb-details"><summary>확인한 내용 보기</summary><p>{base.evidence}</p></details>
      </div>}
      <label className="msb-edit">{base.verify ? '확인할 제안' : '수정 제안'}
        <textarea value={action} rows={3} onChange={e=>edit({action:e.target.value})} placeholder="담당자에게 전달할 내용을 입력하세요."/>
      </label>
      <div className="msb-edit-note">
        <span>편집 내용은 이 화면에서만 유지됩니다.</span>
        <button type="button" disabled={!draft} onClick={() => setDrafts(values => {
          const next = {...values}; delete next[base.id]; return next;
        })}>원래대로</button>
      </div>
      <div className="msb-check"><strong>완료 기준</strong><p>{base.completion}</p></div>
      {base.verify && <p className="msb-hint">실제 화면이나 운영 설정을 먼저 확인한 후 수정 여부를 정하세요.</p>}
      <p className="msb-hint">전달 전 업체명과 민감한 내용을 확인하세요. 카드의 QR은 공개 체험으로 연결됩니다.</p>
    </div>
    <CardPreview item={item}/>
  </div>;
}
