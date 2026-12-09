"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { showToast } from "@/lib/toast";

interface DocumentDeleteButtonProps {
  title: string;
}

export function DocumentDeleteButton({ title }: DocumentDeleteButtonProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    const reason = window.prompt(`"${title}" 문서를 삭제하시겠습니까?\n삭제 사유를 입력해 주세요:`, "문서 삭제");
    if (reason === null) return;

    setDeleting(true);
    try {
      let author = "익명";
      try {
        author = localStorage.getItem("swifitnest-author") || "익명";
      } catch {
        // ignore
      }
      const res = await fetch("/api/documents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, summary: reason, author }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error || "삭제에 실패했습니다.", "error");
        return;
      }
      showToast(`"${title}" 문서가 삭제되었습니다.`, "info");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      className="doc-tool-btn is-danger"
      onClick={handleDelete}
      disabled={deleting}
      title="문서 삭제"
    >
      <Trash2 size={14} />
      <span>{deleting ? "삭제 중..." : "삭제"}</span>
    </button>
  );
}
