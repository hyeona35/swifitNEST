import type { Metadata } from "next";
import Link from "next/link";
import { GitPullRequest } from "lucide-react";
import { getEditRequests } from "@/lib/db";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "편집 요청",
  description: "보호된 문서 및 일반 문서에 제출된 편집 요청 검토 대기열",
};

const STATUS_TABS: { key: "all" | "open" | "accepted" | "rejected"; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "open", label: "진행 중" },
  { key: "accepted", label: "승인됨" },
  { key: "rejected", label: "반려됨" },
];

function statusLabel(status: string): string {
  if (status === "open") return "진행 중";
  if (status === "accepted") return "승인됨";
  if (status === "rejected") return "반려됨";
  return status;
}

function statusBadgeClass(status: string): string {
  if (status === "open") return "badge badge-open";
  if (status === "accepted") return "badge badge-create";
  return "badge badge-closed";
}

export default async function EditRequestsListPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; doc?: string }>;
}) {
  const sp = await searchParams;
  const rawStatus = sp.status || "all";
  const activeStatus: "all" | "open" | "accepted" | "rejected" =
    rawStatus === "open" || rawStatus === "accepted" || rawStatus === "rejected"
      ? rawStatus
      : "all";
  const docFilter = sp.doc?.trim() || undefined;

  const requests = getEditRequests({
    documentTitle: docFilter,
    status: activeStatus,
    limit: 80,
  });

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">협업 · 검토</span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <GitPullRequest size={22} />
            <span>편집 요청{docFilter ? ` — ${docFilter}` : ""}</span>
          </h1>
          <div className="doc-meta">
            <span>
              편집 보호(잠금) 문서나 변경 검토가 필요한 문서에 제출된 수정 제안을 확인하고 승인·반려할 수 있습니다.
            </span>
          </div>
        </div>
        {docFilter && (
          <div className="doc-toolbar">
            <Link href={wikiHref(docFilter, "/edit-request")} className="doc-tool-btn is-primary">
              새 편집 요청 작성
            </Link>
            <Link href="/edit-requests" className="doc-tool-btn">
              전체 목록 보기
            </Link>
          </div>
        )}
      </header>

      <div className="filter-tabs" role="tablist" aria-label="편집 요청 상태 필터">
        {STATUS_TABS.map((tab) => {
          const qs = new URLSearchParams();
          if (tab.key !== "all") qs.set("status", tab.key);
          if (docFilter) qs.set("doc", docFilter);
          const href = qs.toString() ? `/edit-requests?${qs.toString()}` : "/edit-requests";
          return (
            <Link
              key={tab.key}
              href={href}
              className={`filter-tab ${activeStatus === tab.key ? "is-active" : ""}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {requests.length === 0 ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">표시할 편집 요청이 없습니다.</h2>
          <p className="wiki-empty-desc">
            잠금된 문서의 상단 배너 또는 <code>/edit-request/문서명</code> 경로에서 새 편집 요청을 제출할 수 있습니다.
          </p>
        </div>
      ) : (
        <ul className="wiki-list">
          {requests.map((req) => (
            <li key={req.id} className="wiki-list-row">
              <span className={statusBadgeClass(req.status)}>{statusLabel(req.status)}</span>
              <Link href={`/edit-requests/${req.id}`} className="wiki-list-title">
                #{req.id} · {req.document_title}
              </Link>
              {req.summary && (
                <span className="wiki-list-summary" title={req.summary}>
                  {req.summary}
                </span>
              )}
              <span className="wiki-list-meta">
                <span>
                  요청자:{" "}
                  <Link href={wikiHref(req.author, "/contribution")}>{req.author}</Link>
                </span>
                {req.reviewer && <span>검토자: {req.reviewer}</span>}
                <span>{formatDateTime(req.updated_at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
