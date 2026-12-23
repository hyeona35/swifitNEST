import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addDiscussionComment,
  getDiscussionWithComments,
  renderWikiDocument,
  setDiscussionCommentHidden,
  updateDiscussionStatus,
} from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) {
    return NextResponse.json({ error: "유효하지 않은 토론 ID입니다." }, { status: 400 });
  }
  const data = getDiscussionWithComments(numId);
  if (!data) {
    return NextResponse.json({ error: "토론을 찾을 수 없습니다." }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "유효하지 않은 토론 ID입니다." }, { status: 400 });
    }
    const body = (await req.json()) as { author?: string; content?: string };
    const currentUser = await getCurrentUser();
    const comment = addDiscussionComment({
      discussionId: numId,
      author: body.author || currentUser?.username,
      content: body.content || "",
    });
    const renderedHtml = renderWikiDocument(`토론:${numId}`, comment.content, {
      showSectionEdit: false,
    }).html;
    return NextResponse.json({ comment: { ...comment, renderedHtml } }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "댓글 작성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "유효하지 않은 토론 ID입니다." }, { status: 400 });
    }
    const body = (await req.json()) as {
      status?: "open" | "closed";
      commentId?: number;
      isHidden?: boolean;
      hiddenBy?: string;
    };

    if (typeof body.commentId === "number" && typeof body.isHidden === "boolean") {
      const currentUser = await getCurrentUser();
      const updated = setDiscussionCommentHidden(
        body.commentId,
        body.isHidden,
        currentUser?.username || body.hiddenBy || "관리자",
      );
      if (!updated) {
        return NextResponse.json({ error: "댓글을 찾을 수 없습니다." }, { status: 404 });
      }
      return NextResponse.json({ comment: updated });
    }

    if (body.status !== "open" && body.status !== "closed") {
      return NextResponse.json({ error: "올바른 상태 값이 아닙니다." }, { status: 400 });
    }
    const discussion = updateDiscussionStatus(numId, body.status);
    if (!discussion) {
      return NextResponse.json({ error: "토론을 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json({ discussion });
  } catch (err) {
    const message = err instanceof Error ? err.message : "상태 변경 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
