import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { getRevision } from "@/lib/db";
import { computeLineDiff } from "@/lib/diff";
import { decodeWikiSlug, formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ rev?: string; oldrev?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (비교)` };
}

export default async function DiffPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);

  const revNum = Number(sp.rev || "0");
  const oldRevNum = Number(sp.oldrev || String(Math.max(1, revNum - 1)));

  const newRev = revNum > 0 ? getRevision(title, revNum) : null;
  const oldRev = oldRevNum > 0 ? getRevision(title, oldRevNum) : null;

  const diff = newRev
    ? computeLineDiff(oldRev ? oldRev.content : "", newRev.content)
    : null;

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">판본 비교 (Diff)</span>
          <h1 className="doc-title">{title}</h1>
          {newRev && (
            <div className="doc-meta">
              <span>
                r{oldRev ? oldRev.revision : 0} → r{newRev.revision}
              </span>
              {diff && (
                <span>
                  <strong style={{ color: "var(--diff-add-text)" }}>+{diff.added}줄</strong> /{" "}
                  <strong style={{ color: "var(--diff-del-text)" }}>-{diff.removed}줄</strong>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서</span>
          </Link>
          <Link href={wikiHref(title, "/history")} className="doc-tool-btn">
            <History size={14} />
            <span>역사</span>
          </Link>
        </div>
      </header>

      {!newRev || !diff ? (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">비교할 판본을 찾을 수 없습니다.</h2>
          <p className="wiki-empty-desc">문서 역사 페이지에서 비교할 두 판본을 선택해 주세요.</p>
          <Link href={wikiHref(title, "/history")} className="btn btn-primary">
            역사로 돌아가기
          </Link>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px",
              marginBottom: "16px",
              fontSize: "13px",
            }}
          >
            <div className="cat-group-card">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                이전 판본: {oldRev ? `r${oldRev.revision}` : "(없음)"}
              </div>
              {oldRev && (
                <div style={{ color: "var(--text-secondary)" }}>
                  {oldRev.author} · {formatDateTime(oldRev.created_at)}
                  {oldRev.summary ? ` · "${oldRev.summary}"` : ""}
                </div>
              )}
            </div>
            <div className="cat-group-card">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                대상 판본: r{newRev.revision}
              </div>
              <div style={{ color: "var(--text-secondary)" }}>
                {newRev.author} · {formatDateTime(newRev.created_at)}
                {newRev.summary ? ` · "${newRev.summary}"` : ""}
              </div>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="diff-table">
              <tbody>
                {diff.lines.map((line, idx) => {
                  const rowClass =
                    line.type === "add"
                      ? "diff-row-add"
                      : line.type === "remove"
                        ? "diff-row-remove"
                        : "";
                  const sign = line.type === "add" ? "+" : line.type === "remove" ? "-" : " ";
                  return (
                    <tr key={idx} className={rowClass}>
                      <td className="diff-line-num">{line.oldLineNumber ?? ""}</td>
                      <td className="diff-line-num">{line.newLineNumber ?? ""}</td>
                      <td className="diff-line-sign">{sign}</td>
                      <td className="diff-line-code">{line.content || " "}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
