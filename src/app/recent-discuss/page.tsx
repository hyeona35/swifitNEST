import type { Metadata } from "next";
import Link from "next/link";
import { getDiscussions } from "@/lib/db";
import { formatRelativeTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "최근 토론",
  description: "swifitNEST 위키의 최근 토론 및 커뮤니티 활동",
};

export default function RecentDiscussionsPage() {
  const discussions = getDiscussions(undefined, 60);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">커뮤니티</span>
          <h1 className="doc-title">최근 토론</h1>
          <div className="doc-meta">
            <span>각 문서의 토론 탭에서 새 토론을 열 수 있습니다.</span>
          </div>
        </div>
      </header>

      {discussions.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th style={{ width: "86px" }}>상태</th>
                <th style={{ width: "170px" }}>문서</th>
                <th>토론 주제</th>
                <th style={{ width: "74px" }}>의견</th>
                <th style={{ width: "110px" }}>발제자</th>
                <th style={{ width: "110px" }}>최근 활동</th>
              </tr>
            </thead>
            <tbody>
              {discussions.map((d) => (
                <tr key={d.id}>
                  <td>
                    <span className={`badge ${d.status === "open" ? "badge-open" : "badge-closed"}`}>
                      {d.status === "open" ? "진행 중" : "종결"}
                    </span>
                  </td>
                  <td>
                    <Link href={wikiHref(d.document_title)} style={{ fontWeight: 600 }}>
                      {d.document_title}
                    </Link>
                  </td>
                  <td>
                    <Link
                      href={`${wikiHref(d.document_title, "/discuss")}?thread=${d.id}`}
                      style={{ fontWeight: 600 }}
                    >
                      {d.topic}
                    </Link>
                  </td>
                  <td>{d.comment_count}개</td>
                  <td>{d.author}</td>
                  <td style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                    {formatRelativeTime(d.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">아직 열린 토론이 없습니다.</h2>
          <p className="wiki-empty-desc">
            대문이나 관심 문서의 &ldquo;토론&rdquo; 탭에서 의견을 나누어 보세요.
          </p>
        </div>
      )}
    </section>
  );
}
