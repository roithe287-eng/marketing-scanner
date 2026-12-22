import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import LandingHero from '../components/LandingHero';
import ScanFeedback from '../components/ScanFeedback';
import {firstLandingCard, landingCheckWindow} from '../lib/landingActivity';
import {publicLandingReviews} from '../lib/saas/landingActivity';

Object.assign(globalThis,{React});
const render=(props:Partial<React.ComponentProps<typeof LandingHero>>={})=>load(renderToStaticMarkup(
  React.createElement(LandingHero,{onSubmit:()=>{throw new Error('Rendering must not start analysis');},loading:false,...props}),
));

test('entry respects access state without presenting a fake URL input to guests',()=>{
  const guest=render();
  assert.equal(guest('#scanner-start input').length,0);
  assert.equal(guest('#scanner-start a[href="/inquiry"]').length,1);
  assert.equal(guest('#scanner-start a[href="/login"]').length,1);
  const checking=render({checking:true});
  assert.equal(checking('#scanner-start [role="status"]').length,1);
  assert.equal(checking('#scanner-start .scanner-gated-form a, #scanner-start input, #scanner-start button').length,0);
  const allowed=render({allowed:true});
  assert.equal(allowed('#scanner-url').length,1);
  assert.equal(allowed('#scanner-url[required]').length,1);
  assert.equal(allowed('#scanner-url').attr('disabled'),undefined);
  for(const singleUse of [true,false]){
    const main=render({allowed:true,singleUse});
    assert.equal(main('#scanner-start details:not(.local-directory), #geo-questions').length,0);
    assert.equal(main('#scanner-start details.local-directory:not([open])').length,1);
    assert.equal(main('.scanner-capability-link').length,3);
  }
  assert.equal(render({allowed:true,loading:true})('#scanner-start button[type="submit"][disabled]').length,1);
});

test('the public and signed-in landing pages link to capabilities without showing mock results',()=>{
  for(const allowed of [false,true]){
    const $=render({allowed});
    assert.equal($('#scanner-result-preview, .scanner-industry-preview, .scanner-common-result, [href^="#scanner-preview-"]').length,0);
    assert.doesNotMatch($.text(),/진단 결과 예시|적용 예시|예시 보기|이용 후기 예시/);
    assert.equal($('#scanner-features-heading').text(),'진단 항목');
    assert.equal($('.feature-reading[open] .scanner-feature-description').length,6);
    for(const link of $('.scanner-capability-link').toArray())assert.equal($($(link).attr('href')!).length,1);
    assert.equal($('#scanner-pricing-heading, #scanner-live-title, .scanner-gate-art .scan-site').length,3);
    const ids=$('[id]').toArray().map(el=>$(el).attr('id'));
    assert.equal(new Set(ids).size,ids.length);
  }
});

test('landing scan animates four fixed points without reading or submitting the entered URL',()=>{
  const submittedUrl='https://store.example/test-landing';
  for(const props of [{},{checking:true},{allowed:true,submittedUrl},{allowed:true,loading:true,submittedUrl}]){
    const $=render(props);
    const art=$('.scanner-gate-stage>.scanner-gate-art');
    assert.equal(art.length,1);
    assert.equal(art.find('img,video,input,a,form').length,0);
    assert.equal(art.find('.scan-site[aria-hidden=true][focusable=false]').length,1);
    assert.equal(art.find('.scan-pin .scan-focus').length,4);
    assert.deepEqual(art.find('.scan-tag').toArray().map(e=>$(e).text()),['검색 제목','핵심 문구','이미지 설명','행동 버튼']);
    assert.equal(art.find('button[type="button"][aria-label]').length,props.loading?0:1);
    assert.equal(art.is('[data-still]'),!!props.loading);
    assert.equal(art.html()?.includes(submittedUrl),false);
    assert.equal(art.next('#scanner-start').length,1);
  }
});

test('retry entry retains the real form without duplicating the marketing page',()=>{
  const $=render({allowed:true,compact:true});
  assert.equal($('#scanner-url').length,1);
  assert.equal($('.scanner-gate-details, .scanner-entry-links, .scanner-gate-art, h1').length,0);
  assert.equal($('#scanner-heading').text(),'다른 웹사이트 진단하기');
  assert.equal($('.local-directory, #geo-questions').length,2);
  assert.equal($('#scanner-live-title').length,0);
});

