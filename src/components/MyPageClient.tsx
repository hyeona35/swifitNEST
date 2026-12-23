"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut } from "lucide-react";
import { showToast } from "@/lib/toast";

export function MyPageClient() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("새 비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "비밀번호 변경에 실패했습니다.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("비밀번호가 성공적으로 변경되었습니다.", "success");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.dispatchEvent(new Event("swifitnest-auth-change"));
    showToast("로그아웃했습니다.", "info");
    router.push("/");
    router.refresh();
  }

  return (
    <div style={{ display: "grid", gap: "18px", marginTop: "20px", maxWidth: "520px" }}>
      <form onSubmit={handleChangePassword} className="wiki-card" style={{ padding: "18px" }}>
        <h2 className="section-sub-heading" style={{ marginTop: 0, display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <KeyRound size={15} />
          <span>비밀번호 변경</span>
        </h2>
        {error && (
          <div className="wiki-banner wiki-banner-error" style={{ marginBottom: "12px" }}>
            {error}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <input
            type="password"
            className="input"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="현재 비밀번호"
            autoComplete="current-password"
            required
          />
          <input
            type="password"
            className="input"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="새 비밀번호 (4자 이상)"
            autoComplete="new-password"
            required
          />
          <input
            type="password"
            className="input"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="새 비밀번호 확인"
            autoComplete="new-password"
            required
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px" }}>
            <button type="button" className="btn btn-sm" onClick={handleLogout}>
              <LogOut size={13} />
              <span>로그아웃</span>
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "변경 중..." : "비밀번호 변경"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
