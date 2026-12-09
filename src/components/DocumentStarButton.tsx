"use client";

import React, { useEffect } from "react";
import { Star } from "lucide-react";
import { recordDocumentView, useStarredDocs } from "@/lib/client-prefs";
import { showToast } from "@/lib/toast";

interface DocumentStarButtonProps {
  title: string;
}

export function DocumentStarButton({ title }: DocumentStarButtonProps) {
  const { isStarred, toggleStar } = useStarredDocs();
  const starred = isStarred(title);

  useEffect(() => {
    recordDocumentView(title);
  }, [title]);

  return (
    <button
      type="button"
      className={`doc-tool-btn ${starred ? "is-starred" : ""}`}
      onClick={() => {
        const added = toggleStar(title);
        showToast(
          added ? `"${title}" 문서를 관심 문서에 추가했습니다.` : `"${title}" 문서를 관심 문서에서 제거했습니다.`,
          added ? "success" : "info",
        );
      }}
      title={starred ? "관심 문서에서 제거" : "관심 문서에 추가"}
      aria-pressed={starred}
      id="doc-star-btn"
    >
      <Star size={14} fill={starred ? "currentColor" : "none"} />
      <span>{starred ? "관심 중" : "관심"}</span>
    </button>
  );
}
