import assert from 'node:assert/strict';
import {test} from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {caseIds, caseInfo} from '../lib/resultCases';
import {caseChecks, caseEdits} from '../app/sample/cases/checks';
import {CaseSector} from '../app/sample/CaseSector';

test('six illustrative walkthroughs expose 240 distinct observations with an action and a source', () => {
  const all = caseIds.flatMap(caseChecks);
  assert.equal(all.length, 240);
  assert.equal(new Set(all.map(c => c.id)).size, 240);
  assert.equal(new Set(all.map(c => c.fact)).size, 240);
  for (const id of caseIds) {
    const checks = caseChecks(id);
    const groups = new Set(checks.map(c => c.group));
    assert.equal(groups.size, 8, id);
    for (const group of groups) assert.equal(checks.filter(c => c.group === group).length, 5, group);
    assert.equal(new Set(checks.map(c => c.title)).size, 40, id);
    assert.equal(new Set(checks.map(c => c.state)).size, 3);
    assert.ok(checks.every(c => c.fact.trim() && c.action.trim() && c.title.trim()));
    const edits = caseEdits(id);
    assert.deepEqual(edits.map(c => c[1]), caseInfo[id].before);
    assert.deepEqual(edits.map(c => c[2]), caseInfo[id].after);
    for (const [slot, [title, before, after]] of edits.entries()) {
      const row = checks.find(c => c.editSlot === slot);
      assert.equal(row?.title, title);
      assert.equal(row?.action, after);
      assert.ok(row?.fact.includes(before));
    }
  }
});

test('case phone, filters, area marks and overview are grounded in the same observations', () => {
  for (const id of caseIds) {
    const checks = caseChecks(id);
    const $ = load(renderToStaticMarkup(React.createElement(CaseSector, {id})));
    assert.equal($('.case-photo').attr('data-case'), id);
    assert.deepEqual($('.sd-target .sd-value').toArray().map(el => $(el).text()), caseInfo[id].before);
    assert.equal($('.sd-layers button').length, 3);
    assert.equal($('.sd-new strong').text(), caseInfo[id].after[0]);
    assert.equal($('.sd-rows li').length, 5);
    assert.equal($('.sd-areas button').length, 8);
    assert.match($('.sd-pagination').text(), /40개 펼치기/);
    for (const status of ['check', 'seen', 'manual']) {
      const expected = checks.filter(c => c.state === status).length;
      assert.equal($('.sd-wheel path[data-type=' + status + ']').length, expected);
      assert.equal($('.sd-tiles i[data-status=' + status + ']').length, expected);
      assert.equal($('.sd-filter [data-status=' + status + '] b').text(), String(expected));
    }
  }
});
