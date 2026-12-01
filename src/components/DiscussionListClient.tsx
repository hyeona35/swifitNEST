"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusCircle } from "lucide-react";
import { wikiHref } from "@/lib/wiki-utils";
import { useWikiAuthor } from "@/lib/client-prefs";

interface DiscussionCreateFormProps {
  documentTitle: string;
}

export function DiscussionCreateForm({ documentTitle }: DiscussionCreateFormProps) {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [content, setContent] = useState("");
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      persistAuthor(author);
      const res = await fetch("/api/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentTitle,
          topic,
          author: author.trim() || "익명",
          content,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        discussion?: { id: number };
        error?: string;
      };
      if (!res.ok || !data.discussion) {
        setError(data.error || "토론 생성에 실패했습니다.");
        return;
      }
      setTopic("");
      setContent("");
      router.push(`${wikiHref(documentTitle, "/discuss")}?thread=${data.discussion.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        marginTop: "24px",
        padding: "18px 20px",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        background: "var(--bg-subtle)",
      }}
    >
      <h3 style={{ margin: "0 0 12px", fontSize: "16px", fontWeight: 700 }}>새 토론 시작하기</h3>
      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}
      <div style={{ display: "grid", gap: "10px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 180px", gap: "10px" }}>
          <input
            type="text"
            className="input"
            placeholder="토론 주제"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
          />
          <input
            type="text"
            className="input"
            placeholder="작성자"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
          />
        </div>
        <textarea
          className="textarea"
          rows={4}
          placeholder="첫 번째 의견을 작성해 주세요..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <PlusCircle size={15} />
            <span>{submitting ? "생성 중..." : "토론 열기"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
