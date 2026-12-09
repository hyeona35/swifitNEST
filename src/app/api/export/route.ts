import { NextRequest, NextResponse } from "next/server";
import { exportAllDocuments, getDocument } from "@/lib/db";
import { WIKI_NAME } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title");
  const format = req.nextUrl.searchParams.get("format") || "json";

  if (title && format === "namumark") {
    const doc = getDocument(title);
    if (!doc) {
      return NextResponse.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
    }
    const safeName = encodeURIComponent(`${doc.title}.namu.txt`);
    return new NextResponse(doc.content, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${safeName}`,
      },
    });
  }

  const documents = exportAllDocuments();
  const payload = {
    wiki: WIKI_NAME,
    exportedAt: new Date().toISOString(),
    documentCount: documents.length,
    documents,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="swifitnest-backup-${stamp}.json"`,
    },
  });
}
