'use client';

import React,{useEffect,useId,useState} from 'react';
import ScannerIcon from '@/components/report/ScannerIcon';
import type {PublicKind,PublicSample,MatchMode} from '@/lib/samplePublicData';
import {SEMAS_API,SEMAS_FILE,RESTAURANT_API} from '@/lib/localDirectoryFields';
import {HIRA_LICENSE,HIRA_QUARTER_SOURCE,HIRA_SOURCE} from '@/lib/localSourceRows';
import PublicCopy from './PublicCopy';
import RegionAtlas from './RegionAtlas';

const sources={
  hira:{name:'건강보험심사평가원',short:'심평원',title:'병의원',feed:'병원정보서비스',hint:'기관명과 소재지, 등록 홈페이지 등을 대조합니다. 실시간 조회로 기관을 특정하지 못할 때는 분기 자료도 확인합니다.',links:[['병원정보서비스',HIRA_SOURCE],['전국 병의원 및 약국 현황',HIRA_QUARTER_SOURCE]]},
  store:{name:'소상공인시장진흥공단',short:'소진공',title:'오프라인 매장',feed:'상가(상권)정보',hint:'상호와 지점, 도로명주소로 분기 자료를 대조합니다. 한 곳으로 확인되고 조회가 가능한 경우 상가정보 API로도 확인합니다.',links:[['상가(상권)정보',SEMAS_FILE],['상가정보 API',SEMAS_API]]},
  permit:{name:'행정안전부',short:'행안부',title:'일반음식점',feed:'일반음식점 인허가',hint:'일반음식점은 상호와 도로명주소가 일치하는 인허가 자료를 확인합니다. 등록 상태와 당일 영업 여부는 다를 수 있습니다.',links:[['일반음식점 조회서비스',RESTAURANT_API]]},
} as const;
const kinds=Object.keys(sources) as PublicKind[];
const modes={same:'한 곳 일치',moved:'주소 다름',twins:'후보 두 곳'} as const;
const glyph={
  hira:'M5 21V4h14v17M3 21h18M10 21v-5h4v5M9 10h6M12 7v6',
  store:'M4 11v10h16V11M2 8l2-5h16l2 5a3.3 3.3 0 0 1-6.6 0 3.4 3.4 0 0 1-6.8 0A3.3 3.3 0 0 1 2 8ZM9 21v-6h6v6',
  permit:'M4 3v6q0 3 3 3t3-3V3M7 3v18M20 21V3c-4 2-5 7-5 11h5M7 3v6',
};
function Icon({kind}:{kind:PublicKind}){
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" aria-hidden="true"><path d={glyph[kind]}/></svg>;
}

// The diagram follows the selected example. Its motion never changes a result.
function Signal({kind,matched}:{kind:PublicKind;matched:boolean}){
  const id='mp'+useId().replace(/[^a-z0-9]/gi,'');
  const ink=matched?'#6df2d2':'#ffd08a';
  return <svg viewBox="0 0 310 250" className="mp-radar" aria-hidden="true" fill="none">
    <defs>
      <radialGradient id={id}><stop stopColor="#4e92ff" stopOpacity=".34"/><stop offset="1" stopColor="#2463ff" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+'beam'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={ink} stopOpacity="0"/><stop offset="1" stopColor={ink} stopOpacity=".45"/></linearGradient>
    </defs>
    <circle cx="155" cy="125" r="125" fill={'url(#'+id+')'}/>
    <g stroke="#789fd4" strokeWidth="1" opacity=".35">
      {kinds.map((k,i)=><path key={k} d={'M0 '+(41+i*84)+' C48 '+(41+i*84)+' 32 125 85 125'}/>)}
      <path d="M227 125H310"/>
    </g>
    <g stroke={ink} strokeWidth="2.6" className="mp-wires" key={kind}>
      <path d={'M0 '+(41+kinds.indexOf(kind)*84)+' C48 '+(41+kinds.indexOf(kind)*84)+' 32 125 85 125'} pathLength="100"/>
      <path d="M225 125H310" pathLength="100"/>
    </g>
    <g transform="translate(155 125)">
      <circle r="91" stroke="#79aef5" strokeOpacity=".42" strokeDasharray="1.5 5.65" strokeWidth="5"/>
      {[79,62,45].map(r=><circle key={r} r={r} stroke="#76b9ff" fill="#15477b" fillOpacity=".35" strokeOpacity=".43"/>)}
      <path d="M0-82V82M-82 0H82M-56-56L56 56M-56 56L56-56" stroke="#b9daff" opacity=".2"/>
      <g className="mp-beam">
        <path d="M0 0 L0-79 A79 79 0 0 1 79 0Z" fill={'url(#'+id+'beam)'}/>
        <path d="M0 0H79" stroke={ink} strokeWidth="1.7"/>
      </g>
      <circle r="34" fill="#12315d" stroke={ink} strokeWidth="1.5"/>
      <circle className="mp-ping" r="35" stroke={ink}/>
      <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-20-11V-17Q-20-20-17-20H-11 M20-11V-17Q20-20 17-20H11 M-20 11V17Q-20 20-17 20H-11 M20 11V17Q20 20 17 20H11"/>
        <path d={matched?'M-11 0l7 7 15-15':'M0-10v12M0 9v1'} strokeWidth="3.5"/>
      </g>
      {[[29,-41],[-47,23],[48,43]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="7" fill={ink} opacity=".16"/><circle cx={x} cy={y} r="3" fill={ink}/></g>)}
    </g>
  </svg>;
}

