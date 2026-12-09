import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { DiscussionCreateForm } from "@/components/DiscussionListClient";
import { DiscussionThreadClient } from "@/components/DiscussionThreadClient";
import { getDiscussions, getDiscussionWithComments, renderWikiDocument } from "@/lib/db";
import { decodeWikiSlug, formatRelativeTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ thread?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (토론)` };
}

export default async function DocumentDiscussPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);
  const threadId = sp.thread ? Number(sp.thread) : null;

  const activeThread =
    threadId && Number.isInteger(threadId) ? getDiscussionWithComments(threadId) : null;
  const renderedComments = activeThread
    ? activeThread.comments.map((c) => ({
        ...c,
        renderedHtml: renderWikiDocument(title, c.content, { showSectionEdit: false }).html,
      }))
    : [];
  const discussions = getDiscussions(title, 50);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">문서 토론</span>
          <h1 className="doc-title">{title}</h1>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서</span>
          </Link>
          {activeThread && (
            <Link href={wikiHref(title, "/discuss")} className="doc-tool-btn">
              <MessageSquare size={14} />
              <span>토론 목록</span>
            </Link>
          )}
        </div>
      </header>

      {activeThread ? (
        <DiscussionThreadClient
          discussion={activeThread.discussion}
          initialComments={renderedComments}
        />
      ) : (
        <>
          {discussions.length > 0 ? (
            <div style={{ overflowX: "auto" }}>
              <table className="wiki-list-table">
                <thead>
                  <tr>
                    <th style={{ width: "86px" }}>상태</th>
                    <th>토론 주제</th>
                    <th style={{ width: "80px" }}>의견</th>
                    <th style={{ width: "120px" }}>발제자</th>
                    <th style={{ width: "110px" }}>최근 활동</th>
                  </tr>
                </thead>
                <tbody>
                  {discussions.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <span className={`badge ${d.status === "open" ? "badge-open" : "badge-closed"}`}>
                          {d.status === "open" ? "진행 중" : "종결"}
                        </span>
                      </td>
                      <td>
                        <Link
                          href={`${wikiHref(title, "/discuss")}?thread=${d.id}`}
                          style={{ fontWeight: 600 }}
                        >
                          {d.topic}
                        </Link>
                      </td>
                      <td>{d.comment_count}개</td>
                      <td>{d.author}</td>
                      <td style={{ color: "var(--text-muted)", fontSize: "12.5px" }}>
                        {formatRelativeTime(d.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="wiki-empty-box">
              <h2 className="wiki-empty-title">진행 중인 토론이 없습니다.</h2>
              <p className="wiki-empty-desc">
                아래 양식을 통해 이 문서에 대한 첫 번째 토론을 시작해 보세요.
              </p>
            </div>
          )}

          <DiscussionCreateForm documentTitle={title} />
        </>
      )}
    </section>
  );
}
