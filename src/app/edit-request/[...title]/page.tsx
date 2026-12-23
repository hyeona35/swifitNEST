import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, GitPullRequest } from "lucide-react";
import { EditRequestFormClient } from "@/components/EditRequestFormClient";
import { getDocument } from "@/lib/db";
import { decodeWikiSlug, wikiHref } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return { title: `${title} (편집 요청)` };
}

export default async function EditRequestCreatePage({ params }: PageProps) {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  const doc = getDocument(title);

  return (
    <section>
      <header className="doc-header">
        <div className="doc-title-group">
          <span className="doc-namespace-tag">편집 요청</span>
          <h1 className="doc-title">{title}</h1>
          <div className="doc-meta">
            <span>편집 보호된 문서나 검토가 필요한 변경 사항을 제안할 수 있습니다.</span>
          </div>
        </div>

        <div className="doc-toolbar">
          <Link href={wikiHref(title)} className="doc-tool-btn">
            <ArrowLeft size={14} />
            <span>문서</span>
          </Link>
          <Link href="/edit-requests" className="doc-tool-btn">
            <GitPullRequest size={14} />
            <span>전체 편집 요청</span>
          </Link>
        </div>
      </header>

      <EditRequestFormClient title={title} initialContent={doc ? doc.content : ""} />
    </section>
  );
}
