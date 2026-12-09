import { NextRequest, NextResponse } from "next/server";
import { setDocumentLock } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      locked?: boolean;
      reason?: string | null;
    };
    if (!body.title || typeof body.locked !== "boolean") {
      return NextResponse.json({ error: "문서 제목과 보호 상태가 필요합니다." }, { status: 400 });
    }
    const doc = setDocumentLock(body.title, body.locked, body.reason);
    return NextResponse.json({ document: doc });
  } catch (err) {
    const message = err instanceof Error ? err.message : "문서 보호 설정 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
