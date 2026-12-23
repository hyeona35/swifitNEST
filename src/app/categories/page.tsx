import type { Metadata } from "next";
import Link from "next/link";
import { FolderTree } from "lucide-react";
import { getAllCategories } from "@/lib/db";
import { wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "분류 목록",
  description: "swifitNEST 위키에 등록된 모든 분류와 소속 문서 수 디렉터리",
};

export default function CategoriesDirectoryPage() {
  const categories = getAllCategories();

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <FolderTree size={22} />
            <span>분류 목록</span>
          </h1>
          <div className="doc-meta">
            <span>
              총 {categories.length}개의 분류 · 각 분류를 클릭하면 소속 문서와 하위 분류를 볼 수 있습니다.
            </span>
          </div>
        </div>
      </header>

      {categories.length === 0 ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">등록된 분류가 없습니다.</h2>
          <p className="wiki-empty-desc">
            문서 본문에 <code>[[분류:이름]]</code> 문법을 추가하면 자동으로 분류가 생성됩니다.
          </p>
        </div>
      ) : (
        <div className="special-grid">
          {categories.map((cat) => (
            <Link
              key={cat.name}
              href={wikiHref(`분류:${cat.name}`)}
              className="special-card"
            >
              <span className="special-card-icon">
                <FolderTree size={16} />
              </span>
              <span className="special-card-body">
                <span className="special-card-title">분류:{cat.name}</span>
                <span className="special-card-desc">소속 문서 {cat.count}건</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
