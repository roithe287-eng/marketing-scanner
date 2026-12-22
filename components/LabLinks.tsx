import { tools, labIds } from '@/lib/lab';
import ScannerIcon from './report/ScannerIcon';
import './lab-links.css';

const homeDetails = {
  compare: '최대 3개 사이트',
  recall: '첫인상 기억률',
  match: '소재와 랜딩 대조',
  health: '수정 전후 변화',
  bench: '동종 업계와 비교',
} as const;

export default function LabLinks({
  title = '궁금한 것부터 골라 보세요',
  run = false,
  home = false,
}: {
  title?: string;
  run?: boolean;
  home?: boolean;
}) {
  const shortcuts = (
    <nav className="ml-more" aria-label="도구 바로가기">
      <a href="/sample#tool-recall/run">{home ? '무료 5초 테스트' : '무료 5초 테스트 만들기'}</a>
      <a href="/lab/industry">
        업종별 공개 리포트 <ScannerIcon name="arrow" size={15} />
      </a>
    </nav>
  );
  return (
    <section className={home ? 'home-tools' : 'ml-links'} aria-label="마케팅 진단 도구">
      <h2>{home ? <a href="/sample#case-food/report">진단 맛보기 <ScannerIcon name="arrow" size={20} /></a> : title}</h2>
      {home && shortcuts}
      <div>
        {labIds.map((id) => (
          <a key={id} href={!home && run ? '/lab#' + id + '/run' : '/sample#case-' + (id === 'compare' ? 'clinic' : 'beauty') + '/' + id}>
            <ScannerIcon name={tools[id].icon} size={23} />
            <b>{tools[id].name}</b>
            <span>{home ? homeDetails[id] : tools[id].short}</span>
          </a>
        ))}
      </div>
      {!home && shortcuts}
    </section>
  );
}
