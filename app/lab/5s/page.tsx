import ScannerFrame from '@/components/report/ScannerFrame';
import { Participant } from '../Recall';
import '../lab.css';

export const metadata = { title: '5초 첫인상 테스트 | 마케팅스캐너', robots: { index: false, follow: false } };
export default function Page() {
  return (
    <ScannerFrame>
      <Participant />
    </ScannerFrame>
  );
}
