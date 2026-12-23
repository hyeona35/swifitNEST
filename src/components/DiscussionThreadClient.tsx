"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, Send } from "lucide-react";
import type { WikiDiscussion, WikiDiscussionComment } from "@/lib/db";
import { formatDateTime } from "@/lib/wiki-utils";
import { useWikiAuthor } from "@/lib/client-prefs";
import { NamumarkContent } from "./NamumarkContent";

export interface RenderedDiscussionComment extends WikiDiscussionComment {
  renderedHtml?: string;
}

interface DiscussionThreadClientProps {
  discussion: WikiDiscussion;
  initialComments: RenderedDiscussionComment[];
}

export function DiscussionThreadClient({
  discussion,
  initialComments,
}: DiscussionThreadClientProps) {
  const router = useRouter();
  const [comments, setComments] = useState<RenderedDiscussionComment[]>(initialComments);
  const [status, setStatus] = useState(discussion.status);
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      persistAuthor(author);
      const res = await fetch(`/api/discussions/${discussion.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: author.trim() || "익명", content }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        comment?: RenderedDiscussionComment;
        error?: string;
      };
      if (!res.ok || !data.comment) {
        setError(data.error || "댓글 등록에 실패했습니다.");
        return;
      }
      setComments((prev) => [...prev, data.comment!]);
      setContent("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus() {
    const nextStatus = status === "open" ? "closed" : "open";
    const res = await fetch(`/api/discussions/${discussion.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setStatus(nextStatus);
      router.refresh();
    }
  }

  async function handleToggleHideComment(commentId: number, currentlyHidden: boolean) {
    const res = await fetch(`/api/discussions/${discussion.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        commentId,
        isHidden: !currentlyHidden,
        hiddenBy: author.trim() || "관리자",
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { comment?: WikiDiscussionComment };
      if (data.comment) {
        setComments((prev) =>
          prev.map((item) =>
            item.id === commentId
              ? {
                  ...item,
                  is_hidden: data.comment!.is_hidden,
                  hidden_by: data.comment!.hidden_by,
                }
              : item,
          ),
        );
        router.refresh();
      }
    }
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          marginBottom: "18px",
          padding: "12px 16px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-subtle)",
        }}
      >
        <div>
          <span className={`badge ${status === "open" ? "badge-open" : "badge-closed"}`}>
            {status === "open" ? "진행 중" : "종결됨"}
          </span>
          <strong style={{ marginLeft: "10px", fontSize: "16px" }}>{discussion.topic}</strong>
        </div>
        <button type="button" className="btn btn-sm" onClick={handleToggleStatus}>
          {status === "open" ? (
            <>
              <Lock size={13} />
              <span>토론 종결</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={13} />
              <span>토론 다시 열기</span>
            </>
          )}
        </button>
      </div>

      {comments.map((c) => {
        const isHidden = Boolean(c.is_hidden);
        return (
          <article key={c.id} className="discuss-card">
            <header className="discuss-card-header">
              <div>
                <span className="badge badge-rev" style={{ marginRight: "8px" }}>
                  #{c.comment_number}
                </span>
                <strong>{c.author}</strong>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>
                  {formatDateTime(c.created_at)}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: "2px 8px", fontSize: "11.5px" }}
                  onClick={() => handleToggleHideComment(c.id, isHidden)}
                >
                  {isHidden ? "복구" : "숨김"}
                </button>
              </div>
            </header>
            <div className="discuss-card-body">
              {isHidden ? (
                <p style={{ color: "var(--text-muted)", fontStyle: "italic", margin: 0 }}>
                  [{c.hidden_by || "관리자"}에 의해 숨겨진 댓글입니다.]
                </p>
              ) : c.renderedHtml ? (
                <NamumarkContent html={c.renderedHtml} />
              ) : (
                c.content
              )}
            </div>
          </article>
        );
      })}

      {status === "open" ? (
        <form
          onSubmit={handleCommentSubmit}
          style={{
            marginTop: "20px",
            padding: "16px",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-subtle)",
            display: "grid",
            gap: "10px",
          }}
        >
          {error && <div className="wiki-banner wiki-banner-error">{error}</div>}
          <input
            type="text"
            className="input"
            style={{ maxWidth: "220px" }}
            placeholder="작성자 닉네임"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
          />
          <textarea
            className="textarea"
            rows={4}
            placeholder="토론 의견을 남겨주세요..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Send size={14} />
              <span>{submitting ? "등록 중..." : "의견 등록"}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="wiki-banner wiki-banner-warn" style={{ marginTop: "16px" }}>
          종결된 토론입니다. 추가 의견을 남기려면 토론을 다시 열어주세요.
        </div>
      )}
    </div>
  );
}
