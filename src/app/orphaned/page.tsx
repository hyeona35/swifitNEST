import type { Metadata } from "next";
import Link from "next/link";
import { getOrphanedPages } from "@/lib/db";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "고립된 문서",
  description: "다른 문서에서 링크되지 않은 고립된 위키 문서 목록",
};

export default function OrphanedPagesPage() {
  const orphaned = getOrphanedPages(100);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title">고립된 문서</h1>
          <div className="doc-meta">
            <span>다른 문서에서 들어오는 링크(역링크)가 없는 일반 문서 {orphaned.length}개</span>
          </div>
        </div>
      </header>

      {orphaned.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th>문서 제목</th>
                <th style={{ width: "170px" }}>최종 수정</th>
              </tr>
            </thead>
            <tbody>
              {orphaned.map((doc) => (
                <tr key={doc.title}>
                  <td>
                    <Link href={wikiHref(doc.title)} style={{ fontWeight: 600 }}>
                      {doc.title}
                    </Link>
                  </td>
                  <td style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                    {formatDateTime(doc.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">고립된 문서가 없습니다.</h2>
          <p className="wiki-empty-desc">모든 일반 문서가 하나 이상의 다른 문서와 연결되어 있습니다.</p>
        </div>
      )}
    </section>
  );
}
