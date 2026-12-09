import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Download, FileText, Trophy } from "lucide-react";
import { getWikiStats } from "@/lib/db";
import { authorHref, formatByteDiff, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "위키 통계 · 백업",
  description: "swifitNEST 위키의 전체 문서 통계, 기여자 순위, JSON 백업 내보내기",
};

function formatKilobytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function StatsPage() {
  const stats = getWikiStats();
  const maxNsCount = Math.max(1, ...stats.namespaceBreakdown.map((n) => n.count));

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">위키 현황</span>
          <h1 className="doc-title">위키 통계 · 백업</h1>
          <div className="doc-meta">
            <span>실시간 SQLite 저장소 기준 통계 및 전체 문서 JSON 백업</span>
          </div>
        </div>

        <div className="doc-toolbar">
          <a href="/api/export" className="doc-tool-btn is-primary" download>
            <Download size={14} />
            <span>JSON 전체 백업</span>
          </a>
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">전체 문서</div>
          <div className="stat-value">{stats.totalDocuments.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">누적 리비전</div>
          <div className="stat-value">{stats.totalRevisions.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">토론 (진행 중)</div>
          <div className="stat-value">
            {stats.totalDiscussions} <span style={{ fontSize: "14px", color: "var(--accent)" }}>({stats.openDiscussions})</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">분류 수</div>
          <div className="stat-value">{stats.totalCategories.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">편집 보호 문서</div>
          <div className="stat-value">{stats.lockedDocuments.toLocaleString("ko-KR")}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">본문 총 용량</div>
          <div className="stat-value">{formatKilobytes(stats.totalBytes)}</div>
        </div>
      </div>

      <h2 className="section-sub-heading">
        <BarChart3 size={16} />
        <span>이름공간별 문서 분포</span>
      </h2>

      <div className="ns-bar-list" style={{ marginBottom: "28px" }}>
        {stats.namespaceBreakdown.map((item) => {
          const pct = Math.max(6, Math.round((item.count / maxNsCount) * 100));
          return (
            <div key={item.namespace} className="ns-bar-row">
              <Link
                href={`/all?ns=${encodeURIComponent(item.namespace)}`}
                className="ns-bar-label"
              >
                {item.namespace}
              </Link>
              <div className="ns-bar-track">
                <div className="ns-bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <span className="ns-bar-count">{item.count}개</span>
            </div>
          );
        })}
      </div>

      <h2 className="section-sub-heading">
        <Trophy size={16} />
        <span>주요 기여자 순위</span>
      </h2>

      <div style={{ overflowX: "auto", marginBottom: "28px" }}>
        <table className="wiki-list-table">
          <thead>
            <tr>
              <th style={{ width: "60px" }}>순위</th>
              <th>기여자</th>
              <th style={{ width: "110px" }}>편집 횟수</th>
              <th style={{ width: "130px" }}>순 바이트 증감</th>
            </tr>
          </thead>
          <tbody>
            {stats.topContributors.map((c, idx) => (
              <tr key={c.author}>
                <td>
                  <span className="badge badge-rev">#{idx + 1}</span>
                </td>
                <td style={{ fontWeight: 600 }}>
                  <Link href={authorHref(c.author)} className="author-link">
                    {c.author}
                  </Link>
                </td>
                <td>{c.edits.toLocaleString("ko-KR")}회</td>
                <td>
                  <span
                    className={`badge ${c.netBytes > 0 ? "badge-add" : c.netBytes < 0 ? "badge-del" : "badge-neutral"}`}
                  >
                    {formatByteDiff(c.netBytes)} B
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="section-sub-heading">
        <FileText size={16} />
        <span>용량이 큰 문서 TOP 10</span>
      </h2>

      <div style={{ overflowX: "auto" }}>
        <table className="wiki-list-table">
          <thead>
            <tr>
              <th>문서 제목</th>
              <th style={{ width: "90px" }}>판본</th>
              <th style={{ width: "120px" }}>크기</th>
              <th style={{ width: "100px" }}>내보내기</th>
            </tr>
          </thead>
          <tbody>
            {stats.largestDocuments.map((doc) => (
              <tr key={doc.title}>
                <td>
                  <Link href={wikiHref(doc.title)} style={{ fontWeight: 600 }}>
                    {doc.title}
                  </Link>
                </td>
                <td>
                  <span className="badge badge-rev">r{doc.revision}</span>
                </td>
                <td>{formatKilobytes(doc.byteLength)}</td>
                <td>
                  <a
                    href={`/api/export?title=${encodeURIComponent(doc.title)}&format=namumark`}
                    className="btn btn-sm"
                    download
                  >
                    .txt
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
