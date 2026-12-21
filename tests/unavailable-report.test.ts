import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import ReportUnavailable from '../app/r/[id]/not-found';

test('a report without access gives owners and recipients safe recovery options',t=>{
  const prior=(globalThis as typeof globalThis & {React?:typeof React}).React;
  Object.assign(globalThis,{React});
  t.after(()=>Object.assign(globalThis,{React:prior}));
  const $=load(renderToStaticMarkup(React.createElement(ReportUnavailable)));
  assert.equal($('h1').text(),'보고서를 열 수 없습니다');
  assert.equal($('main a[href="/account"]').text(),'내 보관함 열기');
  assert.match($('main').text(),/유효한 공유 링크를 요청하세요/);
  assert.equal($('a[href^="/r/"],form,#report-area,.report-share-button').length,0);
});
