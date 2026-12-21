"use client";
import {useState} from 'react';
import ShareButton from './ShareButton';
import type {MarketingReport} from '@/lib/reportSchema';
import BrandHeader from '@/components/BrandHeader';
import DownloadReportButton from '@/components/DownloadReportButton';
import ContentProtection from '@/components/ContentProtection';
import type {FollowUpAccess} from '@/components/report/ReportFollowUp';
import ReportLayout from '@/components/report/ReportLayout';
export default function SharedReportView({report,shareId,followUpAccess,canSave=false,privateReport=false,canDeepDive=false,clinicWebAllowed=false}:{report:MarketingReport;shareId:string;followUpAccess?:FollowUpAccess;canSave?:boolean;privateReport?:boolean;canDeepDive?:boolean;clinicWebAllowed?:boolean}) {
  const [viewReport,setViewReport]=useState(report);
  return <main className="report-page"><ContentProtection/><BrandHeader lockHome/><div className="jm-container report-page-content"><ReportLayout report={viewReport} interactive={privateReport||!!followUpAccess} followUpAccess={followUpAccess} allowAiBrief={canSave||privateReport} canDeepDive={canDeepDive} searchEvidenceAllowed={canSave||privateReport} clinicWebAllowed={clinicWebAllowed} actions={<><DownloadReportButton targetId="report-area" report={viewReport} direct recordActivity={canSave||privateReport}/>{canSave&&<ShareButton report={viewReport} privateReportId={privateReport?shareId:undefined} onShareCreated={privateReport?undefined:setViewReport}/>}</>}/></div><footer className="report-footer">© {new Date().getFullYear()} 진짜마케팅 · 마케팅스캐너</footer></main>;
}
