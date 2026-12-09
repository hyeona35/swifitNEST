import type { Metadata } from "next";
import Link from "next/link";
import { getRecentChanges } from "@/lib/db";
import { authorHref, formatByteDiff, formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "최근 변경",
  description: "swifitNEST 위키의 최근 문서 편집 내역",
};

export default function RecentChangesPage() {
  const changes = getRecentChanges(60);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">위키 활동</span>
          <h1 className="doc-title">최근 변경</h1>
          <div className="doc-meta">
            <span>최근 {changes.length}건의 편집 이력</span>
          </div>
        </div>
      </header>

      <div style={{ overflowX: "auto" }}>
        <table className="wiki-list-table">
          <thead>
            <tr>
              <th>문서</th>
              <th style={{ width: "68px" }}>판본</th>
              <th style={{ width: "86px" }}>증감</th>
              <th>편집 요약</th>
              <th style={{ width: "110px" }}>편집자</th>
              <th style={{ width: "160px" }}>시각</th>
              <th style={{ width: "110px" }}>링크</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((rev) => {
              const diffClass =
                rev.byte_diff > 0 ? "badge-add" : rev.byte_diff < 0 ? "badge-del" : "badge-neutral";
              return (
                <tr key={rev.id}>
                  <td>
                    <Link href={wikiHref(rev.document_title)} style={{ fontWeight: 600 }}>
                      {rev.document_title}
                    </Link>
                  </td>
                  <td>
                    <Link
                      href={`${wikiHref(rev.document_title)}?rev=${rev.revision}`}
                      className="badge badge-rev"
                    >
                      r{rev.revision}
                    </Link>
                  </td>
                  <td>
                    <span className={`badge ${diffClass}`}>{formatByteDiff(rev.byte_diff)}</span>
                  </td>
                  <td style={{ color: rev.summary ? "var(--text-primary)" : "var(--text-muted)" }}>
                    {rev.summary || "(요약 없음)"}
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
                    <div style={{ display: "flex", gap: "6px", fontSize: "12px" }}>
                      <Link href={wikiHref(rev.document_title, "/history")}>역사</Link>
                      {rev.revision > 1 && (
                        <>
                          <span>·</span>
                          <Link
                            href={`${wikiHref(rev.document_title, "/diff")}?rev=${rev.revision}&oldrev=${rev.revision - 1}`}
                          >
                            비교
                          </Link>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
