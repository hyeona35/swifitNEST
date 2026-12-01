import { NextRequest, NextResponse } from "next/server";
import { renderWikiDocument } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      content?: string;
    };
    const title = (body.title || "미리보기").trim() || "미리보기";
    const content = typeof body.content === "string" ? body.content : "";

    const rendered = renderWikiDocument(title, content, { showSectionEdit: false });
    return NextResponse.json({
      html: rendered.html,
      categories: rendered.categories,
      headings: rendered.headings,
      redirect: rendered.redirect,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "미리보기 렌더링 실패";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
