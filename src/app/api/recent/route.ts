import { NextRequest, NextResponse } from "next/server";
import { getRecentChanges } from "@/lib/db";

export async function GET(req: NextRequest) {
  const limitParam = Number(req.nextUrl.searchParams.get("limit") || "20");
  const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, limitParam)) : 20;
  return NextResponse.json({ changes: getRecentChanges(limit) });
}
