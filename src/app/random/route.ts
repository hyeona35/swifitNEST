import { NextRequest, NextResponse } from "next/server";
import { getRandomDocumentTitle } from "@/lib/db";
import { wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  const title = getRandomDocumentTitle();
  const targetUrl = new URL(wikiHref(title), req.url);
  return NextResponse.redirect(targetUrl);
}
