import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkDocumentAcl, createEditRequest, getEditRequests } from "@/lib/db";

export function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title") || undefined;
  const statusParam = req.nextUrl.searchParams.get("status") || "all";
  const status =
    statusParam === "open" || statusParam === "accepted" || statusParam === "rejected"
      ? statusParam
      : "all";
  return NextResponse.json({
    editRequests: getEditRequests({ documentTitle: title, status, limit: 60 }),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      documentTitle?: string;
      proposedContent?: string;
      summary?: string;
      author?: string;
    };
    const currentUser = await getCurrentUser();
    const aclCheck = checkDocumentAcl(body.documentTitle || "", "edit_request", currentUser);
    if (!aclCheck.allowed) {
      return NextResponse.json({ error: aclCheck.reason }, { status: 403 });
    }
    const created = createEditRequest({
      documentTitle: body.documentTitle || "",
      proposedContent: body.proposedContent || "",
      summary: body.summary,
      author: body.author || currentUser?.username,
    });
    return NextResponse.json({ editRequest: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "편집 요청 생성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
