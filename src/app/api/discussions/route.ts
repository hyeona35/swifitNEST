import { NextRequest, NextResponse } from "next/server";
import { createDiscussion, getDiscussions } from "@/lib/db";

export async function GET(req: NextRequest) {
  const title = req.nextUrl.searchParams.get("title") || undefined;
  return NextResponse.json({ discussions: getDiscussions(title) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      documentTitle?: string;
      topic?: string;
      author?: string;
      content?: string;
    };
    const discussion = createDiscussion({
      documentTitle: body.documentTitle || "",
      topic: body.topic || "",
      author: body.author,
      content: body.content || "",
    });
    return NextResponse.json({ discussion }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "토론 생성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
