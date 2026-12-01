import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileEdit } from "lucide-react";
import { HistoryClient } from "@/components/HistoryClient";
import { getRevisions } from "@/lib/db";
import { decodeWikiSlug, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (역사)` };
}

export default async function HistoryPage({ params }: PageProps) {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  const revisions = getRevisions(title, 100);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">문서 역사</span>
          <h1 className="doc-title">{title}</h1>
          <div className="doc-meta">
            <span>총 {revisions.length}개의 리비전</span>
          </div>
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
        </div>
      </header>

      {revisions.length > 0 ? (
        <HistoryClient title={title} revisions={revisions} />
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">기록된 역사가 없습니다.</h2>
          <p className="wiki-empty-desc">아직 이 문서에 대한 편집 이력이 존재하지 않습니다.</p>
          <Link href={wikiHref(title, "/edit")} className="btn btn-primary">
            첫 판본 작성하기
          </Link>
        </div>
      )}
    </section>
  );
}
