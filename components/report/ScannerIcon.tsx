import React from 'react';

const paths={
  food:'M4 3v6q0 3 3 3t3-3V3 M7 3v18 M19 21V3q-5 2-5 9h5',
  beauty:'M8 3h8v4H8z M9 7v3q-3 1-3 4v5q0 2 2 2h8q2 0 2-2v-5q0-3-3-4V7 M10 15h4',
  clinic:'M4 21V6q0-2 2-2h12q2 0 2 2v15M2 21h20M10 21v-5h4v5M9 10h6M12 7v6',
  property:'M3 21h18M5 21V4l9-2v19M14 8h5v13M8 8h2m-2 4h2m-2 4h2',
  education:'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
  b2b:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  down:'M12 4v16m-6-6 6 6 6-6',
  chevron:'m6 9 6 6 6-6',
  chart:'M4 19h16M6 15v-3m6 3V5m6 10V9',
  scan:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M2 12h20',
  copy:'M8 10q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2zM16 5V4q0-1-2-1H5q-2 0-2 2v9q0 2 2 2h.1',
  link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 1 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 1 0 6 6l2-2',
  check:'M4 12l5 5L20 6',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  edit:'m5 14 11-11q1-1 2 0l3 3q1 1 0 2L10 19l-7 2zM14 5l5 5M14 21h7',
  reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  send:'m3 11 18-8-8 18-2-8zM11 13 21 3',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
  storage:'M3 4h18v5H3zM5 9v10q0 1 2 1h10q2 0 2-1V9M10 13h4',
  compare:'M5 5v14m14-14v14M2 8l3-3 3 3m8 8 3 3 3-3M12 3v18',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  spark:'M10 4q0 8 8 9-8 1-8 9-1-8-8-9 7-1 8-9zM18 2v6m-3-3h6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  focus:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 12l9-9',
};
export default function ScannerIcon({name,size=19}:{name:keyof typeof paths;size?:number}) {
  return <svg aria-hidden="true" className="ms-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
