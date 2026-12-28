import type { Metadata } from "next";
import {getSiteUrl} from "../lib/siteConfig";
import "./globals.css";
import "./access.css";
import "./visual-theme.css";
import "./diagnosis-graphics.css";
import "./landing-preview.css";
import "./pricing.css";
import "./report-layout-refinements.css";
import "./report-workflow.css";
import "./report-guidebook.css";
import "./report-reading.css";
import "./report-usability.css";
import "./report-visual-summary.css";
import "./report-semantic-cards.css";
import "./report-compact-grid.css";
import "./report-workspace.css";
import "./report-sectors.css";
import "./report-service-strategy.css";
import "./report-platforms.css";
import "./report-color-balance.css";
import "./report-plain-language.css";
import "./landing-gate.css";
import "./landing-activity.css";
import "./report-diagrams.css";
import "./report-opening-radar.css";
import "./report-typography.css";
import "./report-medical.css";
import "./clinic-place.css";
import "./local-place.css";
import "./answer-content.css";
import "./reading-disclosure.css";
import "./landing-industries.css";
import "./report-emphasis.css";
import "./report-number-alignment.css";
import "./report-refinement.css";
import "./report-result-visuals.css";
import "./report-chart-layout.css";
import "./report-reading-layout.css";
import "./report-citation.css";
import "./disclosure-layout.css";
import "./report-section-layout.css";
import "./report-issue-reading.css";
import "./local-priority.css";
import "./report-detail-reading.css";
import "./report-current-reading.css";
import "./report-reader-controls.css";
import "./report-reading-surfaces.css";
import "./report-reader-fields.css";
import "./report-interface.css";
import "./report-reflow.css";
import "./report-reader.css";
import "./report-sources.css";
import "./report-desktop.css";
import "./scanner-brief.css";
import "./report-studio.css";
import "./report-expanded.css";
import "./report-task-brief.css";
import "./report-sector-live.css";
import "./report-action-cards.css";
import "./report-company.css";
import "./landing-home.css";
import "./scanner-results.css";
import "./report-reading-focus.css";
import "./report-detail-polish.css";
import "./report-alignment.css";

export const metadata: Metadata = {
  title: "마케팅스캐너 | URL 하나로 확인하는 우리 사이트의 마케팅 약점",
  description:
    "진짜마케팅의 웹사이트 마케팅 진단 서비스. 승인된 계정으로 URL을 진단하면 첫 화면, CTA, 카피, 신뢰 요소, 광고 랜딩 적합도까지 AI가 자동으로 분석합니다.",
  icons: {
    shortcut: `${getSiteUrl()}/favicon.ico`,
    icon: [{url:`${getSiteUrl()}/favicon.png`,type:"image/png",sizes:"48x48"}],
    apple: [{url:`${getSiteUrl()}/apple-touch-icon.png`,type:"image/png",sizes:"180x180"}],
  },
  openGraph: {
    title: "마케팅스캐너 | 진짜마케팅",
    description: "URL 하나로 확인하는 우리 사이트의 마케팅 약점",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <link rel="preload" href="/fonts/pretendard/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
