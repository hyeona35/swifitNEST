import { NextRequest, NextResponse } from "next/server";
import {
  acceptEditRequest,
  getEditRequestById,
  rejectEditRequest,
} from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) {
    return NextResponse.json({ error: "유효하지 않은 편집 요청 ID입니다." }, { status: 400 });
  }
  const reqObj = getEditRequestById(numId);
  if (!reqObj) {
    return NextResponse.json({ error: "편집 요청을 찾을 수 없습니다." }, { status: 404 });
  }
  return NextResponse.json({ editRequest: reqObj });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "유효하지 않은 편집 요청 ID입니다." }, { status: 400 });
    }
    const body = (await req.json()) as {
      action?: "accept" | "reject";
      reviewer?: string;
      reviewComment?: string;
    };
    if (body.action === "accept") {
      const result = acceptEditRequest({
        id: numId,
        reviewer: body.reviewer,
        reviewComment: body.reviewComment,
      });
      return NextResponse.json(result);
    }
    if (body.action === "reject") {
      const request = rejectEditRequest({
        id: numId,
        reviewer: body.reviewer,
        reviewComment: body.reviewComment,
      });
      return NextResponse.json({ request });
    }
    return NextResponse.json({ error: "유효한 action(accept/reject)이 필요합니다." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "편집 요청 처리 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
