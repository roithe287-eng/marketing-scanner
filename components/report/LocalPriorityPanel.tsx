import ReadingText from './ReadingText';
import React from 'react';
import {LOCAL_PRIORITY_TITLE,type LocalPriorityBrief} from '@/lib/localPriority';
import DraftText from './DraftText';
import EvidenceSource from './EvidenceSource';

export default function LocalPriorityPanel({brief}:{brief:LocalPriorityBrief}){
  return <section id="report-local-priorities" className="local-priority" aria-labelledby="local-priority-heading">
    <header className="local-priority-intro"><p>{brief.name}</p><h3 id="local-priority-heading">{LOCAL_PRIORITY_TITLE}</h3><p><ReadingText>{brief.lead}</ReadingText></p></header>
    <div className="local-priority-body">
      <h4>{brief.findings.length?`홈페이지에서 먼저 보완할 ${brief.findings.length}가지`:'홈페이지 점검 결과'}</h4>
      {brief.findings.length>0?<table className="local-priority-table"><caption className="sr-only">먼저 보완할 항목과 판단 근거</caption>
        <thead><tr><th scope="col">우선순위</th><th scope="col">사이트에서 확인한 내용</th><th scope="col">권장 수정</th></tr></thead>
        <tbody>{brief.findings.map(f=><tr key={f.title}>
          <th scope="row"><span className="local-priority-badge" data-level={f.level}>{f.level}</span><strong>{f.title}</strong></th>
          <td><small>확인한 내용</small><p>{f.observed}</p><div className="local-priority-refs">{f.refs.filter(ref=>ref.quote||ref.url!==brief.url).map(ref=>ref.quote?<EvidenceSource key={ref.url} label={ref.label} url={ref.url} text={ref.quote} visible/>:<a key={ref.url} href={ref.url} target="_blank" rel="noopener noreferrer">{ref.label} ↗</a>)}</div></td>
          <td><small>권장 수정</small><p><ReadingText mode="step">{f.action}</ReadingText></p></td>
        </tr>)}</tbody>
      </table>:<p className="report-note">이번에 수집한 자료만으로는 먼저 고칠 항목을 정하기 어렵습니다.</p>}
      {brief.findings.some(f=>f.refs.some(ref=>!ref.quote&&ref.url===brief.url))&&<div className="local-priority-scope">확인 범위 <a href={brief.url} target="_blank" rel="noopener noreferrer">진단에 사용한 홈페이지 열기 ↗</a></div>}
      {!!brief.plans.length&&<div className="local-page-plan"><h4>지역 검색어와 페이지 구성 제안 · {brief.plans.length}개</h4>
        <ul>{brief.plans.map(p=><li key={p.query+p.basis}><div className="local-query"><small>{p.basis}</small><strong><DraftText text={p.query}/></strong></div>
          <div><small>검색결과 제목 초안</small><strong><DraftText text={p.title}/></strong></div><div><small>첫 화면에 담을 내용</small><p>{p.content}</p></div></li>)}</ul></div>}
    </div>
  </section>;
}