function Credit({kind}:{kind:PublicKind}){
  const s=sources[kind];
  return <div className="mp-links">
    <strong>{s.name}</strong>
    {s.links.map(([name,url])=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{name}<ScannerIcon name="arrow" size={15}/></a>)}
    {kind==='hira'&&<a href={HIRA_LICENSE} target="_blank" rel="noopener noreferrer">공공누리 제1유형<ScannerIcon name="arrow" size={15}/></a>}
  </div>;
}

type Props={embedded?:boolean;data:PublicSample;paused:boolean;toggle:()=>void;go:(target:string)=>void;onExample:(id:'clinic'|'education')=>void};
export default function PublicSignal({embedded=false,data,paused,toggle,go,onExample}:Props){
  const Heading=embedded?'h2':'h1';
  const [kind,setKind]=useState<PublicKind>('hira');
  const [mode,setMode]=useState<MatchMode>('same');
  const [details,setDetails]=useState(false);
  const [atlas,setAtlas]=useState(false);
  const example=data.cases[kind][mode];
  const {name,road,candidate,facts,status}=example;
  const source=sources[kind];
  const ok=status==='matched';
  const action=mode==='moved'?'홈페이지 하단과 오시는 길의 건물 번호를 확인해 주세요. 이전 여부와 등록 기준일을 확인한 뒤 올바른 주소로 통일하세요.'
    :mode==='twins'?'지점명과 층을 확인해 오시는 길에 함께 표시해 주세요. 한 곳으로 확인될 때까지 등록 정보 연결은 보류하세요.'
    :kind==='hira'?'진료 예약 화면의 전화번호를 대표전화와 대조하고, 모바일 통화 버튼이 같은 번호로 연결되는지 확인해 주세요.'
    :kind==='store'?'교육장 안내와 문의 완료 화면에서 지점명과 건물 번호가 같은지 확인해 주세요.'
    :'지점 안내의 상호와 주소를 인허가 자료와 대조하고, 영업시간은 매장에 별도로 확인해 주세요.';
  const request=[
    '[가상 사례] '+name+' · '+source.name+' 대조 '+(ok?'일치':'보류'),
    '홈페이지 · '+example.location+' '+road,
    '등록 후보 · '+example.location+' '+candidate+(mode==='twins'?' (2층, 3층)':''),
    ...(ok?facts.map(([field,value])=>field+' · '+value):[]),
    action,'담당자 확인 후 수정 전후 화면과 확인한 기준일을 회신해 주세요.',
  ].join('\n');
  useEffect(()=>{
    const read=()=>{
      const match=/^#public-(hira|store|permit|regions)(?:-(same|moved|twins))?$/.exec(location.hash.split('?')[0]);
      if(!match)return;
      const stats=match[1]==='regions';
      setDetails(!stats);setAtlas(stats);
      if(!stats){setKind(match[1] as PublicKind);setMode((match[2]||'same') as MatchMode);}
      requestAnimationFrame(()=>{
        if(location.hash.split('?')[0]!==match[0])return;
        document.getElementById(stats?'mp-data':'mp-source')?.scrollIntoView({block:'start',behavior:'instant'});
      });
    };
    read();window.addEventListener('hashchange',read);
    return ()=>window.removeEventListener('hashchange',read);
  },[]);
  function change(k:PublicKind,m:MatchMode){
    setKind(k);setMode(m);
    if(location.hash.startsWith('#public-'))history.replaceState(history.state,'','#public-'+k+'-'+m);
  }
  return <>
    <section className="mp-hero" id="mp-source" tabIndex={-1} aria-labelledby="mp-title">
      <div className="mp-crown">
        <button type="button" className="mp-skip" onClick={()=>go('mss-options')}>업종별 진단 <ScannerIcon name="down" size={15}/></button>
        <span><ScannerIcon name="scan" size={17}/>공공데이터 연동 체험</span>
        <button type="button" onClick={toggle} aria-label={paused?"모션 재생":"모션 정지"}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d={paused?'M4 2L14 8L4 14Z':'M3 2H6V14H3ZM10 2H13V14H10Z'}/>
          </svg>{paused?'모션 재생':'모션 정지'}
        </button>
      </div>
      <Heading id="mp-title">홈페이지 정보가 <br className="mp-mobile"/><em>공공데이터</em>와 일치할까요?</Heading>
      <p className="mp-lead">실제 진단은 업종과 주소에 따라 <br className="mp-mobile"/>심평원·소진공·행안부 자료를 대조합니다.</p>
      <div className="mp-machine">
        <div className="mp-sources" role="group" aria-label="대조할 공공데이터 선택">
          {kinds.map(k=><button key={k} type="button" aria-pressed={k===kind} aria-controls="mp-verdict"
            aria-label={sources[k].name+' · '+sources[k].feed} onClick={()=>change(k,mode)}>
            <i><Icon kind={k}/></i>
            <span><strong>{sources[k].name}</strong><b>{sources[k].short}</b><small>{sources[k].feed}</small></span>
            <ScannerIcon name="arrow" size={17}/>
          </button>)}
        </div>
        <div className="mp-hub" aria-hidden="true"><Signal kind={kind} matched={ok}/></div>
        <div className="mp-output" id="mp-verdict" data-ok={ok}>
          <div className="mp-result-title" aria-live="polite" aria-atomic="true">
            <div><small>가상 사례 · {source.title}</small><strong>{name}</strong></div>
            <b><ScannerIcon name={ok?'check':'focus'} size={15}/>{ok?'일치':'확인 보류'}</b>
          </div>
          <div className="mp-readout" key={kind+mode}>
            <div><span>홈페이지</span><strong>{road}</strong></div>
            <div><span>{source.short} 예시</span><strong>{candidate}{mode==='twins'?' · 2곳':''}</strong></div>
          </div>
          <button type="button" className="mp-expand" aria-expanded={details} aria-controls="mp-evidence"
            onClick={()=>{setDetails(v=>!v);if(!details)go('mp-evidence');}}>
            {details?'상세 대조 접기':ok?facts.length+'개 항목과 근거 보기':'보류 이유 보기'}<ScannerIcon name="down" size={16}/>
          </button>
        </div>
      </div>
      <div className="mp-control">
        <strong>조건을 바꿔 보세요</strong>
        <div role="group" aria-label="업체 대조 조건">
          {(Object.keys(modes) as MatchMode[]).map(m=><button type="button" key={m} aria-pressed={m===mode}
            aria-controls="mp-verdict" onClick={()=>change(kind,m)}>{modes[m]}</button>)}
        </div>
      </div>
      <p className="mp-hint" role="status">{mode==='same'?'이름과 주소가 맞는 한 곳만 결과에 반영합니다.':mode==='moved'?'이름은 같지만 건물 번호가 달라 등록 정보를 반영하지 않습니다.':'같은 건물에 이름이 같은 두 곳이 있어 층과 지점 확인이 필요합니다.'}</p>
    </section>
    <section className="mp-evidence mss-sheet" id="mp-evidence" tabIndex={-1} hidden={!details} aria-label="공공데이터 대조 근거">
      <div className="mss-kicker"><Icon kind={kind}/>{source.name}</div>
      <h2>{source.feed} 대조 예시</h2>
      <p className="mp-info">{source.hint}</p>
      <ol className="mp-route" key={kind+mode}>
        <li><ScannerIcon name="search"/><b>홈페이지 정보</b><span>{name}</span><span>{example.location} {road}</span></li>
        <li><ScannerIcon name="compare"/><b>등록 후보 {example.count}곳</b><span>{name}</span><span>{example.location} {candidate}{mode==='twins'?' · 2층, 3층':''}</span></li>
        <li data-ok={ok}><ScannerIcon name={ok?'check':'focus'}/><b>{ok?'동일 업체 확인':'반영 보류'}</b><span>{ok?'일치하는 후보 1곳':mode==='moved'?'도로명 건물 번호 불일치':'같은 이름과 주소의 후보 2곳'}</span><span>{ok?'확인 항목 '+facts.length+'개 표시':'등록 정보 미표시'}</span></li>
      </ol>
      {ok?<dl className="mp-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:null}
      <div className="mp-request" data-ok={ok}>
        <div><strong>{ok?'운영 담당자에게 요청할 내용':'정보 연결 전 확인할 내용'}</strong><p>{action}</p></div>
        <PublicCopy key={kind+mode} hash={kind+'-'+mode} message={request} label="확인 요청서 복사"/>
      </div>
      <p className="mp-info">업체와 응답 내용은 가상입니다. 실제 진단의 업체 대조 기준을 적용했습니다.</p>
      <Credit kind={kind}/>
      <div className="msb-buttons">
        <button type="button" className="msb-btn" onClick={()=>go('mp-source')}><ScannerIcon name="reset"/>다른 조건 비교</button>
        {kind==='permit'&&<button type="button" className="msb-btn is-primary" onClick={()=>go('mss-options')}>업종별 진단 보기<ScannerIcon name="arrow"/></button>}
        {kind!=='permit'&&<button type="button" className="msb-btn is-primary" onClick={()=>onExample(kind==='hira'?'clinic':'education')}>
          {kind==='hira'?'병의원':'교육'} 진단 보기<ScannerIcon name="arrow"/></button>}
      </div>
    </section>
    <RegionAtlas data={data} open={atlas} toggle={()=>{setAtlas(a=>!a);if(!atlas)go('mp-data');}}/>
  </>;
}
