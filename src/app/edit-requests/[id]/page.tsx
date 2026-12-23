import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, GitPullRequest } from "lucide-react";
import { EditRequestReviewClient } from "@/components/EditRequestReviewClient";
import { getDocument, getEditRequestById } from "@/lib/db";
import { computeLineDiff } from "@/lib/diff";
import { formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const req = getEditRequestById(Number(id));
  if (!req) return { title: "편집 요청을 찾을 수 없음" };
  return { title: `편집 요청 #${req.id} — ${req.document_title}` };
}

function statusLabel(status: string): string {
  if (status === "open") return "진행 중";
  if (status === "accepted") return "승인됨";
  if (status === "rejected") return "반려됨";
  return status;
}

export default async function EditRequestDetailPage({ params }: PageProps) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId)) notFound();

  const req = getEditRequestById(numId);
  if (!req) notFound();

  const currentDoc = getDocument(req.document_title);
  const diff = computeLineDiff(currentDoc?.content ?? "", req.proposed_content);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">
            편집 요청 #{req.id} · {statusLabel(req.status)}
          </span>
          <h1 className="doc-title" style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <GitPullRequest size={22} />
            <span>{req.document_title}</span>
          </h1>
          <div className="doc-meta">
            <span>
              요청자:{" "}
              <Link href={wikiHref(req.author, "/contribution")}>{req.author}</Link>
            </span>
            <span>기준 판본: r{req.base_revision}</span>
            <span>제출: {formatDateTime(req.created_at)}</span>
            {req.summary && <span>요약: {req.summary}</span>}
          </div>
        </div>

        <div className="doc-toolbar">
          <Link href="/edit-requests" className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>목록으로</span>
          </Link>
          <Link href={wikiHref(req.document_title)} className="doc-tool-btn">
            <FileText size={14} />
            <span>대상 문서 보기</span>
          </Link>
        </div>
      </header>

      {req.status === "accepted" && (
        <div className="wiki-banner wiki-banner-info">
          <span>
            이 편집 요청은 <strong>{req.reviewer || "관리자"}</strong>에 의해{" "}
            <strong>승인</strong>되어 문서에 반영되었습니다.
            {req.review_comment ? ` — "${req.review_comment}"` : ""}
          </span>
          <Link href={wikiHref(req.document_title)} className="btn btn-sm">
            문서 확인
          </Link>
        </div>
      )}

      {req.status === "rejected" && (
        <div className="wiki-banner wiki-banner-warn">
          <span>
            이 편집 요청은 <strong>{req.reviewer || "관리자"}</strong>에 의해{" "}
            <strong>반려</strong>되었습니다.
            {req.review_comment ? ` — "${req.review_comment}"` : ""}
          </span>
        </div>
      )}

      <div style={{ marginTop: "16px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "8px",
            fontSize: "13px",
          }}
        >
          <strong>현재 문서 대비 변경점</strong>
          <span>
            <strong style={{ color: "var(--diff-add-text)" }}>+{diff.added}줄</strong> /{" "}
            <strong style={{ color: "var(--diff-del-text)" }}>-{diff.removed}줄</strong>
          </span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="diff-table">
            <tbody>
              {diff.lines.map((line, idx) => (
                <tr
                  key={idx}
                  className={
                    line.type === "add"
                      ? "diff-row-add"
                      : line.type === "remove"
                        ? "diff-row-remove"
                        : ""
                  }
                >
                  <td className="diff-line-num">{line.oldLineNumber ?? ""}</td>
                  <td className="diff-line-num">{line.newLineNumber ?? ""}</td>
                  <td className="diff-line-sign">
                    {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                  </td>
                  <td className="diff-line-code">{line.content || " "}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {req.status === "open" && (
        <EditRequestReviewClient requestId={req.id} documentTitle={req.document_title} />
      )}
    </section>
  );
}
