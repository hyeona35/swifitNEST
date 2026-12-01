"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { KNOWN_NAMESPACES, wikiHref } from "@/lib/wiki-utils";

export default function NewDocumentPage() {
  const router = useRouter();
  const [namespace, setNamespace] = useState("문서");
  const [title, setTitle] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    const fullTitle = namespace === "문서" ? cleaned : `${namespace}:${cleaned}`;
    router.push(wikiHref(fullTitle, "/edit"));
  }

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">새 문서</span>
          <h1 className="doc-title">새 문서 작성하기</h1>
          <div className="doc-meta">
            <span>원하는 이름공간과 문서 제목을 입력하면 나무마크 편집기로 바로 이동합니다.</span>
          </div>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        style={{
          maxWidth: "560px",
          display: "grid",
          gap: "12px",
          padding: "20px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-subtle)",
        }}
      >
        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>이름공간</span>
          <select
            className="select"
            value={namespace}
            onChange={(e) => setNamespace(e.target.value)}
          >
            <option value="문서">일반 문서 (접두사 없음)</option>
            {KNOWN_NAMESPACES.map((ns) => (
              <option key={ns} value={ns}>
                {ns}:
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: "6px", fontSize: "13.5px", fontWeight: 600 }}>
          <span>문서 제목</span>
          <input
            type="text"
            className="input"
            placeholder="예: Next.js 또는 안내 상자"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "4px" }}>
          <button type="submit" className="btn btn-primary">
            <FilePlus2 size={15} />
            <span>편집기 열기</span>
          </button>
        </div>
      </form>
    </section>
  );
}
