import type { ExtractedWebsiteData as Page } from './extractWebsite';
import { reviewIndustry } from './industryClassifier';
import { rate, type Comparison, type SiteScore, type Task, type Match, type MatchRow } from './lab';
import { AccessError } from './security/request';
import { sameSite } from './siteIdentity';

const trim = (s: string, n = 96) => s.replace(/\s+/g, ' ').trim().slice(0, n);
const siteName = (p: Page) => trim(p.ogSiteName || p.title || new URL(p.finalUrl).hostname, 55);
export function checkPage(p: Page) {
  if (p.collectionNotice || !p.contentTypeOk || p.isJsHeavy || p.bodyText.trim().length < 40)
    throw new AccessError(
      422,
      '공개 본문을 충분히 읽지 못했습니다. 상품이나 서비스가 보이는 다른 주소로 시도해 주세요.'
    );
}
export function distinct(urls: string[]) {
  if (urls.some((url, i) => urls.slice(0, i).some((a) => sameSite(a, url) || sameSite(url, a))))
    throw new AccessError(400, '같은 사이트가 중복됩니다. 서로 다른 업체의 대표 주소를 입력해 주세요.');
}
function evaluate(p: Page) {
  checkPage(p);
  const facts = p.siteEditing?.interfaceFacts;
  const title = p.h1[0] || p.title;
  const rule = (
    label: string,
    value: string | boolean | number,
    edit: string,
    check: string,
    owner = '개발자'
  ) => ({
    label,
    found: Boolean(value),
    value: typeof value === 'string' ? trim(value) : typeof value === 'number' ? value + '개' : '',
    task: { edit, check, owner } as Task,
  });
  const groups = [
    [
      rule(
        '검색 제목',
        p.title,
        '페이지 제목에 서비스명과 브랜드명을 함께 넣으세요.',
        '검색용 제목이 한 번만 들어갔는지 확인하세요.'
      ),
      rule(
        '메타 설명',
        p.description,
        '‘' + trim(title, 28) + '’의 대상과 이용 조건을 한 문장으로 소개하세요.',
        '수정한 소개가 HTML의 description에 출력되는지 확인하세요.',
        '마케터'
      ),
      rule(
        '대표 주소',
        p.seoEvidence?.canonicals[0] || '',
        '대표 페이지의 절대 주소를 canonical로 지정하세요.',
        '대표 주소가 정상적으로 열리는지 확인하세요.'
      ),
    ],
    [
      rule(
        '주제 제목 H1',
        p.h1[0] || '',
        '본문에 서비스 주제를 담은 H1을 추가하세요.',
        '로고 대신 해당 페이지의 주제를 읽을 수 있는지 확인하세요.'
      ),
      rule(
        '소제목 H2',
        p.h2.length,
        '가격, 절차, 자주 묻는 질문을 소제목으로 구분하세요.',
        '제목만 읽어도 문서 순서를 알 수 있는지 확인하세요.',
        '에디터'
      ),
      rule(
        '문서 언어',
        p.seoEvidence?.htmlLang || '',
        '문서의 주 언어를 html lang에 지정하세요.',
        '표시 언어와 언어 코드가 맞는지 확인하세요.'
      ),
    ],
    [
      rule(
        '기기 너비 대응',
        !!facts?.deviceWidth || /width\s*=\s*device-width/i.test(p.viewportMeta),
        '뷰포트 너비를 기기 너비로 지정하세요.',
        '360px과 390px에서 가로 넘침을 확인하세요.'
      ),
      rule(
        '확대 허용 설정',
        !!p.viewportMeta && !facts?.zoomLocked && !/user-scalable\s*=\s*(no|0)/i.test(p.viewportMeta),
        '확대 제한을 해제하고 글자가 커져도 버튼을 누를 수 있게 하세요.',
        '모바일에서 200% 확대하고 버튼을 눌러 보세요.'
      ),
      rule(
        '화면별 이미지',
        (facts?.responsive || 0) > 0,
        '배너에 화면 너비별 파일과 크기를 지정하세요.',
        '모바일에서 작은 원본을 내려받는지 확인하세요.'
      ),
    ],
    [
      rule(
        '행동 버튼',
        p.ctaButtons[0] || '',
        '대표 행동을 한 가지로 정해 첫 설명 바로 아래에 배치하세요.',
        '버튼 문구와 실제 이동한 화면이 일치하는지 확인하세요.',
        '디자이너'
      ),
      rule(
        '문의·구매 경로',
        p.hasForm ||
          p.anchorHrefs.some((h) =>
            /^(tel:|mailto:)|inquiry|contact|reserve|booking|order|cart|checkout|kakao\.com|channel\.io/i.test(
              h
            )
          ),
        '문의·구매 버튼과 접수 화면을 직접 연결하세요.',
        '모바일에서 접수 직전까지 끊김이 없는지 확인하세요.'
      ),
      rule(
        '링크 이름',
        !!facts?.links && facts.noLinkName === 0,
        '아이콘 링크에 목적을 설명하는 이름을 넣으세요.',
        '스크린리더로 링크 목적을 확인하세요.'
      ),
    ],
    [
      rule(
        '연락처 단서',
        p.hasContactInfo,
        '문의 채널과 응대 가능 시간을 하단에 표시하세요.',
        '휴대폰으로 연결 동작을 점검하세요.',
        '운영자'
      ),
      rule(
        '운영 주체',
        /사업자\s*등록|대표자|사업자번호|법인명|기관명/.test(p.bodyText),
        '운영 주체와 공식 정보를 보기 쉽게 정리하세요.',
        '실제 등록 내용과 대조하세요.',
        '운영자'
      ),
      rule(
        '이용·개인정보 안내',
        /개인정보|이용\s*약관|privacy/i.test(p.bodyText),
        '신청 전 이용 조건과 개인정보 안내를 확인할 수 있게 하세요.',
        '안내 링크가 열리는지 확인하세요.',
        '운영자'
      ),
    ],
    [
      rule(
        '공유 제목',
        p.ogTitle,
        '공유 카드 제목에 서비스와 브랜드를 표기하세요.',
        '메신저 미리보기의 제목을 확인하세요.'
      ),
      rule(
        '공유 설명',
        p.ogDescription,
        '공유 문구에 이용 대상과 조건을 넣으세요.',
        '소개와 실제 조건을 대조하세요.',
        '마케터'
      ),
      rule(
        '공유 이미지',
        !!p.ogImage,
        '페이지에 맞는 대표 이미지를 og:image에 지정하세요.',
        '공유 카드에서 제목과 이미지가 잘리지 않는지 확인하세요.'
      ),
    ],
  ];
  const industry = reviewIndustry(p);
  const axes = groups.map((rows) => ({
    score: rate(rows.filter((r) => r.found).length, rows.length),
    facts: rows.map(({ label, value, found }) => ({ label, value, found })),
  }));
  const site: SiteScore = {
    name: siteName(p),
    industry: industry.status === 'review' ? '업종 확인 필요' : industry.label,
    url: p.finalUrl,
    axes,
    total: rate(groups.flat().filter((r) => r.found).length, groups.flat().length),
  };
  return { site, groups };
}
export function compareSites(pages: Page[]): Comparison {
  distinct(pages.map((p) => p.finalUrl));
  const checks = pages.map(evaluate);
  const sites = checks.map((c) => c.site);
  const tasks = checks[0].groups
    .flatMap((rows, axis) =>
      rows.flatMap((r, i) =>
        r.found
          ? []
          : [
              {
                ...r.task,
                axis,
                label: r.label,
                count: checks.slice(1).filter((c) => c.groups[axis][i].found).length,
              },
            ]
      )
    )
    .sort((a, b) => b.count - a.count || a.axis - b.axis);
  return { sites, tasks };
}

