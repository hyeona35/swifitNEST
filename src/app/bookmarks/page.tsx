"use client";

import React from "react";
import Link from "next/link";
import { Clock, FileEdit, Star, Trash2 } from "lucide-react";
import { useRecentViews, useStarredDocs } from "@/lib/client-prefs";
import { formatRelativeTime, wikiHref } from "@/lib/wiki-utils";

export default function BookmarksPage() {
  const { stars, toggleStar } = useStarredDocs();
  const { recentViews, clearRecentViews } = useRecentViews();

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">개인화</span>
          <h1 className="doc-title">관심 문서 · 최근 열람</h1>
          <div className="doc-meta">
            <span>이 브라우저에 저장된 나만의 관심 문서와 최근 열람 기록입니다.</span>
          </div>
        </div>
      </header>

      <h2 className="section-sub-heading">
        <Star size={16} style={{ color: "#d97706" }} />
        <span>관심 문서 ({stars.length}개)</span>
      </h2>

      {stars.length > 0 ? (
        <div className="bookmark-grid" style={{ marginBottom: "28px" }}>
          {stars.map((title) => (
            <div key={title} className="bookmark-card">
              <Link href={wikiHref(title)} className="bookmark-title">
                {title}
              </Link>
              <div className="bookmark-actions">
                <Link href={wikiHref(title, "/edit")} className="btn btn-sm" title="편집">
                  <FileEdit size={12} />
                  <span>편집</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => toggleStar(title)}
                  title="관심 해제"
                >
                  <Star size={12} fill="currentColor" style={{ color: "#d97706" }} />
                  <span>해제</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="wiki-empty-box" style={{ marginBottom: "28px" }}>
          <h3 className="wiki-empty-title" style={{ fontSize: "16px" }}>
            등록된 관심 문서가 없습니다.
          </h3>
          <p className="wiki-empty-desc" style={{ marginBottom: 0 }}>
            문서 상단 툴바의 <strong>★ 관심</strong> 버튼을 눌러 자주 보는 문서를 모아보세요.
          </p>
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid var(--border)",
          margin: "22px 0 12px",
          paddingBottom: "7px",
        }}
      >
        <h2
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "16.5px",
            fontWeight: 700,
            margin: 0,
          }}
        >
          <Clock size={16} />
          <span>최근 열람한 문서 ({recentViews.length}개)</span>
        </h2>
        {recentViews.length > 0 && (
          <button type="button" className="btn btn-sm" onClick={clearRecentViews}>
            <Trash2 size={12} />
            <span>기록 비우기</span>
          </button>
        )}
      </div>

      {recentViews.length > 0 ? (
        <div style={{ overflowX: "auto" }}>
          <table className="wiki-list-table">
            <thead>
              <tr>
                <th>문서 제목</th>
                <th style={{ width: "130px" }}>열람 시각</th>
              </tr>
            </thead>
            <tbody>
              {recentViews.map((item) => (
                <tr key={item.title}>
                  <td>
                    <Link href={wikiHref(item.title)} style={{ fontWeight: 600 }}>
                      {item.title}
                    </Link>
                  </td>
                  <td style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                    {formatRelativeTime(item.visitedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p style={{ color: "var(--text-muted)", fontSize: "13.5px" }}>
          아직 열람한 문서 기록이 없습니다.
        </p>
      )}
    </section>
  );
}
