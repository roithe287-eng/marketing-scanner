import { cohorts, dimensions, isTool, labIds, rate, signed, stamp, tools, type Tool } from '@/lib/lab';
import { caseIds, caseInfo, type CaseId } from '@/lib/resultCases';
import { diagnosisAxes } from '@/lib/diagnosisVisuals';
import { caseComparison } from './comparison';
import { caseRecall, caseExercise } from './recall';
import { caseChecks } from './checks';
import { caseHistory, caseNotes } from './trends';
import { caseBenchmark } from './benchmarks';
import { caseMatch } from './ads';

export const scenes = ['report', ...labIds] as const;
export type Scene = Tool | 'report';
export type CaseLocation = { id: CaseId; scene: Scene; resultKey?: string };
export const sceneName = (scene: Scene) => (scene === 'report' ? '업종별 진단' : tools[scene].name);
export const caseHref = (id: CaseId, scene: Scene) => '#case-' + id + '/' + scene;
export const firstCase: CaseLocation = { id: 'food', scene: 'report' };
export function parseCaseHash(hash: string): CaseLocation | null {
  if (!hash || hash === '#scanner-start') return firstCase;
  if (!hash.startsWith('#case-')) return null;
  const [raw, scene, code, extra] = hash.slice(6).split('/');
  const id = caseIds.find((c) => c === raw);
  if (!id || extra !== undefined) return firstCase;
  const view = isTool(scene) ? scene : 'report';
  if (code && /^[a-z0-9-]{1,64}$/i.test(code)) {
    const resultKey = [id, view, code].join('/');
    if (caseResults(id).some((row) => row.key === resultKey)) return { id, scene: view, resultKey };
  }
  return { id, scene: view };
}

export type ResultRow = {
  key: string;
  id: CaseId;
  scene: Scene;
  scope: string;
  title: string;
  value: string;
  note: string;
  tone: 'ok' | 'review' | 'quiet';
};
const stateName = { check: '보완', seen: '확인', manual: '직접 확인' };
const matchName = { found: '일치', review: '조건 검토', missing: '미확인' };

// Each row describes one displayed observation. Draft edits, headings, actions, group totals,
// alternate sorts and animation frames are never extra observations.
export function caseResults(id: CaseId) {
  const entries: ResultRow[] = [];
  const add = (
    scene: Scene,
    code: string,
    scope: string,
    title: string,
    value: string,
    note: string,
    tone: ResultRow['tone'] = 'quiet',
  ) => {
    entries.push({ key: [id, scene, code].join('/'), id, scene, scope, title, value, note, tone });
  };
  for (const r of caseChecks(id)) {
    add(
      'report',
      r.id,
      r.group,
      r.title,
      stateName[r.state],
      r.fact,
      r.state === 'check' ? 'review' : r.state === 'seen' ? 'ok' : 'quiet',
    );
  }
  caseComparison(id).sites.forEach((s, i) =>
    s.axes.forEach((axis, j) =>
      axis.facts.forEach((f, k) => {
        add(
          'compare',
          [i, j, k].join('-'),
          s.name + ' · ' + dimensions[j],
          f.label,
          f.found ? '확인' : '미확인',
          f.value || '예시 페이지에서 해당 단서를 찾지 못했습니다.',
          f.found ? 'ok' : 'review',
        );
      }),
    ),
  );
  caseRecall(id).versions!.forEach((arm, i) => {
    const fields = caseExercise(id, i).quiz;
    arm.forEach((group, j) =>
      group.hits.forEach((n, k) => {
        const text = k === 0 ? caseInfo[id].name : (i ? caseInfo[id].after : caseInfo[id].before)[k - 1];
        add(
          'recall',
          [i, j, k].join('-'),
          (i ? '수정 후' : '수정 전') + ' · ' + cohorts[j],
          fields[k].label + ' 기억률',
          rate(n, group.n) + '%',
          n + '명 / ' + group.n + '명 · ' + text,
          i ? 'ok' : 'quiet',
        );
      }),
    );
  });
  caseMatch(id).rows.forEach((row, i) => {
    add(
      'match',
      String(i),
      '광고 문구 ' + (i + 1),
      row.claim,
      matchName[row.status],
      row.where + ' · ' + row.evidence,
      row.status === 'found' ? 'ok' : 'review',
    );
  });
  const history = caseHistory(id),
    notes = caseNotes(id);
  history.forEach((r, i) =>
    diagnosisAxes.forEach((a) => {
      add(
        'health',
        i + '-' + a.key,
        stamp(r.at) + ' · ' + (i + 1) + '회차',
        a.label,
        r.scores[a.key] + '점',
        (i ? '직전 대비 ' + signed(r.scores[a.key] - history[i - 1].scores[a.key]) + '점' : '첫 진단') +
          ' · 당시 기록 · ' +
          notes[i],
      );
    }),
  );
  for (const metric of caseBenchmark(id).metrics!) {
    for (const [axis, label] of [
      ['average', '표본 평균'],
      ['topTen', '표본 90백분위'],
    ] as const) {
      const delta = metric.ours - metric[axis];
      add(
        'bench',
        metric.key + '-' + axis,
        label + ' 대비',
        metric.label,
        (delta ? signed(delta) : '0') + '점',
        '우리 ' + metric.ours + '점 · ' + label + ' ' + metric[axis] + '점',
        delta < 0 ? 'review' : 'ok',
      );
    }
  }
  return entries;
}