const compact = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s,·!]/g, '');
// Long units come first. A partial numeric overlap such as 1개 in 1개월
// is a reason to review the terms, never an exact match.
const amount = /\d+(?:\.\d+)?(?:%|만원|천원|원|일|개월|개입|개|시간|시|분|명|회|년|배|장|ml|kg|g)/gi;
function position(text: string, wanted: string) {
  if (!wanted) return -1;
  let k = text.indexOf(wanted);
  while (k !== -1) {
    if (
      !(/^\d/.test(wanted) && /[\d.]/.test(text[k - 1] || '')) &&
      !(/\d$/.test(wanted) && /[\d.]/.test(text[k + wanted.length] || ''))
    )
      return k;
    k = text.indexOf(wanted, k + 1);
  }
  return -1;
}

// The comparison ignores ordinary separators. Restore the original offset for
// excerpts instead of showing the start of a long, unrelated paragraph.
function excerpt(raw: string, offset: number) {
  let start = 0;
  for (const char of raw) {
    if (offset <= 0) break;
    offset -= compact(char).length;
    start += char.length;
  }
  return trim(raw.slice(Math.max(0, start - 42)), 160);
}
const condition =
  /(?:이상|이하|초과|미만|부터|한정|제외|일부|최대|선착순|조건|구매시|시만|회원만|전용|에한해|신규|쿠폰적용|별도|불가|종료|아님|아닙|없습|제공하지|유료|까지|평일|않|미적용|미제공|중단|품절|마감|안(?:함|됨|돼|됩|해|합)|원상당|원~)/g;
