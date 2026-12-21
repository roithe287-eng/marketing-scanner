import {beforeEach as transportSetup,type TestContext} from 'node:test';
import {websiteHttp} from '../lib/security/safeFetch';
transportSetup(t=>{(t as TestContext).mock.method(websiteHttp,'fetch',(input:string|URL,init?:RequestInit)=>globalThis.fetch(input,init));});
import assert from "node:assert/strict";
import { test } from "node:test";
import iconv from "iconv-lite";
import { extractWebsite } from "../lib/extractWebsite";
import { AccessError, failure } from "../lib/security/request";
import { analyzeNaverOptimization } from "../lib/analyzeNaverOptimization";
import { analyzeKeywordFrequency } from "../lib/analyzeKeywordFreq";
import {capturePageEvidence} from '../lib/pageEvidence';
import {PageEvidenceSchema} from '../lib/reportSchema';

const html = `<!doctype html><html><head>
  <title>진짜마케팅 광고 분석과 상담 서비스</title>
  <meta name="description" content="마케팅 분석 마케팅 상담">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="naver-site-verification" content="fixture">
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"진짜마케팅","description":"광고 분석"}</script>
  </head><body><h1>마케팅 분석</h1><h2>마케팅 상담</h2>
  <p>마케팅 분석 서비스입니다. 마케팅 분석 결과와 상담을 제공합니다.</p>
  <a href="/contact">상담 신청</a><img src="/logo.png" alt="진짜마케팅"><img src="/missing.png">
  <iframe src="https://map.naver.com/example"></iframe><form><input name="name"></form></body></html>`;

for (const encoding of ["utf-8", "euc-kr"]) {
  test(`${encoding} Korean HTML retains metadata, technical checks, and keyword results`, async (t) => {
    t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
      if (String(input).endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /");
      return new Response(new Uint8Array(iconv.encode(html, encoding)), {
        headers: { "content-type": `text/html; charset=${encoding}` },
      });
    });
    const data = await extractWebsite("https://fixture.example");
    assert.equal(data.title, "진짜마케팅 광고 분석과 상담 서비스");
    assert.equal(data.h1Count, 1);
    assert.equal(data.imageWithoutAlt, 1);
    assert.equal(data.naverSiteVerification, true);
    assert.ok(data.schemaTypes.includes("Organization"));
    assert.equal(data.hasForm, true);
    assert.equal(data.hasMapEmbed, true);
    assert.equal(data.schemaHasName, true);
    assert.ok(!data.bodyText.includes("@context"));
    const technical = analyzeNaverOptimization(data);
    assert.equal(technical.checks.length, 29);
    assert.equal(technical.checks.find(check => check.id === "search-title")?.status, "observed");
    const frequency = analyzeKeywordFrequency(data);
    assert.ok(frequency.singles.find(item => item.keyword === "마케팅" && item.count > 2));
    const saved=PageEvidenceSchema.parse(capturePageEvidence(data));
    assert.equal(saved.title,data.title);
    assert.deepEqual(saved.h1,data.h1);
    assert.ok(saved.bodyText.includes('마케팅 분석 결과와 상담을 제공합니다.'));
    const bounded=PageEvidenceSchema.parse(capturePageEvidence({...data,title:'제목'.repeat(500),bodyText:'운영'.repeat(8000),bodyTextLength:16000,h2:Array(30).fill('서비스')}));
    assert.equal(bounded.bodyText.length,12000);assert.equal(bounded.title.length,600);assert.equal(bounded.h2.length,12);assert.equal(bounded.bodyTruncated,true);
  });
}

test("robots total exclusion prevents fetching page content", async (t) => {
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    requests.push(String(input));
    return new Response("User-agent: *\nDisallow: /\n");
  });
  await assert.rejects(() => extractWebsite("https://fixture.example"), /robots.txt/);
  assert.deepEqual(requests, ["https://fixture.example/robots.txt"]);
});

const connectionLimit = "Connect Error: User 'private_user' has exceeded the 'max_user_connections' resource (current value: 20)";
const site = 'https://fixture.example/';
const robots = () => new Response("User-agent: *\nAllow: /");
const page = (body: string) => new Response(body, {headers: {'content-type': 'text/html; charset=utf-8'}});

test('a transient HTTP 200 connection-limit page retries the final URL once and discards its contents', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith('/robots.txt')) return robots();
    if (url === site) return new Response(null, {status: 302, headers: {location: '/home'}});
    return page(calls.length === 3 ? connectionLimit : html);
  });
  const data = await extractWebsite(site);
  assert.deepEqual(calls, [site + 'robots.txt', site, site + 'home', site + 'home']);
  assert.equal(data.title, '진짜마케팅 광고 분석과 상담 서비스');
  assert.equal(data.finalUrl, site + 'home');
  assert.equal(data.pageSizeBytes, Buffer.byteLength(html));
  assert.doesNotMatch(JSON.stringify(data), /private_user|max_user_connections/);
});

test('persistent database saturation stops extraction with a neutral retry response', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    return url.endsWith('/robots.txt') ? robots() : page(`<html><body><br>${connectionLimit.replaceAll("'", "&#39;")}</body></html>`);
  });
  await assert.rejects(extractWebsite(site), (error: unknown) => {
    assert.ok(error instanceof AccessError);
    const response = failure(error);
    assert.equal(response.status, 503);
    assert.match(error.message, /잠시 후 다시/);
    assert.doesNotMatch(error.message, /private_user|max_user_connections/);
    return true;
  });
  assert.deepEqual(calls, [site + 'robots.txt', site, site]);
});

test('a troubleshooting article quoting a database error remains analyzable', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    return url.endsWith('/robots.txt') ? robots() : page(`<article><h1>데이터베이스 접속 문제 해결</h1><pre>${connectionLimit}</pre></article>`);
  });
  const data = await extractWebsite(site);
  assert.equal(data.h1[0], '데이터베이스 접속 문제 해결');
  assert.deepEqual(calls, [site + 'robots.txt', site]);
});