export type CaseFilter = CaseId | 'all' | 'commerce' | 'service';
export function filterResults(rows: ResultRow[], keyword: string, target: Scene | 'all', id: CaseFilter) {
  const clean = (text: string) => text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1');
  const q = clean(keyword.trim()).split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (target !== 'all' && row.scene !== target) return false;
    if (id !== 'all' && row.id !== id && caseInfo[row.id].kind !== id) return false;
    if (!q.length) return true;
    const item = caseInfo[row.id];
    const content = clean(
      [item.name, item.label, sceneName(row.scene), row.title, row.value, row.scope, row.note].join(' '),
    );
    return q.every((word) => {
      if (word === '커머스' || word === '비커머스')
        return item.kind === (word === '커머스' ? 'commerce' : 'service');
      return content.includes(word);
    });
  });
}

// The recap links to different tools, not variants of a single score. The four units stay separate.
export function caseHighlights(id: CaseId) {
  const comparison = caseComparison(id),
    r = caseRecall(id),
    ad = caseMatch(id),
    h = caseHistory(id),
    b = caseBenchmark(id),
    checks = caseChecks(id);
  const our = comparison.sites[0],
    top = Math.max(...comparison.sites.slice(1).map((s) => s.total));
  const hits = (arm: number) => rate(r.versions![arm][2].hits[2], r.versions![arm][2].n);
  return {
    report: {
      title: '보완할 항목',
      value: checks.filter((c) => c.state === 'check').length + '개',
      hint: '전체 ' + checks.length + '개 점검',
    },
    compare: {
      title: '경쟁사 최고점 대비',
      value: signed(our.total - top) + '점',
      hint: '우리 ' + our.total + '점 · 최고 ' + top + '점',
    },
    recall: {
      title: '안내 문구 기억률',
      value: hits(0) + '% → ' + hits(1) + '%',
      hint: '잠재 고객 · 수정 전후',
    },
    match: {
      title: '광고 문구 일치',
      value: ad.rows.filter((row) => row.status === 'found').length + ' / ' + ad.rows.length + '개',
      hint: '원문 표현 기준',
    },
    health: {
      title: '종합점수 변화',
      value: signed(h.at(-1)!.total - h[0].total) + '점',
      hint: '첫 진단 → ' + h.length + '회차',
    },
    bench: {
      title: '표본 평균 미만',
      value: b.metrics!.filter((m) => m.ours < m.average).length + '개',
      hint: '같은 업종 ' + b.sampleSize + '곳',
    },
  } as const;
}
