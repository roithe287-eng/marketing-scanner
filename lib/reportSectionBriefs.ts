import {briefingQuestions,briefingSummary} from './naverBriefingReview';
import {groupIssues} from './issueReading';
import type {MarketingReport} from './reportSchema';
import type {ReportInsights} from './reportInsights';
import {buildPageEdits} from './reportExecution';
import type {SourceLibrary} from './reportContent';
import {editingPlatform} from './siteGuidebook';
import {readinessItems} from './reportVisuals';
import {reportGoal} from './reportGoal';

/** A section's opening line uses the same snapshot and denominators as its detailed view. */
export function buildSectionBriefs(report: MarketingReport, data: ReportInsights, sources: SourceLibrary): Record<string,string> {
  const {obs, reviewSummary, tasks} = data;
  const naver = report.naverOptimization;
  const official = report.officialSeoAudit;
  const audit = report.siteDiagnostics;
  const review = report.evidenceReview;
  const answers = report.answerContentPlan;
  const ready = readinessItems(report.discoverability);
  const edits = buildPageEdits(report).filter(item => item.after);
  const schedule = report.priorityRoadmap;
  const checks = report.checklist || [];
  const issueCount=groupIssues(report.criticalIssues).length;
  const briefing=briefingQuestions(report),observation=briefingSummary(report);
  const firstGap = data.gaps[0];
  const goal=reportGoal(report.sitePurpose);
  return {
    'overview-main': sources.groups.length?`수집한 원문 ${sources.groups.length}개 · 페이지 내용과 주요 문구`:'홈페이지 내용과 원문 수집 범위',
    'overview-sector':'이용 대상과 조건, 업종별 확인 사항',
    'geo-naver-briefing':observation
      ? '브랜드 언급 '+observation.mention+' · 자사 홈페이지 인용 '+observation.citation
      : '언급·인용 미측정'+(briefing.some(q=>q.anchor)?' · 홈페이지 분석 질문 '+briefing.length+'개':''),
    'geo-logistics-briefing':'고객 질문별 답변과 네이버 게시 방법',
    'overview-services':'고객이 단계별로 묻는 질문과 답변 근거',
    'overview-questions': answers?.questions.length
      ? `${answers.mode==='ai-assisted'?'추천 질문':'질문 가이드'} ${answers.questions.length}개 · 원문으로 답할 수 있는지 확인하세요.`
      : '고객 질문과 페이지에서 확인할 답변',
    'overview-observations': review
      ? review.assessed?`판정한 HTML 항목 ${review.assessed}개 중 ${review.passed}개가 기준을 충족했습니다. 미확인 ${review.unknown}개는 별도입니다.`
        : `판정 가능한 HTML 항목이 없습니다. 직접 확인할 항목은 ${review.unknown}개입니다.`
      : '페이지 진단을 방문부터 문의·구매까지의 흐름에 맞춰 확인하세요.',
    'geo-noncommerce-briefing':'홈페이지 답변 작성과 게시 후 검색 노출 점검',
    'geo-observations': !obs
      ? (report.llmCitationTest ? '이전 형식의 AI 관측 기록입니다. 현재 기준의 인용률은 계산할 수 없습니다.' : '저장된 AI 답변 관측이 없습니다.')
      : [
          obs.mentionTotal ? `언급 판정 ${obs.mentionTotal}건 중 브랜드 언급 ${obs.mentionCount}건` : '브랜드 언급 판정 전',
          obs.sourceTotal ? `출처 판정 ${obs.sourceTotal}건 중 자사 인용 ${obs.sourceCount}건` : '출처 판정 전',
        ].join(' · '),
    'geo-questions': data.questions.length
      ? `관측 질문 ${data.questions.length}개 · 질문별로 답을 보강할 페이지`
      : '질문과 페이지를 연결할 관측 기록이 없습니다.',
    'geo-brand': reviewSummary.verified
      ? data.reviews.length?`브랜드를 언급하고 외부 출처만 연결한 답변 ${data.reviews.length}건`:'출처 확인 완료 · 브랜드 언급과 외부 출처 대조 기준'
      : '브랜드 표현을 대조할 수 있는 출처 확인 기록이 없습니다.',
    'geo-sources': reviewSummary.verified
      ? `출처 주소 ${data.eligibleSources.length}개 · 질문별 인용 페이지`
      : '인용 출처를 분류할 수 있는 답변 기록이 없습니다.',
    'geo-readiness': ready.length
      ? `준비도 점검 ${ready.length}개 · 본문과 출처, 답변 위치`
      : '우리 페이지가 질문에 답할 내용과 근거를 갖추었는지 확인하세요.',
    'search-platforms': `${editingPlatform(report).label} · 공통 설정과 페이지별 수정 방법`,
    'search-edits': edits.length ? `문구 적용안 ${edits.length}개 · 원문과 수정안 비교` : '저장된 수정 제안이 없습니다. 수집된 원문과 적용 위치를 확인하세요.',
    'search-sources': report.pageEvidence || sources.groups.length || sources.links.length
      ? `원문 ${sources.groups.length}개 · 연결 주소 ${sources.links.length}개`
      : '이 보고서에서 확인할 수 있는 원문·링크 기록이 없습니다.',
    'search-keywords': firstGap ? `제목·설명에서 먼저 검토할 표현 · ${firstGap.keyword}` : '본문의 단어 빈도와 제목·설명에 실제로 쓰인 표현을 대조하세요.',
    'search-intents':'기획용 검색어와 연결할 페이지를 짝지었습니다. 검색량과 순위는 별도로 확인하고, 문구 초안은 실제 안내와 대조하세요.',
    'search-naver': naver?.mode === 'diagnosis'
      ? `네이버 점검 ${naver.checks.length}개 중 조치 필요 ${naver.checks.filter(c=>c.status==='action').length}개`
      : '현재 기준으로 저장된 네이버 점검 기록이 없습니다.',
    'search-official': official?.mode === 'diagnosis'
      ? `공식 검색 기준 ${official.checks.length}개 중 보완 필요 ${official.checks.filter(c=>c.status==='action').length}개`
      : '현재 기준의 공통 검색 점검 기록이 없습니다.',
    'search-technical': audit
      ? `수집한 페이지 ${audit.pages.length}개 · 기술 점검 결과 ${audit.findings.length}개`
      : '수집된 페이지·기술 점검 기록이 없습니다.',
    'search-scope': report.analysisWarnings?.length
      ? `수집 제한 ${report.analysisWarnings.length}건 · 결과에 미치는 영향과 확인 방법`
      : '수집한 정보와 실제 화면·광고 계정에서 확인할 항목',
    'search-checklist': `전체 ${checks.length}개 중 보완·검토 ${checks.filter(c=>['fail','warning','review'].includes(c.status)).length}개`,
    'competition-map': data.competitorCount?`비교 후보 ${data.competitorCount}곳 · 대상 고객과 선정 근거`:'후보 검색과 페이지 수집이 어디까지 진행됐는지 확인하세요.',
    'competition-messages': data.competitorCount
      ? '제목과 설명을 모두 확인한 후보의 가격·혜택·상담 문구' : '자사 메시지와 비교할 후보 페이지 기록이 없습니다.',
    'competition-pages': `후보 ${data.competitorCount}곳 중 ${data.metadataCount}곳에서 제목, 설명, 대표 제목, 버튼 중 하나 이상을 확인했습니다.`,
    'competition-benchmark': '업종 표본의 수집 시점과 평가 기준을 확인한 뒤 자사와 비교하세요.',
    'actions-board': tasks.length
      ? `작업 ${tasks.length}개 · 직접 수정, 담당자 전달, 추가 확인` : '저장된 진단에서 분류된 보완 과제가 없습니다.',
    'actions-acquisition':'채널별 소재, 운영 방법과 실제 결과를 비교할 지표',
    'actions-conversion':goal?`‘${goal.label}’까지의 단계와 집계 기준을 확인하세요. 측정 이름은 예시이며, 필요한 운영 데이터를 함께 확인할 수 있습니다.`:'클릭, 접수, 유효 상담을 어떻게 구분해 기록할지 확인하세요.',
    'actions-guide': `검색 수집부터 ${goal?`‘${goal.label}’`:'문의·구매'}까지 점검할 순서`,
    'actions-issues': issueCount ? `핵심 이슈 ${issueCount}개를 변경 전, 변경 후, 기대효과 순으로 확인하세요.` : '저장된 핵심 이슈가 없습니다.',
    'actions-copy': '제목의 약속과 버튼을 누른 뒤의 화면 대조',
    'actions-schedule': schedule.immediately.length+schedule.thisWeek.length+schedule.thisMonth.length
      ? '즉시, 이번 주, 이번 달에 진행할 작업과 적용 순서'
      : '시점별 배정 없음 · 저장한 빠른 개선 작업 확인',
    'actions-kpi': `${goal?`‘${goal.label}’`:'문의·구매'} 목표에 필요한 방문 수와 광고 예산 계산`,
    'actions-geo': data.questions.length
      ? `관측 질문 ${data.questions.length}개 · 수정할 페이지와 재확인할 질문`
      : '자사 페이지에 질문·답변·근거를 준비하고 같은 질문으로 다시 확인하세요.',
  };
}
