import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkDocumentAcl, moveDocument } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      fromTitle?: string;
      toTitle?: string;
      author?: string;
      summary?: string;
      leaveRedirect?: boolean;
    };

    const currentUser = await getCurrentUser();
    const aclCheck = checkDocumentAcl(body.fromTitle || "", "move", currentUser);
    if (!aclCheck.allowed) {
      return NextResponse.json({ error: aclCheck.reason }, { status: 403 });
    }

    const moved = moveDocument({
      fromTitle: body.fromTitle || "",
      toTitle: body.toTitle || "",
      author: body.author || currentUser?.username,
      summary: body.summary,
      leaveRedirect: body.leaveRedirect ?? true,
    });

    return NextResponse.json({ document: moved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "문서 이동 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
