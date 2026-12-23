"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { useWikiAuthor } from "@/lib/client-prefs";
import { showToast } from "@/lib/toast";

interface EditRequestReviewClientProps {
  requestId: number;
  documentTitle: string;
}

export function EditRequestReviewClient({
  requestId,
  documentTitle,
}: EditRequestReviewClientProps) {
  const router = useRouter();
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(action: "accept" | "reject") {
    setError(null);
    setBusy(action);
    try {
      persistAuthor(author);
      const res = await fetch(`/api/edit-requests/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reviewer: author.trim() || "관리자",
          reviewComment: comment.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "편집 요청 처리에 실패했습니다.");
        return;
      }
      if (action === "accept") {
        showToast(`편집 요청 #${requestId}이(가) 승인되어 "${documentTitle}" 문서에 반영되었습니다.`, "success");
      } else {
        showToast(`편집 요청 #${requestId}이(가) 반려되었습니다.`, "info");
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="wiki-card" style={{ marginTop: "20px", padding: "18px" }}>
      <h2 className="section-sub-heading" style={{ marginTop: 0 }}>
        편집 요청 검토
      </h2>
      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}
      <div className="editor-footer-grid" style={{ marginTop: "10px" }}>
        <input
          type="text"
          className="input"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="검토자 닉네임 (예: 관리자)"
          disabled={busy !== null}
        />
        <input
          type="text"
          className="input"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="검토 사유 / 코멘트 (선택)"
          disabled={busy !== null}
        />
      </div>
      <div style={{ display: "flex", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy !== null}
          onClick={() => handleAction("accept")}
        >
          <CheckCircle2 size={15} />
          <span>{busy === "accept" ? "승인 반영 중..." : "승인 (문서에 반영)"}</span>
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={busy !== null}
          onClick={() => handleAction("reject")}
        >
          <XCircle size={15} />
          <span>{busy === "reject" ? "반려 처리 중..." : "반려"}</span>
        </button>
      </div>
    </div>
  );
}
