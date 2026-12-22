'use client';

import {useId, useState, type CSSProperties} from 'react';
import './landing-scan.css';

// All coordinates use the same browser template. The pulse follows the beam
// from top to bottom, once per quarter cycle. No URL or report data is read.
const points = [
  {label:'검색 제목', side:'right', row:'top', icon:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    wire:'M408 54H385L365 34H293', x:293, y:34, box:[119,25,174,18]},
  {label:'핵심 문구', side:'left', row:'top', icon:'M3 6V4h18v2M12 4v16M8 20h8',
    wire:'M0 54H26L40 68H65', x:65, y:68, box:[65,55,132,26]},
  {label:'이미지 설명', side:'right', row:'bottom', icon:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 16l5-5 4 4 5-6 4 5M9 8h.2',
    wire:'M408 130H388L360 102H343', x:343, y:102, box:[209,54,134,96]},
  {label:'행동 버튼', side:'left', row:'bottom', icon:'M5 4l15 7-6 2-3 7L5 4Zm9 10 6 6M2 10H1M11 3l1-2M3 3 2 2',
    wire:'M0 130H24L30 136H65', x:65, y:136, box:[65,121,102,30]},
] as const;

const timing=(index:number)=>({'--point-index':index} as CSSProperties);

export default function LandingScan({loading}:{loading:boolean}) {
  const [paused,setPaused]=useState(false);
  const id=useId();
  const url=(name:string)=>`url(#${id}-${name})`;
  return (
    <div className="scanner-gate-art" data-still={loading||undefined} data-paused={paused||undefined}>
      <div className="scan-drawing">
        <svg className="scan-site" viewBox="0 0 408 186" aria-hidden="true" focusable="false" fill="none">
          <defs>
            <linearGradient id={id+'-chrome'} x2="0" y2="1">
              <stop stopColor="#f5faff"/><stop offset="1" stopColor="#e8f1ff"/>
            </linearGradient>
            <linearGradient id={id+'-sky'} x2=".25" y2="1">
              <stop stopColor="#a1d4ff"/><stop offset=".62" stopColor="#ebfbff"/>
            </linearGradient>
            <linearGradient id={id+'-sea'} x2="1" y2=".2">
              <stop stopColor="#4ed5cf"/><stop offset="1" stopColor="#287be8"/>
            </linearGradient>
            <linearGradient id={id+'-light'} x2="0" y2="1">
              <stop stopColor="#2d89ff" stopOpacity="0"/><stop offset="1" stopColor="#46cfff" stopOpacity=".28"/>
            </linearGradient>
            <linearGradient id={id+'-laser'}>
              <stop stopColor="#114dfa"/><stop offset=".36" stopColor="#159bff"/>
              <stop offset=".6" stopColor="#00bca9"/><stop offset="1" stopColor="#114dfa"/>
            </linearGradient>
            <clipPath id={id+'-window'}><rect x="52" y="20" width="304" height="144" rx="10"/></clipPath>
            <clipPath id={id+'-picture'}><rect x="213" y="58" width="126" height="88" rx="6"/></clipPath>
          </defs>

          <g stroke="#86afe5" strokeWidth=".9">
            {Array.from({length:29},(_,index)=>(
              <path key={index} d={`M${64+10*index} 12v${index%5===4?-6:-3}`}/>
            ))}
            <path d="M204 4v12M204 168v10M201 174h6"/>
          </g>
          <path stroke="#2261df" strokeWidth="2" strokeLinecap="round"
            d="M44 30V17a5 5 0 0 1 5-5h13m284 0h13a5 5 0 0 1 5 5v13M44 154v13a5 5 0 0 0 5 5h13m284 0h13a5 5 0 0 0 5-5v-13"/>
          <rect x="52" y="23" width="304" height="145" rx="11" fill="#d9e9ff" opacity=".78"/>
          <g clipPath={url('window')}>
            <rect x="52" y="20" width="304" height="144" fill="#fff"/>
            <path d="M52 20h304v27H52Z" fill={url('chrome')}/>
            <path d="M52 47h304" stroke="#cadcf5"/>
            <g className="scan-dots">
              <circle cx="68" cy="34" r="3" fill="#215bea"/>
              <circle cx="79" cy="34" r="3" fill="#76a5ef"/>
              <circle cx="90" cy="34" r="3" fill="#abc6f4"/>
            </g>
            <rect x="119" y="25" width="174" height="18" rx="6" fill="white" stroke="#d3e1f4"/>
            <g stroke="#6b89b4" strokeWidth="1.25">
              <circle cx="131" cy="33" r="3"/><path d="m133 35 3 3"/>
            </g>
            <path d="M144 34h69m7 0h17" stroke="#91abcd" strokeLinecap="round" strokeWidth="3"/>
            <rect x="71" y="62" width="81" height="12" rx="3" fill="#0c2548"/>
            <rect x="157" y="62" width="34" height="12" rx="3" fill="#1651d5"/>
            <path d="M74 90h116M74 100h95M74 110h52" stroke="#c1d2e9" strokeLinecap="round" strokeWidth="4"/>
            <rect x="70" y="125" width="92" height="22" rx="5" fill="#164cd4"/>
            <path d="M82 136h41" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
            <path d="M140 136h11m-5-5 5 5-5 5" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>

            {/* A small editorial illustration within the page, separate from its scan overlay. */}
            <g clipPath={url('picture')}>
              <path d="M213 58h126v88H213Z" fill={url('sky')}/>
              <circle cx="306" cy="80" r="11" fill="#fff4bc"/>
              <path d="M219 79q2-5 9-4c3-10 18-9 20 1q7-1 9 3Z M276 87q3-3 8-3 6-8 12 0 7-1 9 3Z" fill="white" opacity=".9"/>
              <path d="M213 104q24-9 33-8c12 0 29-8 37-5s22 11 56 10v19H213Z" fill="#85bce5"/>
              <path d="m213 94 11-4c21-8 37 15 64 15l-3 12h-72Z" fill="#477ebb"/>
              <path d="M213 106h126v40H213Z" fill={url('sea')}/>
              <path d="M272 110h21m-3 5h21m-39 5h9m-1 8h16m17-14h8m-10 12h15m-26 8h12" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity=".75"/>
              <path d="M213 110q13-5 22-4c11 2 15 12 23 14q13 3 21 16l-13 10h-53Z" fill="#15857e"/>
              <path d="M213 115q14-5 24 1c8 6 10 12 27 15q17 1 28 15h-79Z" fill="#50c6a6"/>
              <path d="M213 135q24-12 52 11h-52Zm75 11q18-13 32-12l19-9v21Z" fill="#115374"/>
              <path d="M233 114l4-26h7l4 26Z" fill="white"/>
              <path d="M244 88l4 26h-5l-2-26Z" fill="#cde4f6"/>
              <path d="M236 88v-6h9v6Zm-2 0h13M240.5 78v-3" stroke="#17426a" strokeWidth="1.7"/>
              <path d="M237 83h7v4h-7Z" fill="#ffe29b"/>
              <path d="m234 82 6.5-5 6.5 5ZM236 94h9l1 5h-11Z" fill="#fa714f"/>
              <path d="M239 114v-6q1.5-2 3 0v6Z" fill="#12365b"/>
              <path d="M267 78q3-1 5 2 2-3 5-3m2-6q2-1 4 1 1-2 4-2" stroke="#386080" strokeLinecap="round"/>
            </g>
            <path d="m174 140 13 5-6 2-2 6Z" stroke="white" strokeLinejoin="round" strokeWidth="1.4" fill="#0c2548"/>
          </g>
          <rect x="52" y="20" width="304" height="144" rx="10" stroke="#94b4e1" strokeWidth="1.4"/>

          {points.map(({label,wire,x,y,box},i)=>(
            <g key={label} className="scan-pin" style={timing(i)}>
              <path d={wire} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
              <rect className="scan-focus" x={box[0]} y={box[1]} width={box[2]} height={box[3]}
                rx="5" stroke="currentColor" strokeWidth="1.8" fill="#3a84fb" fillOpacity=".08"/>
              <circle className="scan-ping" cx={x} cy={y} r="8" fill="currentColor" opacity=".16"/>
              <circle cx={x} cy={y} r="4.2" fill="currentColor" stroke="white" strokeWidth="1.6"/>
            </g>
          ))}
          <g clipPath={url('window')}>
            <g className="scan-wash"><rect x="52" y="-33" width="304" height="33" fill={url('light')}/></g>
          </g>
          <g className="scan-beam">
            <path d="M36 0H372" stroke="#1db7ff" strokeWidth="6" opacity=".16"/>
            <path d="M36 0H372" stroke={url('laser')} strokeWidth="1.8"/>
            <path d="M28-5 38 0 28 5ZM380-5 370 0 380 5Z" fill="#164cd4"/>
          </g>
        </svg>
        {points.map(({label,icon,side,row},i)=>(
          <span key={label} aria-hidden="true" className={`scan-tag scan-${side} scan-${row}`} style={timing(i)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false">
              <path d={icon}/>
            </svg>
            {label}
          </span>
        ))}
        {!loading && <button type="button" className="scan-playback" onClick={()=>setPaused(value=>!value)}
          aria-label={paused?'진단 모션 재생':'진단 모션 일시정지'} title={paused?'진단 모션 재생':'진단 모션 일시정지'}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="currentColor">
            <path d={paused?'M6 4 16 10 6 16Z':'M5 5h3.5v10H5Zm6.5 0H15v10h-3.5Z'}/>
          </svg>
        </button>}
      </div>
    </div>
  );
}
