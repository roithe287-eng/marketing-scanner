import ScannerFrame from '@/components/report/ScannerFrame';
import Lab from './Lab';
import './lab.css';

export const metadata = {
  title: '마케팅 진단 도구 | 마케팅스캐너',
  description:
    '경쟁사 비교, 5초 첫인상 테스트, 광고 일치도, 마케팅 건강검진과 업종 벤치마크를 한곳에서 확인하세요.',
};
export default function Page() {
  return (
    <ScannerFrame>
      <Lab />
    </ScannerFrame>
  );
}
