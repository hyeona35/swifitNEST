import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { getWantedPages } from "@/lib/db";
import { wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "작성 필요한 문서",
  description: "다른 문서에서 링크되었지만 아직 작성되지 않은 문서 목록",
};

export default function WantedPagesPage() {
  const wanted = getWantedPages(80);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title">작성 필요한 문서</h1>
          <div className="doc-meta">
            <span>다른 문서에서 빨간 링크로 참조되고 있는 미작성 문서 {wanted.length}개</span>
          </div>
        </div>
      </header>

      {wanted.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th>문서 제목</th>
                <th style={{ width: "110px" }}>참조 횟수</th>
                <th style={{ width: "180px" }}>작업</th>
              </tr>
            </thead>
            <tbody>
              {wanted.map((item) => (
                <tr key={item.title}>
                  <td>
                    <Link
                      href={wikiHref(item.title)}
                      style={{ color: "var(--link-missing)", fontWeight: 600 }}
                    >
                      {item.title}
                    </Link>
                  </td>
                  <td>
                    <span className="badge badge-rev">{item.linkCount}개 문서</span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <Link href={wikiHref(item.title, "/edit")} className="btn btn-primary btn-sm">
                        <FilePlus2 size={12} />
                        <span>작성</span>
                      </Link>
                      <Link href={wikiHref(item.title, "/backlink")} className="btn btn-sm">
                        역링크
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">작성 필요한 문서가 없습니다.</h2>
          <p className="wiki-empty-desc">모든 내부 링크가 존재하는 문서로 연결되어 있습니다.</p>
        </div>
      )}
    </section>
  );
}
