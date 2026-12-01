import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2, Search } from "lucide-react";
import { getDocument, searchDocuments } from "@/lib/db";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "문서 검색",
  description: "swifitNEST 위키 문서 제목 및 본문 전체 검색",
};

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const query = (sp.q || "").trim();
  const hits = query ? searchDocuments(query, 40) : [];
  const exactDoc = query ? getDocument(query) : null;

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">검색</span>
          <h1 className="doc-title">{query ? `"${query}" 검색 결과` : "문서 검색"}</h1>
        </div>
      </header>

      <form
        action="/search"
        method="get"
        style={{ display: "flex", gap: "8px", marginBottom: "20px" }}
      >
        <input
          type="text"
          name="q"
          defaultValue={query}
          className="input"
          placeholder="검색어를 입력하세요 (제목 또는 본문)"
          aria-label="검색어"
        />
        <button type="submit" className="btn btn-primary" style={{ whiteSpace: "nowrap" }}>
          <Search size={15} />
          <span>검색</span>
        </button>
      </form>

      {query && !exactDoc && (
        <div className="wiki-banner wiki-banner-info">
          <span>
            <strong>&ldquo;{query}&rdquo;</strong> 문서가 아직 존재하지 않습니다.
          </span>
          <Link href={wikiHref(query, "/edit")} className="btn btn-primary btn-sm">
            <FilePlus2 size={14} />
            <span>새 문서 작성하기</span>
          </Link>
        </div>
      )}

      {query && hits.length === 0 ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">일치하는 검색 결과가 없습니다.</h2>
          <p className="wiki-empty-desc">
            다른 검색어로 찾아보거나 &ldquo;{query}&rdquo; 문서를 새로 만들어 보세요.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {hits.map((hit) => (
            <article
              key={hit.title}
              style={{
                padding: "14px 16px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
                <Link
                  href={wikiHref(hit.title)}
                  style={{ fontSize: "16.5px", fontWeight: 700 }}
                >
                  {hit.title}
                </Link>
                <span className="badge badge-rev">{hit.namespace}</span>
              </div>
              <p style={{ margin: "0 0 6px", fontSize: "13.5px", color: "var(--text-secondary)" }}>
                {hit.snippet}
              </p>
              <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                최종 수정: {formatDateTime(hit.updated_at)}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
