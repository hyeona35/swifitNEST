import type { Metadata } from "next";
import Link from "next/link";
import { GitPullRequest, Lock } from "lucide-react";
import { getLockedPages } from "@/lib/db";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "편집 보호된 문서",
  description: "현재 편집 잠금(ACL 보호)이 설정된 위키 문서 목록",
};

export default function LockedPagesPage() {
  const locked = getLockedPages(100);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">특수 문서</span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Lock size={22} />
            <span>편집 보호된 문서</span>
          </h1>
          <div className="doc-meta">
            <span>
              현재 잠금 상태인 문서 {locked.length}건 · 잠금된 문서는 편집 요청을 통해 변경을 제안할 수 있습니다.
            </span>
          </div>
        </div>
        <div className="doc-toolbar">
          <Link href="/edit-requests" className="doc-tool-btn">
            <GitPullRequest size={14} />
            <span>편집 요청 목록</span>
          </Link>
        </div>
      </header>

      {locked.length === 0 ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">현재 편집 보호된 문서가 없습니다.</h2>
          <p className="wiki-empty-desc">
            각 문서 상단 툴바의 <strong>잠금</strong> 버튼으로 문서를 보호할 수 있습니다.
          </p>
        </div>
      ) : (
        <ul className="wiki-list">
          {locked.map((doc) => (
            <li key={doc.title} className="wiki-list-row">
              <span className="badge badge-warn">잠금</span>
              <Link href={wikiHref(doc.title)} className="wiki-list-title">
                {doc.title}
              </Link>
              {doc.lock_reason && (
                <span className="wiki-list-summary">사유: {doc.lock_reason}</span>
              )}
              <span className="wiki-list-meta">
                <span>r{doc.revision}</span>
                <span>{formatDateTime(doc.updated_at)}</span>
                <Link href={wikiHref(doc.title, "/edit-request")} className="btn btn-sm">
                  편집 요청
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
