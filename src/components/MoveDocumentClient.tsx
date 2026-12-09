"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { useWikiAuthor } from "@/lib/client-prefs";
import { wikiHref } from "@/lib/wiki-utils";

interface MoveDocumentClientProps {
  fromTitle: string;
}

export function MoveDocumentClient({ fromTitle }: MoveDocumentClientProps) {
  const router = useRouter();
  const [toTitle, setToTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [leaveRedirect, setLeaveRedirect] = useState(true);
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      persistAuthor(author);
      const res = await fetch("/api/documents/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromTitle,
          toTitle: toTitle.trim(),
          author: author.trim() || "익명",
          summary: summary.trim(),
          leaveRedirect,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        document?: { title: string };
        error?: string;
      };
      if (!res.ok || !data.document) {
        setError(data.error || "문서 이동에 실패했습니다.");
        return;
      }
      router.push(wikiHref(data.document.title));
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        maxWidth: "600px",
        display: "grid",
        gap: "14px",
        padding: "20px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        background: "var(--bg-subtle)",
      }}
    >
      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}

      <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
        <span>현재 문서 제목</span>
        <input type="text" className="input" value={fromTitle} disabled />
      </label>

      <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
        <span>이동할 새 제목</span>
        <input
          type="text"
          className="input"
          value={toTitle}
          onChange={(e) => setToTitle(e.target.value)}
          placeholder="새 문서 제목을 입력하세요"
          required
        />
      </label>

      <div style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: "10px" }}>
        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>편집자</span>
          <input
            type="text"
            className="input"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="작성자 닉네임"
          />
        </label>
        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>이동 사유 (요약)</span>
          <input
            type="text"
            className="input"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="예: 공식 명칭 변경 반영"
          />
        </label>
      </div>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "13.5px",
          cursor: "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={leaveRedirect}
          onChange={(e) => setLeaveRedirect(e.target.checked)}
        />
        <span>기존 제목(&ldquo;{fromTitle}&rdquo;)에 새 문서로 향하는 넘겨주기(#redirect) 남기기</span>
      </label>

      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "4px" }}>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          <ArrowRightLeft size={15} />
          <span>{submitting ? "이동 중..." : "문서 이동"}</span>
        </button>
      </div>
    </form>
  );
}
