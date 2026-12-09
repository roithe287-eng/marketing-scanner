import test from 'node:test';
import assert from 'node:assert/strict';
import {addressRegion,SEMAS_FILE,storeSearchTerms} from '../lib/localDirectoryFields';
import {sameStore} from '../lib/storeRegistry';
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
