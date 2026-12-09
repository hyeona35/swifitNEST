"use client";

import React, { useState } from "react";
import { Copy, Quote, X } from "lucide-react";
import { showToast } from "@/lib/toast";
import { formatDateTime, WIKI_NAME, wikiHref } from "@/lib/wiki-utils";

interface CiteDocumentButtonProps {
  title: string;
  revision: number;
  updatedAt: string;
}

export function CiteDocumentButton({ title, revision, updatedAt }: CiteDocumentButtonProps) {
  const [open, setOpen] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const permalink = `${origin}${wikiHref(title)}?rev=${revision}`;
  const formattedDate = formatDateTime(updatedAt);
  const today = new Date().toISOString().slice(0, 10);

  const formats = [
    {
      name: "나무마크 내부 링크",
      text: `[[${title}]]`,
    },
    {
      name: "영구 링크 (Permalink · r" + revision + ")",
      text: permalink,
    },
    {
      name: "위키백과 / 학술 인용 (APA)",
      text: `${WIKI_NAME} 기여자. (${updatedAt.slice(0, 4)}). ${title} (판본 r${revision}). ${WIKI_NAME}. ${today} 검색, ${permalink}`,
    },
    {
      name: "마크다운 링크",
      text: `[${title} — ${WIKI_NAME}](${permalink})`,
    },
  ];

  async function handleCopy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label}이(가) 복사되었습니다.`, "success");
    } catch {
      showToast("클립보드 복사에 실패했습니다.", "error");
    }
  }

  return (
    <>
      <button
        type="button"
        className="doc-tool-btn"
        onClick={() => setOpen(true)}
        title="이 문서 인용 및 영구 링크"
        id="doc-cite-btn"
      >
        <Quote size={14} />
        <span>인용</span>
      </button>

      {open && (
        <div
          className="cmdk-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="이 문서 인용하기"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="cmdk-dialog" style={{ maxWidth: "560px" }}>
            <div className="cmdk-input-row" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700 }}>
                <Quote size={16} style={{ color: "var(--accent)" }} />
                <span>&ldquo;{title}&rdquo; 문서 인용하기 (r{revision})</span>
              </div>
              <button
                type="button"
                className="cmdk-close"
                onClick={() => setOpen(false)}
                aria-label="닫기"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: "14px 16px", display: "grid", gap: "12px" }}>
              <div style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                판본 최종 수정: {formattedDate}
              </div>
              {formats.map((f) => (
                <div key={f.name} className="cite-box">
                  <div className="cite-box-header">
                    <span>{f.name}</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleCopy(f.name, f.text)}
                    >
                      <Copy size={12} />
                      <span>복사</span>
                    </button>
                  </div>
                  <code className="cite-box-code">{f.text}</code>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