test('progress and restricted-collection notices appear directly below the URL row', () => {
  const url = 'https://studio.example/';
  const feedbackProps = {loading: false, error: null, restrictedReport: null, hasPreviousResult: false};
  const pending = render({
    allowed: true, loading: true, submittedUrl: url,
    feedback: React.createElement(ScanFeedback, {...feedbackProps, loading: true}),
  });
  assert.match(pending('.scanner-url-row + [role="status"]').text(), /원문을 확인하고 있습니다/);

  const restricted = render({
    allowed: true, submittedUrl: url,
    feedback: React.createElement(ScanFeedback, {
      ...feedbackProps,
      restrictedReport: {
        kind: 'restricted_website', version: 1, url, observedAt: new Date().toISOString(),
        reason: 'browser_check', httpStatus: 200, searchStatus: 'unavailable', sources: [], communityCandidate: false,
      },
    }),
  });
  const notice = restricted('.scanner-url-row + .scanner-scan-feedback');
  assert.match(notice.find('[role="status"]').text(), /사이트의 브라우저 확인 절차/);
  assert.equal(notice.find('a[href="#report-area"]').length, 1);
  assert.equal(notice.find('a[href="#scanner-collection-guide"]').length, 1);
  assert.equal(restricted('#scanner-url').val(), url);

  const error = render({
    allowed: true, compact: true, submittedUrl: url,
    feedback: React.createElement(ScanFeedback, {...feedbackProps, error: '요청 시간을 초과했습니다.', hasPreviousResult: true}),
  });
  assert.match(error('.scanner-url-row + [role="alert"]').text(), /새 진단을 완료하지 못했습니다/);
  assert.equal(error('.scanner-scan-actions a').length,0);
});

test('the landing snapshot shows only the cumulative call and completion labels',()=>{
  const $=render();
  const panel=$('[aria-labelledby="scanner-live-title"]');
  assert.equal(panel.find('h2').text(),'누적 진단 현황');
  assert.deepEqual(panel.find('dt').toArray().map(element=>$(element).text()),['URL 호출','진단 완료']);
  assert.doesNotMatch(panel.text(),/자동 확인|최근 3일|실시간/);
});

test('review configuration keeps valid public entries and the next visit starts on another card',()=>{
  const review={title:'보고서 검토',text:'첫 화면에서 바꿀 문장을 정리했습니다.',byline:'공개 승인 별칭',industry:'교육 서비스',sourceUrl:'https://example.com/review'};
  assert.deepEqual(publicLandingReviews('[]'),[]);
  const reviews=publicLandingReviews(JSON.stringify([
    {...review,sourceUrl:'invalid'}, {...review,sourceUrl:'javascript:alert(1)'},
    {...review,sourceUrl:'https://user:pass@example.com/'}, review, review,
  ]));
  assert.deepEqual(reviews,[{...review,id:'review-0',kind:'review'}]);
  assert.equal(firstLandingCard(reviews,reviews[0].id,()=>0),reviews[0].id);
  const pair=[...reviews,{...reviews[0],id:'review-1'}];
  assert.equal(firstLandingCard(pair,pair[0].id,()=>0),pair[1].id);
});

test('the landing refresh changes windows at 08:00 Korea time',()=>{
  const today=Date.parse('2026-11-24T08:00:00+09:00');
  const yesterday=Date.parse('2026-11-23T08:00:00+09:00');
  const tomorrow=Date.parse('2026-11-25T08:00:00+09:00');
  assert.deepEqual(landingCheckWindow(today-1),{start:yesterday,next:today});
  assert.deepEqual(landingCheckWindow(today),{start:today,next:tomorrow});
  assert.deepEqual(landingCheckWindow(tomorrow-1),{start:today,next:tomorrow});
});

test('each entry and retry offer usage terms before submission, outside the feedback area',()=>{
  for (const props of [{allowed:false},{allowed:true},{allowed:true,compact:true},{allowed:true,singleUse:true}]) {
    const $=render(props);
    const note=$('[data-scan-notice="entry"]');
    assert.equal(note.length,1);
    assert.equal(note.closest('form').length,0);
    assert.match(note.find('summary').text(),/개선.*비방/);
    assert.equal(note.find('dt').length,4);
    for(const phrase of ['유료 이용자','비로그인','최대 7일','외부 사본','2차 가공','고의·중대한 과실'])
      assert.ok(note.text().includes(phrase),phrase);
    for(const href of ['/notice','/privacy'])assert.equal(note.find('a[href="'+href+'"][target="_blank"]').length,1);
  }
});
