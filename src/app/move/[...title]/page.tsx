import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MoveDocumentClient } from "@/components/MoveDocumentClient";
import { getDocument } from "@/lib/db";
import { decodeWikiSlug, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (이동)` };
}

export default async function MoveDocumentPage({ params }: PageProps) {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  const doc = getDocument(title);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">문서 이동</span>
          <h1 className="doc-title">{title}</h1>
          <div className="doc-meta">
            <span>문서 리비전 역사와 토론 스레드가 새 제목으로 함께 이전됩니다.</span>
          </div>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서로 돌아가기</span>
          </Link>
        </div>
      </header>

      {doc ? (
        <MoveDocumentClient fromTitle={title} />
      ) : (
        <div className="wiki-empty-box">
          <h2 className="wiki-empty-title">이동할 문서를 찾을 수 없습니다.</h2>
          <p className="wiki-empty-desc">존재하는 문서만 이동할 수 있습니다.</p>
          <Link href={wikiHref(title, "/edit")} className="btn btn-primary">
            새 문서 작성하기
          </Link>
        </div>
      )}
    </section>
  );
}
