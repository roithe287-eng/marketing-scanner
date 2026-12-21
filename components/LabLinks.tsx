import { tools, labIds } from '@/lib/lab';
import ScannerIcon from './report/ScannerIcon';
import './lab-links.css';

export default function LabLinks({
  title = '궁금한 것부터 골라 보세요',
  run = false,
}: {
  title?: string;
  run?: boolean;
}) {
  return (
    <section className="ml-links" aria-label="마케팅 진단 도구">
      <h2>{title}</h2>
      <div>
        {labIds.map((id) => (
          <a key={id} href={run ? '/lab#' + id + '/run' : '/sample#case-' + (id === 'compare' ? 'clinic' : 'beauty') + '/' + id}>
            <ScannerIcon name={tools[id].icon} size={23} />
            <b>{tools[id].name}</b>
            <span>{tools[id].short}</span>
          </a>
        ))}
      </div>
      <nav className="ml-more" aria-label="도구 바로가기">
        <a href="/sample#tool-recall/run">무료 5초 테스트 만들기</a>
        <a href="/lab/industry">
          업종별 공개 리포트 <ScannerIcon name="arrow" size={15} />
        </a>
      </nav>
    </section>
  );
}
