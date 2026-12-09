import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getOldestPages } from "@/lib/db";
import { formatDateTime, formatRelativeTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "편집된 지 오래된 문서",
  description: "오랫동안 갱신되지 않은 일반 문서 목록",
};

export default function OldestPagesPage() {
  const pages = getOldestPages(60);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title">편집된 지 오래된 문서</h1>
          <div className="doc-meta">
            <span>최신화가 필요한 일반 문서 {pages.length}개 (오래된 순)</span>
          </div>
        </div>
        <div className="doc-toolbar">
          <Link href="/special" className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>특수 문서</span>
          </Link>
        </div>
      </header>

      <div style={{ overflowX: "auto" }}>
        <table className="wiki-list-table">
          <thead>
            <tr>
              <th>문서 제목</th>
              <th style={{ width: "90px" }}>경과</th>
              <th style={{ width: "160px" }}>최종 수정</th>
              <th style={{ width: "74px" }}>판본</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.title}>
                <td>
                  <Link href={wikiHref(p.title)} style={{ fontWeight: 600 }}>
                    {p.title}
                  </Link>
                </td>
                <td style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                  {formatRelativeTime(p.updated_at)}
                </td>
                <td style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                  {formatDateTime(p.updated_at)}
                </td>
                <td>r{p.revision}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
