"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { GitCompare, Send } from "lucide-react";
import { useWikiAuthor } from "@/lib/client-prefs";
import { computeLineDiff } from "@/lib/diff";
import { showToast } from "@/lib/toast";

interface EditRequestFormClientProps {
  title: string;
  initialContent: string;
}

export function EditRequestFormClient({ title, initialContent }: EditRequestFormClientProps) {
  const router = useRouter();
  const { author, setAuthor, persistAuthor } = useWikiAuthor();
  const [content, setContent] = useState(initialContent);
  const [summary, setSummary] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const diff = useMemo(
    () => (showDiff ? computeLineDiff(initialContent, content) : null),
    [content, initialContent, showDiff],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      persistAuthor(author);
      const res = await fetch("/api/edit-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentTitle: title,
          proposedContent: content,
          summary: summary.trim(),
          author: author.trim() || "익명",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        editRequest?: { id: number };
        error?: string;
      };
      if (!res.ok || !data.editRequest) {
        setError(data.error || "편집 요청 제출에 실패했습니다.");
        return;
      }
      showToast(`편집 요청 #${data.editRequest.id}이(가) 제출되었습니다.`, "success");
      router.push(`/edit-requests/${data.editRequest.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="wiki-banner wiki-banner-error">{error}</div>}

      <div className="editor-toolbar">
        <span style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--text-secondary)", padding: "0 6px" }}>
          편집 요청 본문 작성
        </span>
        <div className="editor-mode-tabs">
          <button
            type="button"
            className={`editor-mode-tab ${!showDiff ? "is-active" : ""}`}
            onClick={() => setShowDiff(false)}
          >
            편집
          </button>
          <button
            type="button"
            className={`editor-mode-tab ${showDiff ? "is-active" : ""}`}
            onClick={() => setShowDiff(true)}
          >
            <GitCompare size={12} style={{ verticalAlign: "-1px", marginRight: 3 }} />
            변경점 미리보기
          </button>
        </div>
      </div>

      <div className="editor-workspace">
        {!showDiff ? (
          <textarea
            className="editor-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
          />
        ) : (
          diff && (
            <div className="editor-diff-pane">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderBottom: "1px solid var(--border)",
                  background: "var(--bg-subtle)",
                  fontSize: "12.5px",
                }}
              >
                <span>현재 문서 대비 변경점</span>
                <span>
                  <strong style={{ color: "var(--diff-add-text)" }}>+{diff.added}줄</strong> /{" "}
                  <strong style={{ color: "var(--diff-del-text)" }}>-{diff.removed}줄</strong>
                </span>
              </div>
              <table className="diff-table" style={{ border: "none", borderRadius: 0 }}>
                <tbody>
                  {diff.lines.map((line, idx) => (
                    <tr
                      key={idx}
                      className={
                        line.type === "add"
                          ? "diff-row-add"
                          : line.type === "remove"
                            ? "diff-row-remove"
                            : ""
                      }
                    >
                      <td className="diff-line-num">{line.oldLineNumber ?? ""}</td>
                      <td className="diff-line-num">{line.newLineNumber ?? ""}</td>
                      <td className="diff-line-sign">
                        {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                      </td>
                      <td className="diff-line-code">{line.content || " "}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      <div className="editor-footer-grid">
        <input
          type="text"
          className="input"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="요청자 닉네임"
        />
        <input
          type="text"
          className="input"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="편집 요청 사유 및 설명 (필수)"
          required
        />
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          <Send size={14} />
          <span>{submitting ? "제출 중..." : "편집 요청 제출"}</span>
        </button>
      </div>
    </form>
  );
}
