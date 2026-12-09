"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Unlock } from "lucide-react";
import { showToast } from "@/lib/toast";

interface DocumentLockButtonProps {
  title: string;
  isLocked: boolean;
}

export function DocumentLockButton({ title, isLocked }: DocumentLockButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleToggleLock() {
    let reason: string | null = null;
    if (!isLocked) {
      const input = window.prompt(
        `"${title}" 문서를 편집 보호(잠금) 상태로 전환하시겠습니까?\n보호 사유를 입력해 주세요:`,
        "반달 방지 및 문서 보호",
      );
      if (input === null) return;
      reason = input;
    } else {
      const ok = window.confirm(`"${title}" 문서의 편집 보호(잠금)를 해제하시겠습니까?`);
      if (!ok) return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/documents/lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, locked: !isLocked, reason }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error || "보호 상태 변경에 실패했습니다.", "error");
        return;
      }
      showToast(
        !isLocked ? `"${title}" 문서가 편집 보호되었습니다.` : `"${title}" 문서의 편집 보호가 해제되었습니다.`,
        "success",
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="doc-tool-btn"
      onClick={handleToggleLock}
      disabled={busy}
      title={isLocked ? "편집 보호 해제" : "편집 보호(잠금) 설정"}
      id="doc-lock-btn"
    >
      {isLocked ? <Unlock size={14} /> : <Lock size={14} />}
      <span>{busy ? "처리 중..." : isLocked ? "잠금 해제" : "보호"}</span>
    </button>
  );
}
