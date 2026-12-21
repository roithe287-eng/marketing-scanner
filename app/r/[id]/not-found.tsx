import AccessShell from "@/components/access/AccessShell";

// Keep missing, private and expired reports indistinguishable to recipients.
export default function ReportUnavailable() {
  return (
    <AccessShell
      eyebrow="보고서 열람 안내"
      title="보고서를 열 수 없습니다"
      description="주소가 잘못됐거나 열람 기간이 끝났을 수 있습니다. 비공개 결과는 보관한 계정으로만 열 수 있습니다."
    >
      <div className="access-notice break-keep">
        <p>
          <strong>직접 진단하셨나요?</strong><br />
          진단할 때 사용한 계정으로 로그인한 뒤 보관함에서 결과를 확인하세요.
        </p>
        <a className="jm-button" href="/account">내 보관함 열기</a>
      </div>
      <p className="access-intro">
        <strong>링크를 받으셨나요?</strong><br />
        보낸 분에게 유효한 공유 링크를 요청하세요. 보관함 주소만으로는 다른 사람의 결과를 볼 수 없습니다.
      </p>
    </AccessShell>
  );
}
