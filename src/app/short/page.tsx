import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getShortestPages } from "@/lib/db";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "내용이 짧은 문서",
  description: "보강이 필요한 바이트 크기 하위 일반 문서 목록",
};

export default function ShortestPagesPage() {
  const pages = getShortestPages(60);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title">내용이 짧은 문서</h1>
          <div className="doc-meta">
            <span>내용 보강이 필요한 일반 문서 {pages.length}개 (짧은 순)</span>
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
              <th style={{ width: "56px" }}>순위</th>
              <th>문서 제목</th>
              <th style={{ width: "100px" }}>크기</th>
              <th style={{ width: "74px" }}>판본</th>
              <th style={{ width: "160px" }}>최종 수정</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p, idx) => (
              <tr key={p.title}>
                <td>
                  <span className="badge badge-rev">{idx + 1}</span>
                </td>
                <td>
                  <Link href={wikiHref(p.title)} style={{ fontWeight: 600 }}>
                    {p.title}
                  </Link>
                </td>
                <td style={{ fontFamily: "var(--font-mono)", fontSize: "12.5px" }}>
                  {p.byteLength.toLocaleString("ko-KR")} B
                </td>
                <td>r{p.revision}</td>
                <td style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                  {formatDateTime(p.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
