import type { Metadata } from "next";
import Link from "next/link";
import { FileText, MessageSquare, User } from "lucide-react";
import { getAuthorContributions } from "@/lib/db";
import {
  formatByteDiff,
  formatDateTime,
  formatRelativeTime,
  wikiHref,
} from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ author: string }>;
}

function decodeAuthor(raw: string): string {
  try {
    return decodeURIComponent(raw).trim() || "익명";
  } catch {
    return raw.trim() || "익명";
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { author: rawAuthor } = await params;
  const author = decodeAuthor(rawAuthor);
  return {
    title: `${author}의 기여 내역`,
    description: `${author} 사용자의 swifitNEST 편집 및 토론 기여 기록`,
  };
}

export default async function ContributorPage({ params }: PageProps) {
  const { author: rawAuthor } = await params;
  const author = decodeAuthor(rawAuthor);
  const data = getAuthorContributions(author, 80);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">기여자 프로필</span>
          <h1 className="doc-title" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <User size={24} style={{ color: "var(--accent)" }} />
            <span>{data.author}</span>
          </h1>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(`사용자:${data.author}`)} className="doc-tool-btn">
            <span>사용자 문서</span>
          </Link>
          <Link href="/recent" className="doc-tool-btn">
            <span>최근 변경</span>
          </Link>
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">총 편집 횟수</div>
          <div className="stat-value">{data.totalEdits.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">기여 문서 수</div>
          <div className="stat-value">{data.uniqueDocuments.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">순 바이트 증감</div>
          <div
            className="stat-value"
            style={{
              color:
                data.netBytes > 0
                  ? "var(--diff-add-text)"
                  : data.netBytes < 0
                    ? "var(--diff-del-text)"
                    : "var(--text-primary)",
            }}
          >
            {formatByteDiff(data.netBytes)} B
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">참여 토론</div>
          <div className="stat-value">{data.discussions.length.toLocaleString("ko-KR")}</div>
        </div>
      </div>

      <h2 className="section-sub-heading">
        <FileText size={16} />
        <span>최근 문서 편집 ({data.revisions.length}건)</span>
      </h2>

      {data.revisions.length > 0 ? (
        <div style={{ overflowX: "auto", marginBottom: "28px" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th>문서</th>
                <th style={{ width: "68px" }}>판본</th>
                <th style={{ width: "86px" }}>증감</th>
                <th>편집 요약</th>
                <th style={{ width: "160px" }}>시각</th>
              </tr>
            </thead>
            <tbody>
              {data.revisions.map((rev) => {
                const diffClass =
                  rev.byte_diff > 0
                    ? "badge-add"
                    : rev.byte_diff < 0
                      ? "badge-del"
                      : "badge-neutral";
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
                    </td>
                    <td style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                      {formatDateTime(rev.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="wiki-empty-box" style={{ marginBottom: "24px" }}>
          <p className="wiki-empty-desc" style={{ margin: 0 }}>
            아직 기록된 문서 편집 이력이 없습니다.
          </p>
        </div>
      )}

      <h2 className="section-sub-heading">
        <MessageSquare size={16} />
        <span>참여한 토론 ({data.discussions.length}건)</span>
      </h2>

      {data.discussions.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th style={{ width: "86px" }}>상태</th>
                <th style={{ width: "170px" }}>문서</th>
                <th>토론 주제</th>
                <th style={{ width: "90px" }}>작성 의견</th>
                <th style={{ width: "110px" }}>최근 활동</th>
              </tr>
            </thead>
            <tbody>
              {data.discussions.map((d) => (
                <tr key={d.discussion_id}>
                  <td>
                    <span className={`badge ${d.status === "open" ? "badge-open" : "badge-closed"}`}>
                      {d.status === "open" ? "진행 중" : "종결"}
                    </span>
                  </td>
                  <td>
                    <Link href={wikiHref(d.document_title)} style={{ fontWeight: 600 }}>
                      {d.document_title}
                    </Link>
                  </td>
                  <td>
                    <Link
                      href={`${wikiHref(d.document_title, "/discuss")}?thread=${d.discussion_id}`}
                      style={{ fontWeight: 600 }}
                    >
                      {d.topic}
                    </Link>
                  </td>
                  <td>{d.comment_count}개</td>
                  <td style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                    {formatRelativeTime(d.last_activity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
          참여한 토론 기록이 없습니다.
        </p>
      )}
    </section>
  );
}
