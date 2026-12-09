import { NextRequest, NextResponse } from "next/server";
import { getDocument } from "@/lib/db";
import { estimateReadingMinutes, normalizeTitle } from "@/lib/wiki-utils";

function extractCleanExcerpt(content: string): string {
  const cleaned = content
    .replace(/^#(?:redirect|넘겨주기)\s+.+$/gim, "")
    .replace(/\[\[분류:[^\]]+\]\]/g, "")
    .replace(/^\[include\([^\n]+\)\]\s*$/gim, "")
    .replace(/\[include\([^)]*\)\]/gi, "")
    .replace(/\[(?:목차|tableofcontents|각주|footnote|clearfix|br)\]/gi, " ")
    .replace(/\[\*[^\]]*\]/g, "")
    .replace(/\{\{\{#![^\n]+\n?[\s\S]*?\}\}\}/g, " ")
    .replace(/\|\|[\s\S]*?\|\|/g, " ")
    .replace(/^={1,6}#?\s+(.+?)\s+#?={1,6}\s*$/gm, "$1. ")
    .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''|''|~~|--|__|\^\^|,,/g, "")
    .replace(/\{\{\{(?:[+-][1-5]|#[^\s]+)\s+([^}]+)\}\}\}/g, "$1")
    .replace(/\{\{\{|\}\}\}/g, "")
    .replace(/<math>([\s\S]*?)<\/math>/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= 210) return cleaned;
  return `${cleaned.slice(0, 210).trimEnd()}…`;
}

export function GET(req: NextRequest) {
  const rawTitle = req.nextUrl.searchParams.get("title") || "";
  const title = normalizeTitle(rawTitle);
  if (!title) {
    return NextResponse.json({ error: "문서 제목이 필요합니다." }, { status: 400 });
  }

  let doc = getDocument(title);
  if (!doc) {
    return NextResponse.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
  }

  let redirectedFrom: string | null = null;
  if (doc.redirect_target) {
    const targetDoc = getDocument(doc.redirect_target);
    if (targetDoc) {
      redirectedFrom = doc.title;
      doc = targetDoc;
    }
  }

  return NextResponse.json({
    title: doc.title,
    namespace: doc.namespace,
    revision: doc.revision,
    updatedAt: doc.updated_at,
    readingMinutes: estimateReadingMinutes(doc.content),
    redirectedFrom,
    excerpt: extractCleanExcerpt(doc.content) || "문서 본문 미리보기가 없습니다.",
  });
}
