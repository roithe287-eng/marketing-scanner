import {test} from 'node:test';
import assert from 'node:assert/strict';
import {actionableGuide} from '../lib/actionableGuides';
import {reportExcerpt,reportReadingPoints} from '../lib/conciseReport';

test('TodayWork gets the full H1 instruction even when the saved title has sentences',()=>{
  const title='Daily Care. Real Results. - SAMPLE';
  const guide=actionableGuide({id:'h1',status:'fail'},{title,h1:[],description:'',ctaButtons:[]});
  assert.ok(guide);
  const [first,second,third]=reportReadingPoints(guide);
  assert.equal(first,`본문의 대표 제목 요소를 H1으로 지정하고 「${title}」이 실제 화면의 대표 제목인지 대조해야 합니다.`);
  assert.equal(reportExcerpt(guide,38),first);
  assert.equal([first,second,third].join(' '),guide);
});

test('excerpt keeps a later measurement warning intact, including its quote and decimal',()=>{
  const lead='첫 화면에 표시된 대표 제목과 버튼을 한 번 더 확인하세요.';
  const warning='“3.5% 증가! 지금 신청”은 추정 수치이며 실제 성과가 아닙니다.';
  assert.equal(reportExcerpt(`${lead} 요청 내용을 전달하세요. ${warning}`,lead.length),`${lead} ${warning}`);
});

test('quoted punctuation and line breaks stay together without losing separate steps',()=>{
  const points=['1. 「문의?\n지금 신청! 진행」을 확인하세요.','2. "3.2% off! Buy now"를 대조하세요.','3) ‘신청. 완료’ 확인'];
  assert.deepEqual(reportReadingPoints(points.join('\n')),points);
  assert.deepEqual(reportReadingPoints('미확인. 미확인. 미측정. 미확인.'),['미확인.','미측정.','미확인.']);
});

test('an unfinished quotation cannot swallow subsequent steps',()=>{
  assert.deepEqual(reportReadingPoints('「열린 제목. 다음 동작 확인.\n별도 검토'),['「열린 제목.','다음 동작 확인.','별도 검토']);
  assert.deepEqual(reportReadingPoints('  \n '),[]);
});
