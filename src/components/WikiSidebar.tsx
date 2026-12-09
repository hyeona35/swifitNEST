import Link from "next/link";
import { BookMarked, Compass, FilePlus2, MessageSquareText } from "lucide-react";
import { getAllCategories, getDocumentCount, getRecentChanges } from "@/lib/db";
import { formatRelativeTime, wikiHref } from "@/lib/wiki-utils";

export function WikiSidebar() {
  const recent = getRecentChanges(12);
  const categories = getAllCategories().slice(0, 10);
  const totalDocs = getDocumentCount();

  // Deduplicate recent changes by document title for a crisp sidebar feed
  const seen = new Set<string>();
  const uniqueRecent = recent.filter((item) => {
    if (seen.has(item.document_title)) return false;
    seen.add(item.document_title);
    return true;
  }).slice(0, 10);

  return (
    <aside className="wiki-sidebar" aria-label="위키 사이드바">
      <div className="wiki-side-card">
        <div className="wiki-side-header">
          <span>최근 변경</span>
          <Link href="/recent" className="wiki-side-more">
            더보기
          </Link>
        </div>
        <ul className="wiki-side-list">
          {uniqueRecent.map((rev) => (
            <li key={rev.id} className="wiki-side-item">
              <Link
                href={wikiHref(rev.document_title)}
                className="wiki-side-doc-link"
                title={rev.document_title}
              >
                {rev.document_title}
              </Link>
              <span className="wiki-side-time">{formatRelativeTime(rev.created_at)}</span>
            </li>
          ))}
          {uniqueRecent.length === 0 && (
            <li className="wiki-side-item" style={{ color: "var(--text-muted)" }}>
              최근 변경 내역이 없습니다.
            </li>
          )}
        </ul>
      </div>

      <div className="wiki-side-card">
        <div className="wiki-side-header">
          <span>빠른 도구</span>
          <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 500 }}>
            문서 {totalDocs.toLocaleString("ko-KR")}개
          </span>
        </div>
        <div className="wiki-side-actions">
          <Link href={wikiHref("나무마크:문법 도움말")} className="wiki-quick-btn">
            <BookMarked size={14} />
            <span>문법 도움말</span>
          </Link>
          <Link href="/search" className="wiki-quick-btn">
            <Compass size={14} />
            <span>문서 검색</span>
          </Link>
          <Link href="/recent-discuss" className="wiki-quick-btn">
            <MessageSquareText size={14} />
            <span>토론 광장</span>
          </Link>
          <Link href="/new" className="wiki-quick-btn">
            <FilePlus2 size={14} />
            <span>새 문서 작성</span>
          </Link>
        </div>
        <div
          style={{
            borderTop: "1px solid var(--border)",
            padding: "9px 14px",
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            fontSize: "12px",
          }}
        >
          <Link href="/wanted" style={{ color: "var(--text-secondary)" }}>
            작성 필요
          </Link>
          <Link href="/orphaned" style={{ color: "var(--text-secondary)" }}>
            고립 문서
          </Link>
          <Link href="/uncategorized" style={{ color: "var(--text-secondary)" }}>
            분류 없음
          </Link>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="wiki-side-card">
          <div className="wiki-side-header">
            <span>주요 분류</span>
          </div>
          <div style={{ padding: "12px 14px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {categories.map((cat) => (
              <Link
                key={cat.name}
                href={wikiHref(`분류:${cat.name}`)}
                className="doc-category-chip"
              >
                {cat.name} ({cat.count})
              </Link>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
