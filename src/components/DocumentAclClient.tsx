"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Shield } from "lucide-react";
import type { AclAction, AclCondition, DocumentAclMap } from "@/lib/db";
import { showToast } from "@/lib/toast";

interface DocumentAclClientProps {
  title: string;
  initialAcl: DocumentAclMap;
}

const ACTION_ROWS: { key: AclAction; label: string; desc: string }[] = [
  { key: "read", label: "읽기 (read)", desc: "문서 본문 열람 권한" },
  { key: "edit", label: "편집 (edit)", desc: "문서 직접 수정 및 저장 권한" },
  { key: "move", label: "이동 (move)", desc: "문서 제목 변경 및 넘겨주기 생성 권한" },
  { key: "delete", label: "삭제 (delete)", desc: "문서 삭제 권한" },
  { key: "discuss", label: "토론 (discuss)", desc: "새 토론 스레드 개설 권한" },
  { key: "edit_request", label: "편집 요청 (edit_request)", desc: "편집 요청 제출 권한" },
];

export function DocumentAclClient({ title, initialAcl }: DocumentAclClientProps) {
  const router = useRouter();
  const [acl, setAcl] = useState<DocumentAclMap>(initialAcl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateRule(action: AclAction, condition: AclCondition) {
    setAcl((prev) => ({ ...prev, [action]: condition }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/acl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, rules: acl }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "ACL 저장에 실패했습니다.");
        return;
      }
      showToast(`"${title}" 문서의 ACL 규칙이 저장되었습니다.`, "success");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="wiki-card" style={{ padding: "18px" }}>
      {error && (
        <div className="wiki-banner wiki-banner-error" style={{ marginBottom: "14px" }}>
          {error}
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table className="nm-table" style={{ width: "100%" }}>
          <thead>
            <tr>
              <th className="nm-td" style={{ textAlign: "left", background: "var(--bg-subtle)" }}>
                작업 (Action)
              </th>
              <th className="nm-td" style={{ textAlign: "left", background: "var(--bg-subtle)" }}>
                설명
              </th>
              <th className="nm-td" style={{ textAlign: "left", background: "var(--bg-subtle)", width: "220px" }}>
                허용 조건 (Condition)
              </th>
            </tr>
          </thead>
          <tbody>
            {ACTION_ROWS.map((row) => (
              <tr key={row.key}>
                <td className="nm-td" style={{ fontWeight: 700 }}>
                  {row.label}
                </td>
                <td className="nm-td" style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
                  {row.desc}
                </td>
                <td className="nm-td">
                  <select
                    className="input"
                    value={acl[row.key]}
                    onChange={(e) => updateRule(row.key, e.target.value as AclCondition)}
                    aria-label={`${row.label} 권한`}
                  >
                    <option value="all">모두 허용 (all)</option>
                    <option value="member">로그인 사용자만 (member)</option>
                    <option value="admin">관리자만 (admin)</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "16px",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <span style={{ fontSize: "12.5px", color: "var(--text-secondary)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <Shield size={14} />
          관리자(admin) 계정은 모든 ACL 제한을 통과하며, 잠금된 문서도 직접 편집할 수 있습니다.
        </span>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={15} />
          <span>{saving ? "저장 중..." : "ACL 규칙 저장"}</span>
        </button>
      </div>
    </form>
  );
}