// Only join a short, explicit qualification to a benefit statement. Adjacent
// products, navigation items and unrelated prices remain separate evidence.
const qualifier =
  /^(?:[※*]+)?(?:[\d.]+(?:만원|천원|원|개|장)(?:이상|초과|미만|이하)(?:구매시|결제시|주문시)?|(?:신규|유료|기존)?회원(?:만|전용))[.!]?$/;
function bodyLines(body: string) {
  const lines = body
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return lines.map((line, i) => {
    if (!/무료|할인|증정|적립|쿠폰|환급|혜택/.test(line)) return line;
    const prev = lines[i - 1],
      next = lines[i + 1];
    return [
      prev && qualifier.test(compact(prev)) ? prev : '',
      line,
      next && qualifier.test(compact(next)) ? next : '',
    ]
      .filter(Boolean)
      .join(' ');
  });
}
export function compareClaims(p: Page, claims: string[]): Match {
  checkPage(p);
  const areas = [
    ['대표 제목', ...p.h1],
    ['소제목', ...p.h2, ...p.h3],
    ['버튼', ...p.buttons],
    ['본문', ...bodyLines(p.bodyText)],
  ];
  const parts = areas.flatMap(([where, ...lines]) =>
    lines.filter(Boolean).map((raw) => ({ where, raw: raw.trim(), text: compact(raw) }))
  );
  const rows = claims.map((claim): MatchRow => {
    const query = compact(claim);
    const tokens = claim.toLowerCase().match(/[가-힣a-z]{2,}/g) || [];
    const prices = query.match(amount) || [];
    const hits = parts
      .map((item) => {
        const at = position(item.text, query);
        const direct = at >= 0;
        const matched = tokens.filter((t) => position(item.text, t) >= 0);
        const numeric = prices.filter((t) => position(item.text, t) >= 0);
        const offset = direct ? at : position(item.text, numeric[0] || matched[0] || '');
        return {
          ...item,
          direct,
          offset,
          rank: (direct ? 100 : 0) + matched.length * 3 + numeric.length * 2,
        };
      })
      .filter((h) => h.rank > 0)
      .sort((a, b) => b.rank - a.rank);
    const hit = hits[0];
    const guarded = hits.find(
      (h) =>
        h.direct &&
        ((h.text.match(condition) || []).some((t) => !query.includes(t)) ||
          (h.text.match(amount) || []).some((n) => position(query, n) < 0))
    );
    const best = guarded || hit;
    const status = !best ? 'missing' : best.direct && !guarded ? 'found' : 'review';
    const evidence = best ? excerpt(best.raw, best.offset) : '수집한 본문에서 관련 표현을 찾지 못했습니다.';
    const task =
      status === 'found'
        ? {
            owner: '마케터',
            edit: '‘' + claim + '’의 적용 기간과 대상이 현재도 유효한지 확인하세요.',
            check: '광고에서 연결한 주소로 들어가 실제 신청 조건을 대조하세요.',
          }
        : {
            owner: best ? '마케터' : '디자이너',
            edit: best
              ? '‘' + claim + '’ 옆에 실제 적용 대상·금액·예외를 명시하고 광고에도 같은 조건을 넣으세요.'
              : '‘' +
                claim +
                '’의 제공 여부를 확인한 뒤 유효하면 첫 제목 아래에 넣고, 제공하지 않으면 광고에서 빼세요.',
            check: '광고부터 신청·결제 직전까지 같은 조건이 유지되는지 확인하세요.',
          };
    return { claim, status, where: best?.where || '미확인', evidence, task };
  });
  const headline = trim(p.h1[0] || p.title, 60);
  const cta = trim(p.ctaButtons[0] || '', 30);
  const focus = rows.find((r) => r.status !== 'found') || rows[0];
  return {
    name: siteName(p),
    url: p.finalUrl,
    rows,
    score: rate(rows.filter((r) => r.status === 'found').length, rows.length),
    headline,
    cta,
    proposals: [
      '첫 제목 제안 · ' + (headline || '서비스명') + ' 이용 조건과 혜택 안내',
      '디자인 · ‘' + focus.claim + '’의 적용 조건을 확인한 뒤 첫 버튼 바로 위에 한 줄로 표시하세요.',
      '버튼 제안 · ' +
        (cta ? '‘' + cta + '’ 앞에 ' : '') +
        '‘혜택 조건 확인하기’를 배치하고 조건 영역으로 연결하세요.',
      '개발 · 광고 유입 주소의 추적값을 유지하고 조건 보기, 주 버튼 클릭, 실제 완료를 각각 구분해 기록하세요.',
      '검수 · 휴대폰에서 광고 링크로 진입한 뒤 완료 이벤트가 한 번만 발생하는지 확인하세요.',
    ],
  };
}
