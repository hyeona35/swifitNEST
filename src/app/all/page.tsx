import type { Metadata } from "next";
import Link from "next/link";
import { getAllDocuments } from "@/lib/db";
import { formatDateTime, getInitialGroup, KNOWN_NAMESPACES, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "전체 문서",
  description: "swifitNEST 위키에 등재된 모든 문서 목록",
};

interface PageProps {
  searchParams: Promise<{ ns?: string }>;
}

export default async function AllDocumentsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const currentNs = sp.ns || "전체";
  const docs = getAllDocuments(currentNs);

  const tabs = ["전체", "문서", ...KNOWN_NAMESPACES];

  const grouped = new Map<string, typeof docs>();
  for (const doc of docs) {
    const g = getInitialGroup(doc.title);
    const arr = grouped.get(g) ?? [];
    arr.push(doc);
    grouped.set(g, arr);
  }
  const sortedGroups = Array.from(grouped.entries()).sort(([a], [b]) =>
    a.localeCompare(b, "ko"),
  );

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">문서 색인</span>
          <h1 className="doc-title">전체 문서 ({docs.length}개)</h1>
        </div>
      </header>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "18px" }}>
        {tabs.map((ns) => {
          const active = ns === currentNs;
          return (
            <Link
              key={ns}
              href={ns === "전체" ? "/all" : `/all?ns=${encodeURIComponent(ns)}`}
              className={`btn btn-sm ${active ? "btn-primary" : ""}`}
            >
              {ns}
            </Link>
          );
        })}
      </div>

      {sortedGroups.length > 0 ? (
        <div className="cat-group-grid">
          {sortedGroups.map(([group, items]) => (
            <div key={group} className="cat-group-card">
              <h2 className="cat-group-heading">{group}</h2>
              <ul className="cat-group-list">
                {items.map((item) => (
                  <li key={item.title}>
                    <Link
                      href={wikiHref(item.title)}
                      title={`r${item.revision} · ${formatDateTime(item.updated_at)}`}
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">해당 이름공간에 문서가 없습니다.</h2>
          <p className="wiki-empty-desc">새 문서를 작성하여 위키를 채워 보세요.</p>
          <Link href="/new" className="btn btn-primary">
            새 문서 작성하기
          </Link>
        </div>
      )}
    </section>
  );
}
