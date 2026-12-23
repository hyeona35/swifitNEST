import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  checkDocumentAcl,
  deleteDocument,
  getAllDocuments,
  getDocument,
  saveDocument,
} from "@/lib/db";
import { replaceSection } from "@/lib/namumark";
import { normalizeTitle } from "@/lib/wiki-utils";

export async function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title");
  if (title) {
    const doc = getDocument(title);
    if (!doc) {
      return NextResponse.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json({ document: doc });
  }
  const ns = req.nextUrl.searchParams.get("namespace") || undefined;
  return NextResponse.json({ documents: getAllDocuments(ns) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      content?: string;
      summary?: string;
      author?: string;
      baseRevision?: number | null;
      section?: number | null;
    };

    const title = normalizeTitle(body.title || "");
    if (!title) {
      return NextResponse.json({ error: "문서 제목을 입력해 주세요." }, { status: 400 });
    }
    if (typeof body.content !== "string") {
      return NextResponse.json({ error: "문서 본문이 올바르지 않습니다." }, { status: 400 });
    }

    const currentUser = await getCurrentUser();
    const aclCheck = checkDocumentAcl(title, "edit", currentUser);
    if (!aclCheck.allowed) {
      return NextResponse.json({ error: aclCheck.reason }, { status: 403 });
    }

    let finalContent = body.content;
    if (body.section && body.section > 0) {
      const existing = getDocument(title);
      if (existing) {
        finalContent = replaceSection(existing.content, body.section, body.content);
      }
    }

    const saved = saveDocument({
      title,
      content: finalContent,
      summary: body.summary,
      author: body.author || currentUser?.username,
      baseRevision: body.baseRevision,
      bypassLock: currentUser?.role === "admin",
    });

    return NextResponse.json({ document: saved }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "문서 저장 중 오류가 발생했습니다.";
    const status = message.includes("편집 보호") ? 403 : message.includes("편집 충돌") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      title?: string;
      author?: string;
      summary?: string;
    };
    const title = normalizeTitle(body.title || req.nextUrl.searchParams.get("title") || "");
    if (!title) {
      return NextResponse.json({ error: "삭제할 문서 제목이 필요합니다." }, { status: 400 });
    }
    const currentUser = await getCurrentUser();
    const aclCheck = checkDocumentAcl(title, "delete", currentUser);
    if (!aclCheck.allowed) {
      return NextResponse.json({ error: aclCheck.reason }, { status: 403 });
    }
    const deleted = deleteDocument(title, body.author || currentUser?.username, body.summary);
    if (!deleted) {
      return NextResponse.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json({ document: deleted });
  } catch (err) {
    const message = err instanceof Error ? err.message : "문서 삭제 중 오류가 발생했습니다.";
    const status = message.includes("편집 보호") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
