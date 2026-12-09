import type { Metadata } from "next";
import Link from "next/link";
import { getRecentChangesFiltered } from "@/lib/db";
import {
  authorHref,
  formatByteDiff,
  formatDateTime,
  KNOWN_NAMESPACES,
  wikiHref,
} from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "최근 변경",
  description: "swifitNEST 위키의 최근 문서 편집 내역 (작업 유형 및 이름공간 필터 지원)",
};

const ACTION_FILTERS = [
  { key: "all", label: "전체 작업" },
  { key: "create", label: "생성" },
  { key: "edit", label: "편집" },
  { key: "move", label: "이동" },
  { key: "revert", label: "되돌림" },
  { key: "delete", label: "삭제" },
] as const;

interface PageProps {
  searchParams: Promise<{ action?: string; ns?: string }>;
}

export default async function RecentChangesPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const activeAction = sp.action || "all";
  const activeNs = sp.ns || "전체";

  const changes = getRecentChangesFiltered({
    limit: 80,
    action: activeAction,
    namespace: activeNs,
  });

  const nsTabs = ["전체", "문서", ...KNOWN_NAMESPACES];

  function buildHref(nextAction: string, nextNs: string) {
    const q = new URLSearchParams();
    if (nextAction !== "all") q.set("action", nextAction);
    if (nextNs !== "전체") q.set("ns", nextNs);
    const qs = q.toString();
    return qs ? `/recent?${qs}` : "/recent";
  }

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">위키 활동</span>
          <h1 className="doc-title">최근 변경</h1>
          <div className="doc-meta">
            <span>조건에 일치하는 편집 이력 {changes.length}건</span>
          </div>
        </div>
      </header>

      <div className="filter-bar" aria-label="최근 변경 필터">
        <div className="filter-row">
          <span className="filter-label">작업:</span>
          {ACTION_FILTERS.map((f) => (
            <Link
              key={f.key}
              href={buildHref(f.key, activeNs)}
              className={`btn btn-sm ${activeAction === f.key ? "btn-primary" : ""}`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        <div className="filter-row">
          <span className="filter-label">이름공간:</span>
          {nsTabs.map((ns) => (
            <Link
              key={ns}
              href={buildHref(activeAction, ns)}
              className={`btn btn-sm ${activeNs === ns ? "btn-primary" : ""}`}
            >
              {ns}
            </Link>
          ))}
        </div>
      </div>

      {changes.length > 0 ? (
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
                      {rev.action === "move" && (
                        <span className="badge badge-rev" style={{ marginLeft: 6 }}>
                          이동
                        </span>
                      )}
                      {rev.action === "delete" && (
                        <span className="badge badge-del" style={{ marginLeft: 6 }}>
                          삭제
                        </span>
                      )}
                      {rev.action === "revert" && (
                        <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                          되돌림
                        </span>
                      )}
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
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">해당 조건의 변경 내역이 없습니다.</h2>
          <p className="wiki-empty-desc">필터를 초기화하여 전체 최근 변경을 확인해 보세요.</p>
          <Link href="/recent" className="btn btn-primary">
            필터 초기화
          </Link>
        </div>
      )}
    </section>
  );
}
