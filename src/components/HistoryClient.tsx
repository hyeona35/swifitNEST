"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GitCompare, RotateCcw } from "lucide-react";
import type { WikiRevision } from "@/lib/db";
import { authorHref, formatByteDiff, formatDateTime, wikiHref } from "@/lib/wiki-utils";
import { showToast } from "@/lib/toast";

interface HistoryClientProps {
  title: string;
  revisions: WikiRevision[];
}

export function HistoryClient({ title, revisions }: HistoryClientProps) {
  const router = useRouter();
  const [newRev, setNewRev] = useState<number>(revisions[0]?.revision ?? 1);
  const [oldRev, setOldRev] = useState<number>(revisions[1]?.revision ?? revisions[0]?.revision ?? 1);
  const [revertingRev, setRevertingRev] = useState<number | null>(null);

  function handleCompare() {
    const high = Math.max(newRev, oldRev);
    const low = Math.min(newRev, oldRev);
    router.push(`${wikiHref(title, "/diff")}?rev=${high}&oldrev=${low}`);
  }

  async function handleRevert(targetRevision: number) {
    const reason = window.prompt(
      `r${targetRevision} 판본으로 되돌리시겠습니까?\n되돌리기 사유를 입력해 주세요:`,
      `r${targetRevision} 판본으로 되돌림`,
    );
    if (reason === null) return;

    setRevertingRev(targetRevision);
    try {
      let author = "익명";
      try {
        author = localStorage.getItem("swifitnest-author") || "익명";
      } catch {
        // ignore
      }
      const res = await fetch("/api/documents/revert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          revision: targetRevision,
          author,
          summary: reason.trim(),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error || "되돌리기에 실패했습니다.", "error");
        return;
      }
      showToast(`r${targetRevision} 판본으로 되돌렸습니다.`, "success");
      router.push(wikiHref(title));
      router.refresh();
    } finally {
      setRevertingRev(null);
    }
  }

  return (
    <div>
      {revisions.length >= 2 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            marginBottom: "14px",
            padding: "10px 14px",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-sm)",
            fontSize: "13px",
          }}
        >
          <span>
            비교 대상: <strong>r{oldRev}</strong> ↔ <strong>r{newRev}</strong>
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleCompare}>
            <GitCompare size={14} />
            <span>선택한 판본 비교</span>
          </button>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table className="wiki-list-table">
          <thead>
            <tr>
              <th style={{ width: "68px" }}>비교</th>
              <th style={{ width: "68px" }}>판본</th>
              <th style={{ width: "90px" }}>증감</th>
              <th>편집 요약</th>
              <th style={{ width: "120px" }}>편집자</th>
              <th style={{ width: "165px" }}>일시</th>
              <th style={{ width: "135px" }}>작업</th>
            </tr>
          </thead>
          <tbody>
            {revisions.map((rev, idx) => {
              const diffBadgeClass =
                rev.byte_diff > 0 ? "badge-add" : rev.byte_diff < 0 ? "badge-del" : "badge-neutral";
              return (
                <tr key={rev.id}>
                  <td>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <input
                        type="radio"
                        name="oldRev"
                        checked={oldRev === rev.revision}
                        onChange={() => setOldRev(rev.revision)}
                        aria-label={`이전 판본 r${rev.revision}`}
                      />
                      <input
                        type="radio"
                        name="newRev"
                        checked={newRev === rev.revision}
                        onChange={() => setNewRev(rev.revision)}
                        aria-label={`대상 판본 r${rev.revision}`}
                      />
                    </div>
                  </td>
                  <td>
                    <Link href={`${wikiHref(title)}?rev=${rev.revision}`} className="badge badge-rev">
                      r{rev.revision}
                    </Link>
                  </td>
                  <td>
                    <span className={`badge ${diffBadgeClass}`}>{formatByteDiff(rev.byte_diff)}</span>
                  </td>
                  <td>
                    <span style={{ color: rev.summary ? "var(--text-primary)" : "var(--text-muted)" }}>
                      {rev.summary || "(요약 없음)"}
                    </span>
                    {rev.action === "delete" && (
                      <span className="badge badge-del" style={{ marginLeft: 6 }}>
                        삭제
                      </span>
                    )}
                    {rev.action === "revert" && (
                      <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                        되돌림
                      </span>
                    )}
                    {rev.action === "move" && (
                      <span className="badge badge-rev" style={{ marginLeft: 6 }}>
                        이동
                      </span>
                    )}
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    <Link href={authorHref(rev.author)} className="author-link">
                      {rev.author}
                    </Link>
                  </td>
                  <td style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                    {formatDateTime(rev.created_at)}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      <Link
                        href={`${wikiHref(title, "/raw")}?rev=${rev.revision}`}
                        className="btn btn-sm"
                      >
                        원본
                      </Link>
                      {rev.revision > 1 && (
                        <Link
                          href={`${wikiHref(title, "/diff")}?rev=${rev.revision}&oldrev=${rev.revision - 1}`}
                          className="btn btn-sm"
                        >
                          비교
                        </Link>
                      )}
                      {idx > 0 && rev.action !== "delete" && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={revertingRev === rev.revision}
                          onClick={() => handleRevert(rev.revision)}
                          title="이 판본으로 되돌리기"
                        >
                          <RotateCcw size={12} />
                          <span>되돌림</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
