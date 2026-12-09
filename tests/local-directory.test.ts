import test from 'node:test';
import assert from 'node:assert/strict';
import {addressRegion,isStoreId,SEMAS_FILE,storeSearchTerms} from '../lib/localDirectoryFields';
import {currentStore,sameStore} from '../lib/storeRegistry';
import {searchHospitalDirectory} from '../lib/hiraQuarter';
import {buildLocalPlaceReview} from '../lib/localPlaceReview';
import {buildLocalPlaceDocument} from '../lib/localPlaceDocument';
import {hospitalPlaceReport} from './fixtures/hospital-place-report';

test('a store requires its name, municipality, building and consistent branch',()=>{
  const e={...hospitalPlaceReport().siteDiagnostics!.pages[0].localPlaceEvidence!,sector:'beauty',name:'예시미용실',address:'부산광역시 부산진구 중앙대로 123',branch:'서면점'};
  const row:[string,string,string,string,string]=['id','예시미용실','서면점','미용실',e.address];
  assert.ok(sameStore(row,e));
  for(const bad of [{address:'서울특별시 중구 중앙대로 123'},{address:'부산광역시 부산진구 중앙대로 123-1'},{branch:'광안점'},{name:'예시뷰티'}])assert.equal(sameStore(row,{...e,...bad}),false);
  const report=hospitalPlaceReport();report.siteDiagnostics!.pages[0].localPlaceEvidence=e;
  report.siteDiagnostics!.storeRegistry={status:'matched',period:'2026.09',record:{name:row[1],branch:row[2],category:row[3],address:row[4]}};
  assert.ok(buildLocalPlaceReview(report.siteDiagnostics)!.basic.every(item=>item.url===SEMAS_FILE));
  assert.ok(buildLocalPlaceDocument(report).some(block=>block.href===SEMAS_FILE));
});
test('regional hospital search distinguishes same-name facilities and merged-area districts',async()=>{
  const result=await searchHospitalDirectory('부산','부산대학교병원','');
  assert.ok(result.rows.some(r=>r.name==='부산대학교병원'));assert.ok(!result.rows.some(r=>r.name==='양산부산대학교병원'));
  assert.deepEqual(storeSearchTerms('YBM 종로'),[['ybm','와이비엠'],['종로']]);
  assert.equal(addressRegion('전남광주통합특별시 광산구 첨단로 12'),'광주');
  assert.equal(addressRegion('전남광주통합특별시 순천시 중앙로 12'),'전남');
});
import {captureLocalPlaceEvidence} from '../lib/localPlaceEvidence';
import {koreanRoadAddress} from '../lib/koreanRoadAddress';
test('branch detail pages retain a bounded building address and specific branch name',()=>{
  const html='<title>우리빵 본점 &gt; 브랜드 | 우리빵</title><h1>우리빵</h1><p>오시는 길 대전광역시 중구 대종로 480번길 15</p><footer><address>본사 서울특별시 종로구 종로 104 대표자 문의</address></footer>';
  const e=captureLocalPlaceEvidence(html,'https://example.com/branch/1')!;
  assert.equal(e.name,'우리빵 본점');assert.equal(e.address,'대전광역시 중구 대종로480번길 15');
  assert.equal(koreanRoadAddress('주소 : 울산시 남구 왕생로160 | 연락처'),'울산시 남구 왕생로 160');
  assert.equal(koreanRoadAddress('부산시 중구 구덕로 54-1Tel.'),'부산시 중구 구덕로 54-1');
  assert.ok(sameStore(['id','우리빵','본점','빵/도넛',e.address],e));
});

test('both numeric and alphanumeric government identifiers reach the live store lookup',async()=>{
  const originalKey=process.env.SEMAS_SERVICE_KEY;
  const originalFetch=globalThis.fetch;
  process.env.SEMAS_SERVICE_KEY='test';
  const alpha='MA0106202210A2420057',numeric='MA010120220800000971';
  const seen:string[]=[];
  try{
    globalThis.fetch=async(input)=>{
      const url=new URL(String(input)),id=url.searchParams.get('key')!;
      assert.equal(url.origin,'https://apis.data.go.kr');
      seen.push(id);
      return Response.json({header:{resultCode:'00'},body:{items:[{bizesId:id,bizesNm:'성심당',brchNm:'본점',indsSclsNm:'빵/도넛',rdnmAdr:'대전광역시 중구 대종로480번길 15'}]}});
    };
    for(const id of [alpha,numeric]){assert.ok(isStoreId(id));assert.equal((await currentStore(id))?.[0],id);}
    assert.equal(await currentStore('MA/bad'),undefined);
    assert.deepEqual(seen,[alpha,numeric]);
  }finally{
    globalThis.fetch=originalFetch;
    if(originalKey===undefined)delete process.env.SEMAS_SERVICE_KEY;else process.env.SEMAS_SERVICE_KEY=originalKey;
  }
});
