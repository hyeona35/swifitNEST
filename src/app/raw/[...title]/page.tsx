import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileEdit, History } from "lucide-react";
import { RawSourceClient } from "@/components/RawSourceClient";
import { getDocument, getRevision } from "@/lib/db";
import { decodeWikiSlug, formatDateTime, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ rev?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (원본)` };
}

export default async function RawDocumentPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);
  const revNum = sp.rev ? Number(sp.rev) : null;

  let content: string | null = null;
  let revision: number | null = null;
  let updatedAt: string | null = null;

  if (revNum && Number.isInteger(revNum) && revNum > 0) {
    const rev = getRevision(title, revNum);
    if (rev) {
      content = rev.content;
      revision = rev.revision;
      updatedAt = rev.created_at;
    }
  } else {
    const doc = getDocument(title);
    if (doc) {
      content = doc.content;
      revision = doc.revision;
      updatedAt = doc.updated_at;
    }
  }

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">나무마크 원본</span>
          <h1 className="doc-title">{title}</h1>
          {revision && updatedAt && (
            <div className="doc-meta">
              <span>판본: r{revision}</span>
              <span>수정 시각: {formatDateTime(updatedAt)}</span>
            </div>
          )}
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서</span>
          </Link>
          <Link href={wikiHref(title, "/edit")} className="doc-tool-btn is-primary">
            <FileEdit size={14} />
            <span>편집</span>
          </Link>
          <Link href={wikiHref(title, "/history")} className="doc-tool-btn">
            <History size={14} />
            <span>역사</span>
          </Link>
        </div>
      </header>

      {content !== null ? (
        <RawSourceClient content={content} />
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">원본을 찾을 수 없습니다.</h2>
          <p className="wiki-empty-desc">해당 문서 또는 판본이 존재하지 않습니다.</p>
          <Link href={wikiHref(title, "/edit")} className="btn btn-primary">
            새 문서 작성하기
          </Link>
        </div>
      )}
    </section>
  );
}
