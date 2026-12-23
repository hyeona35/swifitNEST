"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { showToast } from "@/lib/toast";

interface AuthFormClientProps {
  mode: "login" | "register";
}

export function AuthFormClient({ mode }: AuthFormClientProps) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register" && password !== confirmPassword) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: { id: number; username: string; role: string };
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "요청을 처리하지 못했습니다.");
        return;
      }

      try {
        localStorage.setItem("swifitnest-author", data.user.username);
      } catch {
        // ignore storage errors
      }
      window.dispatchEvent(new Event("swifitnest-author-change"));
      window.dispatchEvent(new Event("swifitnest-auth-change"));

      showToast(
        mode === "login"
          ? `${data.user.username}님으로 로그인했습니다.`
          : `${data.user.username} 계정이 생성되어 로그인되었습니다.`,
        "success",
      );
      router.push("/");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="wiki-card" style={{ maxWidth: "440px", padding: "22px" }}>
      {error && (
        <div className="wiki-banner wiki-banner-error" style={{ marginBottom: "14px" }}>
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          <span>사용자명</span>
          <input
            type="text"
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="2~24자 (한글, 영문, 숫자, _, -)"
            autoComplete="username"
            required
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
          <span>비밀번호</span>
          <input
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="4자 이상"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </label>

        {mode === "register" && (
          <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px", fontWeight: 600 }}>
            <span>비밀번호 확인</span>
            <input
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="비밀번호를 한 번 더 입력하세요"
              autoComplete="new-password"
              required
            />
          </label>
        )}

        <button
          type="submit"
          className="btn btn-primary"
          disabled={submitting}
          style={{ width: "100%", justifyContent: "center", marginTop: "4px" }}
        >
          {mode === "login" ? <LogIn size={15} /> : <UserPlus size={15} />}
          <span>
            {submitting
              ? "처리 중..."
              : mode === "login"
                ? "로그인"
                : "회원가입"}
          </span>
        </button>

        <div style={{ fontSize: "13px", color: "var(--text-secondary)", textAlign: "center", marginTop: "4px" }}>
          {mode === "login" ? (
            <>
              계정이 없으신가요?{" "}
              <Link href="/register" style={{ fontWeight: 700, color: "var(--accent)" }}>
                회원가입
              </Link>
            </>
          ) : (
            <>
              이미 계정이 있으신가요?{" "}
              <Link href="/login" style={{ fontWeight: 700, color: "var(--accent)" }}>
                로그인
              </Link>
            </>
          )}
        </div>
      </div>
    </form>
  );
}
