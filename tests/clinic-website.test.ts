import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {diagnosticAddress,websiteDisplay} from '../lib/websiteDisplay';
import {reportSiteLabel} from '../lib/reportReadingFocus';
import {supplementalWebsite} from '../lib/hiraQuarter';
import {buildLocalPlaceReview} from '../lib/localPlaceReview';
import {DiagnosticAddressText} from '../components/report/SiteDiagnosticsPanel';
import LocalPlacePanel from '../components/report/LocalPlacePanel';
import type {MarketingReport} from '../lib/reportSchema';
import type {SiteDiagnostics} from '../lib/siteDiagnosticsSchema';

const url='https://xn--vb0bq3ezwkw6bc02b.com/';
const name='미남맥치과';
const title='미남역 사직동 치과 임플란트 | 미남맥치과';
const record={name:name+'의원',phone:'051-715-2853',address:'부산광역시 동래구 아시아드대로 245, 301호 (온천동)',url:''};

test('show a verified Hangul name but retain the recorded title and original URL',()=>{
  const report={url,meta:{siteName:title},pageEvidence:{requestedUrl:url,finalUrl:url,title}} as MarketingReport;
  assert.equal(reportSiteLabel(report),name);
  assert.equal(report.meta?.siteName,title);
  assert.equal(report.pageEvidence?.title,title);
  assert.equal(websiteDisplay(new URL(url),title).host,'미남맥치과.com');
  const other=new URL('https://미남맥치과.com.example.org/');
  assert.equal(websiteDisplay(other,title).host,other.host);
  assert.equal(websiteDisplay(new URL(url),'다른치과').host,new URL(url).host);
  const long=new URL('https://www.바다치과.co.kr:8843/clinic/intro?item='+'긴주소'.repeat(12)+'#hours');
  const shown=websiteDisplay(long,'바다치과');
  assert.equal(shown.host,'www.바다치과.co.kr:8843');
  assert.equal(new URL('https://'+shown.host+shown.suffix).href,long.href);
});

test('a directory link requires a matching name, location and phone, and cannot replace a registry URL',()=>{
  assert.equal(supplementalWebsite(record)?.url,url);
  assert.equal(record.url,'');
  for(const changed of [{name:'다른치과의원'},{address:record.address+' 별관'},{phone:'051-000-0000'},{url:'https://clinic.example.org/'}]){
    assert.equal(supplementalWebsite({...record,...changed}),undefined);
  }
});

test('keep the scan link distinct from the source and never lose a long deep link',()=>{
  const target=url+'theme/macdent/sub_page/sub01/sub0101.php?q='+'x'.repeat(80)+'#detail';
  const review=buildLocalPlaceReview({
    targetUrl:target,limited:false,observedAt:'2026-12-21T00:00:00Z',
    hospitalRegistry:{status:'matched',record},
    pages:[{url:target,title,noindex:false,localPlaceEvidence:{name,sector:'medical',address:record.address,links:[],signals:[],terms:[]}}],
  } as unknown as SiteDiagnostics);
  assert.ok(review);
  const $=load(renderToStaticMarkup(React.createElement(LocalPlacePanel,{review})));
  assert.equal($('.lp-guide-pairs>article').length,4);
  assert.equal($('.lp-target').attr('href'),target);
  assert.equal($('.lp-target bdi').text(),'미남맥치과.com'+target.slice(url.length-1));
  assert.equal($('.lp-address-url').text(),'해당 필드 미제공');
  assert.equal($('.lp-phone a').attr('href'),'tel:0517152853');
  assert.equal($('.lp-target').closest('.lp-facts').length,0);
});

test('diagnostic URL labels keep path bytes and never substitute a similar hostname',()=>{
  const path='theme/macdent/sub_page/sub01/sub0101.php?from=%2F%3F&tag=two+words#detail';
  assert.equal(diagnosticAddress(url+path,[title]),'https://미남맥치과.com/'+path);
  assert.equal(diagnosticAddress(url+path,['다른치과']),url+path);
  for(const raw of [url.replace('.com/','.com.example.org/'),url.replace('.com/','.com@example.org/'),'https://example.org/'+url,'not a URL']){
    assert.equal(diagnosticAddress(raw,[title]),raw);
  }
});

test('Korean domain wraps at path separators without introducing spaces into the copied URL',()=>{
  const path='미남맥치과.com/theme/macdent/sub_page/sub01/sub0101.php?q=%2F#section';
  const $=load(renderToStaticMarkup(React.createElement(DiagnosticAddressText,{address:'https://'+path})));
  assert.equal($('bdi').text(),path);
  assert.equal($('wbr').length,5);
  assert.ok($('bdi').html()?.startsWith('미남맥치과.com/<wbr>'));
});
