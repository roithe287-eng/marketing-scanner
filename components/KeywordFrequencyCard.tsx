"use client";
import {useId,useState} from 'react';
import type {KeywordFrequency,KeywordFreqItem} from '@/lib/reportSchema';
import {keywordDensityNote,keywordFrequencyScope} from '@/lib/keywordFrequencyPresentation';

function Included({on}:{on:boolean}) {
  return <span className="keyword-included" data-included={on}><b aria-hidden="true">{on?'✓':'−'}</b>{on?'포함':'미포함'}</span>;
}
function FrequencyTable({items,caption}:{items:KeywordFreqItem[];caption:string}) {
  const [expanded,setExpanded]=useState(false);
  const tableId=useId();
  if(!items.length)return <p className="report-empty">집계 범위에서 두 번 이상 반복된 표현이 없습니다. 전체 사이트에 반복이 없다는 뜻은 아닙니다.</p>;
  return <><table id={tableId} className="keyword-table" data-condensed={!expanded&&items.length>5}>
    <caption>{caption} · 집계 결과 {items.length}개{!expanded&&items.length>5&&<span className="keyword-fold-note"> (상위 5개 표시)</span>} · 막대 전체 길이 = 비중 100%</caption>
    <thead><tr><th scope="col">순서</th><th scope="col">표현 · 비중</th><th scope="col">등장</th><th scope="col">검색 제목</th><th scope="col">메타 설명</th></tr></thead>
    <tbody>{items.map((item,i)=><tr key={item.keyword}>
      <td className="keyword-rank">{i+1}</td>
      <th scope="row" className="keyword-expression"><strong><span className="keyword-mobile-rank">{i+1}위</span>{item.keyword}</strong><div className="keyword-density"><span className="keyword-meter" aria-hidden="true"><i style={{width:`${Math.max(0,Math.min(100,item.density))}%`}}/></span><span>{item.density.toFixed(2)}%</span></div></th>
      <td className="keyword-count"><span className="keyword-cell-label" aria-hidden="true">등장 횟수</span><strong>{item.count.toLocaleString()}회</strong></td>
      <td><span className="keyword-cell-label" aria-hidden="true">검색 제목</span><Included on={item.inTitle}/></td>
      <td><span className="keyword-cell-label" aria-hidden="true">메타 설명</span><Included on={item.inMetaDescription}/></td>
    </tr>)}</tbody>
  </table>{items.length>5&&<button type="button" className="keyword-expand report-secondary-button" data-hide-on-export aria-controls={tableId} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
    {expanded?'상위 5개만 보기':`전체 ${items.length}개 보기`}
  </button>}</>;
}
export default function KeywordFrequencyCard({frequency,compact=false}:{frequency?:KeywordFrequency|null;compact?:boolean}) {
  const [tab,setTab]=useState<'singles'|'phrases'>('singles'),id=useId();
  if(!frequency)return null;
  const phrase=tab==='phrases';
  return <section className={compact?"keyword-frequency keyword-panel-content":"jm-card keyword-frequency"} aria-labelledby={`${id}-title`}>
    <header>{compact?<h4 id={`${id}-title`}>수집한 표현의 등장 횟수</h4>:<><p className="report-eyebrow">CONTENT SIGNALS</p><h3 id={`${id}-title`}>수집한 표현의 등장 횟수</h3></>}<p>{keywordFrequencyScope(frequency)}</p><p>브랜드명·상품 코드·메뉴도 포함한 원문 집계입니다. 자주 등장한 표현이 곧 추천 검색어인 것은 아닙니다.</p></header>
    <dl className="keyword-stats">{[[frequency.totalTokens,'집계한 단어 수'],[frequency.uniqueSingles,'서로 다른 단어'],[frequency.uniquePhrases,'서로 다른 연속어구']].map(([value,label])=><div key={label}><dt>{label}</dt><dd>{value.toLocaleString()}</dd></div>)}</dl>
    <div className="keyword-controls" role="group" aria-label="빈도 집계 단위"><button type="button" aria-pressed={!phrase} aria-controls={`${id}-results`} onClick={()=>setTab('singles')}>단어 단위</button><button type="button" aria-pressed={phrase} aria-controls={`${id}-results`} onClick={()=>setTab('phrases')}>연속어구 단위</button></div>
    <p className="keyword-method">{keywordDensityNote(frequency,phrase)}</p>
    <div id={`${id}-results`}><FrequencyTable key={tab} items={phrase?frequency.phrases:frequency.singles} caption={`${phrase?'연속어구':'단어'} · 서로 다른 표현 ${phrase?frequency.uniquePhrases:frequency.uniqueSingles}종 중 2회 이상 반복된 표현`}/></div>
    <p className="keyword-footnote">검색 제목·메타 설명의 포함 여부는 같은 단어 형태를 기준으로 확인합니다. 조사·띄어쓰기·동의어 차이를 직접 확인하세요. 비중만으로 과잉 반복이나 검색 성과를 판단하지 않으며, 수정 방향은 ‘표현별 검토·수정’에서 확인할 수 있습니다.</p>
  </section>;
}
