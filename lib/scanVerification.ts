import { surfaces, type Surface } from './studio';

export type Box = [number, number, number, number];
export type Point = { x: number; y: number };
export type Reference = Partial<Record<Surface, Box | null>>;
export const outcomes = ['hit', 'miss', 'outside', 'extra', 'absent', 'ignored'] as const;
export type Outcome = (typeof outcomes)[number];
export const targetName = { hero: '대표 제목', cta: '행동 버튼', form: '입력란', media: '대표 시각 자료' };
export const outcomeName = {
  hit: '영역 안',
  miss: '미검출',
  outside: '영역 밖',
  extra: '없는 요소 표시',
  absent: '없음 일치',
  ignored: '판정 제외',
};

export function scorePins(boxes: Reference, points: Partial<Record<Surface, Point>>) {
  return surfaces.map((target) => {
    const p = points[target],
      box = boxes[target];
    let result: Outcome;
    if (box === undefined) result = 'ignored';
    else if (box === null) result = p ? 'extra' : 'absent';
    else if (!p) result = 'miss';
    else result = p.x >= box[0] && p.x <= box[2] && p.y >= box[1] && p.y <= box[3] ? 'hit' : 'outside';
    return { target, result, ...(p ? { x: p.x, y: p.y } : {}) };
  });
}

export function stats(scores: ReturnType<typeof scorePins>) {
  const count = (k: Outcome) => scores.filter((s) => s.result === k).length;
  const hit = count('hit'),
    miss = count('miss'),
    outside = count('outside'),
    extra = count('extra'),
    absent = count('absent');
  const visible = hit + miss + outside,
    predicted = hit + outside + extra;
  return {
    hit,
    miss,
    outside,
    extra,
    absent,
    ignored: count('ignored'),
    visible,
    predicted,
    recall: visible ? hit / visible : null,
    precision: predicted ? hit / predicted : null,
  };
}

export type ReferenceImage = { name: string; image: string; boxes: Reference };
export type VerificationPack = { urls: string[]; images: ReferenceImage[] };
export function readPack(raw: string): VerificationPack {
  const parsed = JSON.parse(raw);
  if (
    parsed.version !== 1 ||
    !Array.isArray(parsed.urls) ||
    !Array.isArray(parsed.images) ||
    parsed.urls.length > 100 ||
    parsed.images.length > 100 ||
    !(parsed.urls.length + parsed.images.length)
  )
    throw Error('검증 파일의 형식이나 개수를 확인하세요.');
  const hosts = new Set<string>();
  const urls = parsed.urls.map((input: unknown) => {
    if (typeof input !== 'string' || input.length > 320) throw Error('검증 주소를 확인하세요.');
    const u = new URL(input);
    const key = u.hostname.toLowerCase().replace(/^www\./, '');
    if (
      u.protocol !== 'https:' ||
      u.href !== u.origin + '/' ||
      u.port ||
      u.username ||
      u.password ||
      !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(key) ||
      hosts.has(key)
    )
      throw Error('중복이 없는 HTTPS 홈페이지 주소만 사용할 수 있습니다.');
    hosts.add(key);
    return u.href;
  });
  const names = new Set<string>();
  const images = parsed.images.map((v: ReferenceImage) => {
    if (
      !v ||
      typeof v.name !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(v.name) ||
      names.has(v.name) ||
      typeof v.image !== 'string' ||
      v.image.length > 450000 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v.image) ||
      !v.boxes ||
      !Object.keys(v.boxes).length
    )
      throw Error('기준 화면의 이름과 JPEG 형식을 확인하세요.');
    names.add(v.name);
    for (const [key, b] of Object.entries(v.boxes)) {
      if (
        !surfaces.includes(key as Surface) ||
        (b !== null &&
          (!Array.isArray(b) ||
            b.length !== 4 ||
            !b.every((n) => Number.isFinite(n) && n >= 0 && n <= 100) ||
            b[0] >= b[2] ||
            b[1] >= b[3]))
      )
        throw Error('기준 영역은 화면 안의 사각형이어야 합니다.');
    }
    return { name: v.name, boxes: v.boxes, image: v.image };
  });
  return { urls, images };
}

export function readPoints(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('위치 응답 오류');
  const points: Partial<Record<Surface, Point>> = {};
  for (const [key, p] of Object.entries(value)) {
    if (
      !surfaces.includes(key as Surface) ||
      !p ||
      ![p.x, p.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
    )
      throw Error('위치 좌표 오류');
    points[key as Surface] = { x: p.x, y: p.y };
  }
  return points;
}
export function reportResult(data: any, requested: string) {
  if(data?.kind==='restricted_website'&&data.url===requested&&data.version===1&&
    ['forbidden','rate_limited','robots','not_acceptable','browser_check'].includes(data.reason))
    return {status:'limited' as const};
  if (
    data?.industryDecision?.status === 'review' &&
    ['restricted', 'redirected'].includes(data.industryDecision.reason)
  )
    return { status: 'limited' as const };
  if (
    data?.url !== requested ||
    !data?.pageEvidence?.capturedAt ||
    !Number.isFinite(Date.parse(data.pageEvidence.capturedAt)) ||
    !data.diagnosisMethod ||
    !data.diagnosis ||
    !Number.isFinite(data.overallScore) ||
    data.overallScore < 0 ||
    data.overallScore > 100 ||
    !data.oneLineSummary?.trim() ||
    !data.exampleCopy ||
    !Array.isArray(data.criticalIssues)
  )
    throw Error('진단 결과 형식 오류');
  return {
    status: 'complete' as const,
    score: data.overallScore,
    method: data.diagnosisMethod,
    draft: !!data.landingDraft,
    warnings: data.analysisWarnings?.length || 0,
    industry: data.industryDecision?.status || 'unknown',
  };
}
