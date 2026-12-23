import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getDocumentAcl,
  setDocumentAcl,
  type DocumentAclMap,
} from "@/lib/db";
import { normalizeTitle } from "@/lib/wiki-utils";

export function GET(req: NextRequest) {
  const title = normalizeTitle(req.nextUrl.searchParams.get("title") || "");
  if (!title) {
    return NextResponse.json({ error: "문서 제목이 필요합니다." }, { status: 400 });
  }
  return NextResponse.json({ title, acl: getDocumentAcl(title) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      rules?: Partial<DocumentAclMap>;
      updatedBy?: string;
    };
    const title = normalizeTitle(body.title || "");
    if (!title) {
      return NextResponse.json({ error: "문서 제목이 필요합니다." }, { status: 400 });
    }
    const currentUser = await getCurrentUser();
    const updatedBy = currentUser?.username || body.updatedBy || "관리자";
    const acl = setDocumentAcl(title, body.rules || {}, updatedBy);
    return NextResponse.json({ title, acl });
  } catch (err) {
    const message = err instanceof Error ? err.message : "ACL 저장 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
