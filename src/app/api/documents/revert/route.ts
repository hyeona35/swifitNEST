import { NextRequest, NextResponse } from "next/server";
import { revertDocument } from "@/lib/db";
import { normalizeTitle } from "@/lib/wiki-utils";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      revision?: number;
      author?: string;
      summary?: string;
    };
    const title = normalizeTitle(body.title || "");
    const revision = Number(body.revision);

    if (!title || !Number.isInteger(revision) || revision < 1) {
      return NextResponse.json({ error: "유효한 문서 제목과 리비전 번호가 필요합니다." }, { status: 400 });
    }

    const doc = revertDocument(title, revision, body.author, body.summary);
    return NextResponse.json({ document: doc });
  } catch (err) {
    const message = err instanceof Error ? err.message : "되돌리기 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
