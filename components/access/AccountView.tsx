"use client";
import LabLinks from '@/components/LabLinks';
import { useAccess, type AccessState } from "./useAccess";
import AccessBar from "./AccessBar";
import ReportArchive from './ReportArchive';
import { accountPlan, MULTIPLIER } from '@/lib/saas/types';
export default function AccountView() {
  const { access } = useAccess(true);
  return <AccountContent access={access} />;
}

export function AccountContent({access}: {access: AccessState}) {
  if (access.kind === "loading")
    return <p role="status">이용 정보를 확인하고 있습니다…</p>;
  if (access.kind === "guest" || access.kind === "error")
    return (
      <div className="access-notice">
        <p>{access.message || "승인된 계정으로 로그인해 주세요."}</p>
        <a className="jm-button" href="/login">
          로그인
        </a>
        <a href="/inquiry">이용 문의</a>
      </div>
    );
  const account = access.account;
  const plan=accountPlan(account);
  const single=plan!=='monthly';
  const monthlyCustomer = !single && account?.role === 'customer';
  const used=access.usage?.analyze||0;
  return (
    <>
      <AccessBar access={access} />
      {!single && <LabLinks title="내 진단 도구" run/>}
      <div className="access-account-head">
        <h2>
          {account ? `${account.name}님의 이용 현황` : "등록 네트워크 이용 중"}
        </h2>
        {(!single||!used)&&<a href="/" className="jm-button">
          새 진단 시작
        </a>}
      </div>
      {account ? (
        <>
          {monthlyCustomer && <div className="access-monthly-status">
            <strong>{account.internalReview?'월 검증 한도':'월 이용권'}</strong>
            <span data-paid={account.paid === true}>{account.paid === true ? '유료 결제 확인' : account.internalReview ? '본사 검증용 · 실결제 없음' : '결제 확인 정보 없음'}</span>
            <span>{account.features.reports ? '보관·공유 가능' : '보관·공유 미승인'}</span>
          </div>}
          {account.internalReview&&<p className="access-muted">검증용 한도에서만 횟수가 차감됩니다. 고객 이용 통계와 공개 진단 건수에는 포함되지 않습니다.</p>}
          <p className="access-muted">
            이용 종료:{" "}
            {account.role==='admin'?'관리자 · 기간 제한 없음':new Date(account.expiresAt).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
            })}{" "}
            · {single?(plan==='single-pdf'?'1회 진단권 (PDF 포함)':'1회 진단권 (PDF 미포함)'):'월 사용량은 매월 1일 한국시간 오전 9시(UTC 00:00)에 초기화됩니다.'}
          </p>
          {single?<div className="access-usage"><article><h3>사이트 진단</h3><p><strong>{used}</strong><span> / 1회</span></p><span>{used?'사용 완료':'1회 이용 가능'}</span></article></div>:<div className="access-usage">
            {([
              {
                key: "analyze",
                label: "사이트 진단",
                enabled: true,
              },
              {
                key: "competitor",
                label: "경쟁사 비교",
                enabled: account.features.competitor,
              },
              {
                key: "deepdive",
                label: "경쟁사 상세 분석",
                enabled: account.features.deepdive,
              },
            ] as const).map((row) => {
              const count = access.usage?.[row.key] ?? 0;
              const cap = row.enabled ? account.monthlyLimit * MULTIPLIER[row.key] : 0;
              const showBalance = monthlyCustomer && row.enabled;
              return (
                <article key={row.key}>
                  <h3>{row.label}</h3>
                  <p>
                    <strong>{monthlyCustomer && !access.usage ? '—' : count}</strong>
                    <span>
                      {" "}
                      / {account.role==='admin'?'제한 없음':cap+'회'}
                    </span>
                  </p>
                  {showBalance ? <span className="access-remaining">
                    {access.usage ? `남은 횟수 ${Math.max(0, cap-count)}회` : '사용량 확인 필요'}
                  </span> : <span>{row.enabled ? "이번 달 사용량" : "현재 미승인"}</span>}
                </article>
              );
            })}
          </div>}
          <p className="access-muted">
            {single?'종합 진단이 완료되면 1회를 사용합니다. 사용 횟수는 다음 달에도 그대로 유지됩니다.':'요청이 시작되면 1회가 차감됩니다. 서버에서 실패가 확인되면 복원되며, 연결 중단·시간 초과로 확인하지 못한 요청은 차감될 수 있습니다.'}
          </p>
        </>
      ) : (
        <p className="access-muted">
          등록된 네트워크에서는 로그인 없이 진단·PDF·결과 보관을 이용할 수 있습니다.
          보관함은 같은 네트워크에서 공동으로 사용합니다. 개인 계정에 이용 기록을 남기려면 로그인해 주세요.
        </p>
      )}
      {plan!=='single'&&<section className="access-reports">
        <h2>보관한 진단 결과</h2>
        <p>
          {monthlyCustomer && !account.features.reports
            ? '현재 이용권에서는 보고서 보관과 공유를 이용할 수 없습니다.'
            : single?'완료된 결과는 내 계정에서 최대 7일간 보관합니다. 이용 기간 중에는 보관함에서 PDF를 다시 받을 수 있습니다.':'비교용 보관 결과와 공유 보고서를 최대 7일간 열람할 수 있습니다. 비교용 보관은 외부 공유 링크를 만들지 않습니다.'}
        </p>
        {(!monthlyCustomer || account.features.reports) && <ReportArchive reports={access.reports??[]} single={single}/>}
      </section>}
    </>
  );
}
