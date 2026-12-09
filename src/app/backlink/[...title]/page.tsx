import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getBacklinks, type BacklinkItem, type BacklinkType } from "@/lib/db";
import { decodeWikiSlug, getInitialGroup, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ type?: string }>;
}

const TYPE_TABS: { key: "all" | BacklinkType; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "link", label: "일반 링크" },
  { key: "redirect", label: "넘겨주기 (redirect)" },
  { key: "include", label: "틀 포함 (include)" },
];

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (역링크)` };
}

export default async function BacklinkPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);
  const activeType: "all" | BacklinkType =
    sp.type === "link" || sp.type === "redirect" || sp.type === "include" ? sp.type : "all";

  const backlinks = getBacklinks(title, activeType);

  const grouped = new Map<string, BacklinkItem[]>();
  for (const item of backlinks) {
    const g = getInitialGroup(item.title);
    const arr = grouped.get(g) ?? [];
    arr.push(item);
    grouped.set(g, arr);
  }
  const sortedGroups = Array.from(grouped.entries()).sort(([a], [b]) =>
    a.localeCompare(b, "ko"),
  );

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">역링크</span>
          <h1 className="doc-title">{title}</h1>
          <div className="doc-meta">
            <span>이 문서를 참조하는 문서 {backlinks.length}개</span>
          </div>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서로 돌아가기</span>
          </Link>
        </div>
      </header>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "18px" }}>
        {TYPE_TABS.map((tab) => {
          const href =
            tab.key === "all"
              ? wikiHref(title, "/backlink")
              : `${wikiHref(title, "/backlink")}?type=${tab.key}`;
          return (
            <Link
              key={tab.key}
              href={href}
              className={`btn btn-sm ${activeType === tab.key ? "btn-primary" : ""}`}
            >
              {tab.label}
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
                  <li key={`${item.title}-${item.link_type}`}>
                    <Link href={wikiHref(item.title)}>{item.title}</Link>
                    {item.link_type === "redirect" && (
                      <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                        넘겨주기
                      </span>
                    )}
                    {item.link_type === "include" && (
                      <span className="badge badge-rev" style={{ marginLeft: 6 }}>
                        포함
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">해당 유형의 역링크가 없습니다.</h2>
          <p className="wiki-empty-desc">
            아직 <strong>{title}</strong> 문서를 이 방식으로 참조하는 다른 문서가 없습니다.
          </p>
        </div>
      )}
    </section>
  );
}
