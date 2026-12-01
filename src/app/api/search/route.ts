import { NextRequest, NextResponse } from "next/server";
import { searchDocuments } from "@/lib/db";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || "10");
  const limit = Number.isFinite(limitParam) ? Math.min(50, Math.max(1, limitParam)) : 10;

  if (!q) {
    return NextResponse.json({ results: [] });
  }
  const results = searchDocuments(q, limit);
  return NextResponse.json({ results });
}
