'use client';

import ReadingText from './ReadingText';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import ScannerIcon from './ScannerIcon';
import { briefAIInstruction, briefMessage, briefRoles, shareText, type BriefRole, type ScannerBrief } from '@/lib/briefText';
import { renderScannerCard } from '@/lib/scannerCard';

type Card = { item: ScannerBrief; url: string; file: File; shareable: boolean; shortened: boolean };
type Draft = { action?: string; role?: BriefRole };
export type BriefDrafts = Record<string,Draft>;

export function CardPreview({item,delivery}: {item: ScannerBrief; delivery?:{full:string;prompt:string}}) {
  const [ai,setAI]=useState(false);
  const prompt=useMemo(()=>delivery?.prompt??briefAIInstruction(item),[item,delivery]);
  const message=delivery?.full??briefMessage(item);
  const promptField=useRef<HTMLTextAreaElement>(null);
  const [copied,setCopied]=useState<{item:ScannerBrief;manual:boolean}>();
  async function copyPrompt(){
    try{
      await navigator.clipboard.writeText(prompt);
      setCopied({item,manual:false});
    }catch{
      setCopied({item,manual:true});
      promptField.current?.select();
    }
  }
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
      await navigator.clipboard.writeText(message);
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
    <div className="msb-mode" role="group" aria-label="전달 형식">
      <button type="button" aria-pressed={!ai} onClick={()=>setAI(false)}><ScannerIcon name="send" size={17}/>전달 카드</button>
      <button type="button" aria-pressed={ai} onClick={()=>setAI(true)}><ScannerIcon name="spark" size={17}/>AI 지시문</button>
    </div>
    {ai?<div className="msb-prompt">
      <label>AI에 요청할 내용
        <textarea ref={promptField} readOnly rows={12} value={invalid?'':prompt} placeholder="수정 제안을 먼저 입력해 주세요." onFocus={e=>e.target.select()}/>
      </label>
      <div className="msb-buttons"><button type="button" className="msb-btn is-primary" disabled={invalid} onClick={copyPrompt}>
        <ScannerIcon name="copy"/>AI 지시문 복사</button></div>
      <div role="status" className="msb-status">{copied?.item===item&&(copied.manual?'선택된 지시문을 직접 복사하세요.':'지시문을 복사했습니다.')}</div>
      <p className="msb-hint">외부 AI에 붙여넣기 전 민감한 내용을 지워 주세요.</p>
    </div>:<>
    <div className="msb-image">
      {card ? <img src={card.url} width="1080" height="1350" alt={item.title + ' 카드. 아래에서 전체 문구를 확인할 수 있습니다.'}/> :
        invalid ? <span>제안 문구를 입력해 주세요.</span> :
        failed === item ? <div><p>카드를 준비하지 못했습니다.</p>
          <button type="button" className="msb-btn" onClick={() => {setFailed(undefined);setRetry(n => n + 1);}}>다시 만들기</button>
        </div> : <span>미리보기 준비 중</span>}
    </div>
    {delivery&&<p className="msb-hint">카드에는 핵심 문구와 검수 기준을 담았습니다. 작업서에는 담당 업무와 예외 조건도 포함됩니다.</p>}
    {card?.shortened && <p className="msb-hint">긴 문장은 카드에서 줄였습니다. 문구 복사 시 전체 내용이 포함됩니다.</p>}
    <div className="msb-buttons">
      <button type="button" className="msb-btn is-primary" disabled={invalid} onClick={copy}><ScannerIcon name="copy" size={17}/>문구 복사</button>
      {card ? <a className="msb-btn" download={card.file.name} href={card.url}><ScannerIcon name="save" size={17}/>카드 저장</a> :
        <button type="button" className="msb-btn" disabled>카드 저장</button>}
      {card?.shareable && <button type="button" className="msb-btn" onClick={share}>카드 공유</button>}
    </div>
    <div role="status" className="msb-status">{note?.text}</div>
    {note?.manual ? <textarea readOnly rows={7} aria-label="직접 복사할 요청 문구" onFocus={e=>e.target.select()} value={message}/> :
      <details className="msb-details"><summary>전달 문구 전체 확인</summary><p className="msb-full">{message}</p></details>}
    </>}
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
  const [query,setQuery]=useState('');
  const search=useRef<HTMLInputElement>(null);
  const select=useRef<HTMLSelectElement>(null);
  const needle=query.trim().toLocaleLowerCase();
  const matches=useMemo(()=>needle?items.filter(it=>[it.title,it.location,it.group,it.role,it.evidence].join(' ').toLocaleLowerCase().includes(needle)):[],[items,needle]);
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
      {items.length>6&&<div className="msb-finder">
        <label>
          작업 찾기 <span>전체 {items.length}개</span>
          <input ref={search} type="search" value={query} autoComplete="off" placeholder="제목·원문·위치·담당자 검색" onChange={e=>setQuery(e.target.value)}
            onKeyDown={e=>{if(e.key==='Escape')setQuery('');}}/>
        </label>
        {needle&&<>
          <div className="msb-search-status"><span role="status">{matches.length?'검색 결과 '+matches.length+'개':'일치하는 작업이 없습니다.'}</span>
            <button type="button" onClick={()=>{setQuery('');search.current?.focus();}}>검색 지우기</button></div>
          {matches.length>0&&<div className="msb-matches">
            {matches.map(row=><button type="button" key={row.id} onClick={()=>{onSelect(row.id);setQuery('');select.current?.focus();}}>
              <span>{row.group}</span><strong>{short(row.title,72)}</strong>
            </button>)}
          </div>}
        </>}
      </div>}
      <div className="msb-field-row">
        <label>전달할 작업
          <select ref={select} value={base.id} onChange={e=>onSelect(e.target.value)}>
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
        <span>{draft?'편집 중 · 이 화면에만 유지':'기본 제안'} · {Array.from(action).length}자</span>
        <button type="button" disabled={!draft} onClick={() => setDrafts(values => {
          const next = {...values}; delete next[base.id]; return next;
        })}>원래대로</button>
      </div>
      <div className="msb-check"><strong><ScannerIcon name="check" size={17}/> 완료 기준</strong><p><ReadingText mode="check">{base.completion}</ReadingText></p></div>
      {base.verify && <p className="msb-hint">실제 화면이나 운영 설정을 먼저 확인한 후 수정 여부를 정하세요.</p>}
      <p className="msb-hint">전달 전 업체명과 민감한 내용을 확인하세요. 카드의 QR은 공개 체험으로 연결됩니다.</p>
    </div>
    <CardPreview item={item}/>
  </div>;
}
