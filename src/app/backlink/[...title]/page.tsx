import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getBacklinks } from "@/lib/db";
import { decodeWikiSlug, getInitialGroup, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (역링크)` };
}

export default async function BacklinkPage({ params }: PageProps) {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  const backlinks = getBacklinks(title);

  const grouped = new Map<string, { title: string; namespace: string }[]>();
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
            <span>이 문서를 가리키는 문서 {backlinks.length}개</span>
          </div>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서로 돌아가기</span>
          </Link>
        </div>
      </header>

      {sortedGroups.length > 0 ? (
        <div className="cat-group-grid">
          {sortedGroups.map(([group, items]) => (
            <div key={group} className="cat-group-card">
              <h2 className="cat-group-heading">{group}</h2>
              <ul className="cat-group-list">
                {items.map((item) => (
                  <li key={item.title}>
                    <Link href={wikiHref(item.title)}>{item.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">역링크가 없습니다.</h2>
          <p className="wiki-empty-desc">
            아직 <strong>{title}</strong> 문서를 링크하고 있는 다른 문서가 없습니다.
          </p>
        </div>
      )}
    </section>
  );
}
