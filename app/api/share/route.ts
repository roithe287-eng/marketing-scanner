import {requirePrincipal} from '@/lib/saas/auth';
import {canShareReports} from '@/lib/saas/types';
import {readJson,privateJson,failure,AccessError} from '@/lib/security/request';
import { NextRequest, NextResponse } from "next/server";
import {
  saveSharedReport,
  privateShareSource,
  isShareStoreAvailable,
  getSharedReport,
  updateSharedReportCompetitor,
} from "@/lib/shareStore";

import { MarketingReportSchema } from "@/lib/reportSchema";
import { captureActivity, targetHost } from '@/lib/saas/activity';

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    await requirePrincipal(req);
    return privateJson({message:'이 기능은 종료되었습니다.'},410);
  } catch(error){return failure(error);}
}

export async function POST(req: NextRequest) {
  try {
    const principal=await requirePrincipal(req,true);
    if(!canShareReports(principal))throw new AccessError(403,'이 이용권에는 외부 공유 링크 발급이 포함되지 않습니다.');
    if (!isShareStoreAvailable()) {
      return NextResponse.json(
        {
          message:
            "보고서 저장을 일시적으로 사용할 수 없습니다.",
        },
        { status: 503 }
      );
    }

    const body = await readJson(req,2_000_000);
    let report;
    if (body && Object.hasOwn(body,'privateReportId')) {
      if (typeof body.privateReportId !== 'string' || Object.keys(body).length !== 1)
        throw new AccessError(400,'보관한 보고서 하나를 선택해 주세요.');
      // Read the author's real snapshot server-side. The private ID stays private
      // and saveSharedReport carries the original deadline over to the new link.
      report = await privateShareSource(body.privateReportId, principal);
      if (!report) throw new AccessError(410,'보관 기한이 지났거나 공유할 수 없는 결과입니다.');
    } else {
      const parsed = MarketingReportSchema.safeParse(body?.report);
      if (!parsed.success) throw new AccessError(400,'분석 결과 형식이 올바르지 않습니다.');
      report = parsed.data;
    }

    const id = await saveSharedReport(report,principal);
    if (!id) {
      return NextResponse.json(
        { message: "공유 링크 생성에 실패했습니다." },
        { status: 500 }
      );
    }

    const saved=await getSharedReport(id,principal);
    if(!saved?.sharedRetention)throw new AccessError(410,'보고서 보관 기간이 만료되었습니다. 다시 진단해 주세요.');
    if(principal.kind==='account')await captureActivity(principal.account.id,'share_created',req.headers,{reportId:id,target:targetHost(report.url),expiresAt:saved.sharedRetention.expiresAt},id);
    return privateJson({id,createdAt:saved.sharedRetention.createdAt,expiresAt:saved.sharedRetention.expiresAt});
  } catch (error: any) {
    return failure(error);
  }
}

/**
 * v43: PATCH — 이미 공유된 ID에 경쟁사 분석 데이터만 사후 업데이트
 *
 * 사용자가 경쟁사 분석 완료 전에 공유 버튼을 눌렀을 때
 * page.tsx 에서 자동으로 호출하여 누락된 경쟁사 데이터를 채워줌
 */
export async function PATCH(req: NextRequest) {
  try {
    const principal=await requirePrincipal(req,true);
    if(!canShareReports(principal))throw new AccessError(403,'이 이용권에는 외부 공유 링크 발급이 포함되지 않습니다.');
    if (!isShareStoreAvailable()) {
      return NextResponse.json(
        { message: "공유 기능을 사용할 수 없습니다." },
        { status: 503 }
      );
    }

    const body = await readJson(req,2_000_000);
    const { id, competitorAnalysis } = body || {};

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { message: "공유 ID가 필요합니다." },
        { status: 400 }
      );
    }

    if (!competitorAnalysis || typeof competitorAnalysis !== "object") {
      return NextResponse.json(
        { message: "경쟁사 분석 데이터가 필요합니다." },
        { status: 400 }
      );
    }

    const checked = MarketingReportSchema.shape.competitorAnalysis.safeParse(competitorAnalysis);
    if (!checked.success) return NextResponse.json({message:"경쟁사 결과 형식이 올바르지 않습니다."},{status:400});
    const existing = await getSharedReport(id,principal);
    if (!existing) {
      return NextResponse.json(
        { message: "해당 공유 링크를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const ok = await updateSharedReportCompetitor(id, checked.data,principal);
    if (!ok) {
      return NextResponse.json(
        { message: "업데이트에 실패했습니다." },
        { status: 500 }
      );
    }

    if(principal.kind==='account')await captureActivity(principal.account.id,'share_updated',req.headers,{reportId:id,target:targetHost(existing.url)});
    return privateJson({ ok: true });
  } catch (error: any) {
    return failure(error);
  }
}
